import { html, api, referensi, rupiah, tanggal, durasi, opsi, kabarkan, bukaForm } from './util.js';

export async function tampilkan(isi) {
  let data = [];
  isi.innerHTML = html`<div class="kepala"><h1>Penerbangan</h1><button type="button" class="tombol utama" data-tambah>Tambah penerbangan</button></div><div class="hasil"></div>`;
  const hasil = isi.querySelector('.hasil');

  async function muat() {
    data = await api('/penerbangan');
    hasil.innerHTML = data.length ? html`<div class="gulung"><table>
      <thead><tr><th>Nomor</th><th>Rute</th><th>Berangkat</th><th>Tiba</th><th>Kursi terjual</th><th class="angka">Harga ekonomi</th><th><span class="tak-terlihat">Tindakan</span></th></tr></thead>
      <tbody>${data.map((p, i) => html`<tr>
        <td><strong>${p.id_penerbangan}</strong><br><small>${p.maskapai}</small></td>
        <td>${p.kota_asal} ke ${p.kota_tujuan}<br><small>${durasi(p.durasi_penerbangan_menit)}</small></td>
        <td>${p.berangkat.jam} ${p.berangkat.zona}<br><small>${tanggal(p.berangkat.tanggal)}${p.sudah_berangkat ? ', sudah berangkat' : ''}</small></td>
        <td>${p.tiba.jam} ${p.tiba.zona}${p.tiba.tanggal !== p.berangkat.tanggal ? html`<br><small>${tanggal(p.tiba.tanggal)}</small>` : ''}</td>
        <td><span class="isi-kursi"><i style="width:${(p.kursi_terjual / p.kapasitas_kursi) * 100}%"></i></span>${p.kursi_terjual} dari ${p.kapasitas_kursi}</td>
        <td class="angka">${rupiah(p.jenis_tiket.find((j) => j.kelas === 'Ekonomi').harga)}</td>
        <td class="tindakan" data-i="${i}"><button type="button" class="teks" data-aksi="ubah">Ubah</button><button type="button" class="teks merah" data-aksi="hapus">Hapus</button></td>
      </tr>`)}</tbody></table></div>` : html`<p class="kosong">Belum ada penerbangan. Tambahkan jadwal pertama untuk mulai menjual tiket.</p>`;
  }

  async function form(p) {
    const maskapai = await api('/maskapai');
    if (!maskapai.length) { kabarkan('Tambahkan maskapai dulu sebelum membuat penerbangan', true); return; }
    const kota = Object.entries(referensi.kota).map(([k, { kode }]) => [k, `${k} (${kode})`]);
    const terkunci = p?.kursi_terjual > 0;
    bukaForm({
      judul: p ? `Ubah penerbangan ${p.id_penerbangan}` : 'Tambah penerbangan', tombol: p ? 'Simpan perubahan' : 'Tambah penerbangan',
      isi: html`${terkunci && html`<p class="catatan">Penerbangan ini sudah punya pesanan. Jadwal dan harga masih bisa diubah, tetapi nomor, rute, dan kapasitasnya tidak.</p>`}
        <div class="kolom">
        <label>Nomor penerbangan<input name="id_penerbangan" value="${p?.id_penerbangan}" placeholder="KL400" pattern="[A-Za-z0-9]{2}[0-9]{2,4}" title="Dua huruf lalu 2 sampai 4 angka" required ${terkunci ? 'readonly' : ''}></label>
        <label>Maskapai<select name="id_maskapai" required>${opsi(maskapai.map((m) => [m.id_maskapai, m.nama]), p?.id_maskapai)}</select></label>
        ${terkunci ? html`<input type="hidden" name="kota_asal" value="${p.kota_asal}"><input type="hidden" name="kota_tujuan" value="${p.kota_tujuan}">` : html`
        <label>Kota asal<select name="kota_asal" required>${opsi(kota, p?.kota_asal ?? 'Jakarta')}</select></label>
        <label>Kota tujuan<select name="kota_tujuan" required>${opsi(kota, p?.kota_tujuan ?? 'Denpasar')}</select></label>`}
        <label>Berangkat (jam di kota asal)<input type="datetime-local" name="berangkat" value="${p && `${p.berangkat.tanggal}T${p.berangkat.jam}`}" required></label>
        <label>Durasi (menit)<input type="number" name="durasi_penerbangan_menit" min="20" max="600" value="${p?.durasi_penerbangan_menit}" required></label>
        <label>Kapasitas kursi<input type="number" name="kapasitas_kursi" min="50" max="240" value="${p?.kapasitas_kursi ?? 164}" required ${terkunci ? 'readonly' : ''}></label>
        </div><fieldset><legend>Harga tiket (Rp)</legend><div class="kolom">
        ${referensi.kelas.map((k, i) => html`<label>${k}<input type="number" name="harga${i}" min="1" value="${p?.jenis_tiket.find((j) => j.kelas === k).harga}" required></label>`)}</div></fieldset>`,
      kirim: async (n) => {
        const body = { ...n, jenis_tiket: referensi.kelas.map((kelas, i) => ({ kelas, harga: Number(n[`harga${i}`]) })) };
        await (p ? api(`/penerbangan/${p.id_penerbangan}`, 'PUT', body) : api('/penerbangan', 'POST', body));
        kabarkan(p ? 'Perubahan disimpan' : 'Penerbangan ditambahkan');
        await muat();
      },
    });
  }

  isi.onclick = async (e) => {
    const tombol = e.target.closest('button');
    if (!tombol) return;
    try {
      if ('tambah' in tombol.dataset) return await form();
      const p = data[tombol.closest('[data-i]').dataset.i];
      if (tombol.dataset.aksi === 'ubah') return await form(p);
      bukaForm({
        judul: `Hapus penerbangan ${p.id_penerbangan}?`, tombol: 'Hapus penerbangan', bahaya: true,
        isi: html`<p>${p.kota_asal} ke ${p.kota_tujuan}, ${tanggal(p.berangkat.tanggal)}. Data yang dihapus tidak bisa dikembalikan.</p>`,
        kirim: async () => { await api(`/penerbangan/${p.id_penerbangan}`, 'DELETE'); kabarkan('Penerbangan dihapus'); await muat(); },
      });
    } catch (err) { kabarkan(err.message, true); }
  };
  await muat();
}
