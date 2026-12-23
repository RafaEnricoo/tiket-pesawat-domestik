import { html, api, kabarkan, bukaForm } from './util.js';

export async function tampilkan(isi) {
  let data = [];
  isi.innerHTML = html`<div class="kepala"><h1>Maskapai</h1><button type="button" class="tombol utama" data-tambah>Tambah maskapai</button></div><div class="hasil"></div>`;
  const hasil = isi.querySelector('.hasil');

  async function muat() {
    data = await api('/maskapai');
    hasil.innerHTML = data.length ? html`<div class="gulung"><table>
      <thead><tr><th>Kode</th><th>Nama</th><th>Telepon</th><th>Email</th><th>Website</th><th class="angka">Penerbangan</th><th><span class="tak-terlihat">Tindakan</span></th></tr></thead>
      <tbody>${data.map((m, i) => html`<tr><td><strong>${m.kode_icao}</strong></td><td>${m.nama}</td><td>${m.kontak_info?.nomor_telp || '-'}</td>
        <td>${m.kontak_info?.email || '-'}</td><td>${m.kontak_info?.website || '-'}</td><td class="angka">${m.jumlah_penerbangan}</td>
        <td class="tindakan" data-i="${i}"><button type="button" class="teks" data-aksi="ubah">Ubah</button><button type="button" class="teks merah" data-aksi="hapus">Hapus</button></td></tr>`)}</tbody></table></div>`
      : html`<p class="kosong">Belum ada maskapai. Tambahkan satu untuk mulai membuat jadwal.</p>`;
  }

  function form(m) {
    bukaForm({
      judul: m ? `Ubah ${m.nama}` : 'Tambah maskapai', tombol: m ? 'Simpan perubahan' : 'Tambah maskapai',
      isi: html`<div class="kolom"><label>Nama maskapai<input name="nama" value="${m?.nama}" maxlength="60" required></label>
        <label>Kode ICAO<input name="kode_icao" value="${m?.kode_icao}" pattern="[A-Za-z]{3}" title="3 huruf" maxlength="3" required></label>
        <label>Telepon<input type="tel" name="nomor_telp" value="${m?.kontak_info?.nomor_telp}"></label>
        <label>Email<input type="email" name="email" value="${m?.kontak_info?.email}"></label>
        <label class="lebar">Website<input name="website" value="${m?.kontak_info?.website}"></label></div>`,
      kirim: async ({ nama, kode_icao, nomor_telp, email, website }) => {
        const body = { nama, kode_icao, kontak_info: { nomor_telp, email: email || undefined, website } };
        await (m ? api(`/maskapai/${m.id_maskapai}`, 'PUT', body) : api('/maskapai', 'POST', body));
        kabarkan(m ? 'Perubahan disimpan' : 'Maskapai ditambahkan');
        await muat();
      },
    });
  }

  isi.onclick = (e) => {
    const tombol = e.target.closest('button');
    if (!tombol) return;
    if ('tambah' in tombol.dataset) return form();
    const m = data[tombol.closest('[data-i]').dataset.i];
    if (tombol.dataset.aksi === 'ubah') return form(m);
    bukaForm({
      judul: `Hapus ${m.nama}?`, tombol: 'Hapus maskapai', bahaya: true, isi: html`<p>Data yang dihapus tidak bisa dikembalikan.</p>`,
      kirim: async () => { await api(`/maskapai/${m.id_maskapai}`, 'DELETE'); kabarkan('Maskapai dihapus'); await muat(); },
    });
  };
  await muat();
}
