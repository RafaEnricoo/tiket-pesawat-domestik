import { html, ikon, pilihTanggal, ambilTanggal, api, query, tanggal, opsi, halaman, kabarkan, bukaForm, tunda, terbaru } from './util.js';

/** Dipakai di halaman Penumpang dan langsung dari loket. */
export function formPenumpang(p, selesai) {
  bukaForm({
    judul: p ? `Ubah data ${p.nama}` : 'Tambah penumpang', tombol: p ? 'Simpan perubahan' : 'Tambah penumpang',
    isi: html`<div class="kolom">
      <label class="lebar">Nama sesuai KTP<input name="nama" value="${p?.nama}" maxlength="80" required></label>
      ${pilihTanggal('Tanggal lahir', 'tanggal_lahir', p?.tanggal_lahir, Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i))}
      <label>Jenis kelamin<select name="jenis_kelamin" required>${opsi(['Wanita', 'Pria'], p?.jenis_kelamin)}</select></label>
      <label>Nomor KTP<input name="nomor_ktp" value="${p?.nomor_ktp}" inputmode="numeric" pattern="[0-9]{16}" title="16 angka" required></label>
      <label>Email<input type="email" name="email" value="${p?.kontak.email}" required></label>
      <label>Nomor HP<input type="tel" name="nomor_hp" value="${p?.kontak.nomor_hp}" required></label></div>`,
    kirim: async ({ email, nomor_hp, ...n }) => {
      n.tanggal_lahir = ambilTanggal(n, 'tanggal_lahir');
      const body = { ...n, kontak: { email, nomor_hp } };
      const hasil = await (p ? api(`/penumpang/${p.id_penumpang}`, 'PUT', body) : api('/penumpang', 'POST', body));
      kabarkan(p ? 'Perubahan disimpan' : `${hasil.nama} ditambahkan dengan ID ${hasil.id_penumpang}`);
      await selesai(hasil);
    },
  });
}

export async function tampilkan(isi) {
  isi.innerHTML = html`<div class="kepala"><h1>Penumpang</h1>
    <form class="alat"><label class="cari"><span class="tak-terlihat">Cari</span><input type="search" name="cari" placeholder="Nama, ID, atau email"></label>
    <button type="button" class="tombol utama" data-tambah>${ikon('tambah')}Tambah penumpang</button></form></div><div class="hasil"></div>`;
  const form = isi.querySelector('form');
  const hasil = isi.querySelector('.hasil');
  const urut = terbaru();
  let data = [];
  let h = 1;

  async function muat() {
    try {
      const jawab = await urut(api(`/penumpang?${query({ cari: form.cari.value, halaman: h })}`));
      if (!jawab) return;
      data = jawab.data;
      hasil.innerHTML = data.length ? html`<div class="gulung"><table>
        <thead><tr><th>ID</th><th>Nama</th><th>Tanggal lahir</th><th>Nomor KTP</th><th>Kontak</th><th><span class="tak-terlihat">Tindakan</span></th></tr></thead>
        <tbody>${data.map((p, i) => html`<tr><td>${p.id_penumpang}</td><td><strong>${p.nama}</strong><br><small>${p.jenis_kelamin}</small></td>
          <td>${tanggal(p.tanggal_lahir, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
          <td><span title="Nomor lengkap ada di formulir Ubah">Berakhiran ${p.nomor_ktp.slice(-4)}</span></td>
          <td>${p.kontak.email}<br><small>${p.kontak.nomor_hp}</small></td>
          <td class="tindakan" data-i="${i}"><button type="button" class="teks" data-aksi="ubah">${ikon('ubah')}Ubah</button><button type="button" class="teks merah" data-aksi="hapus">${ikon('hapus')}Hapus</button></td></tr>`)}</tbody>
        </table></div>${halaman(jawab, 'penumpang')}` : html`<p class="kosong">Tidak ada penumpang yang cocok.</p>`;
    } catch (err) { kabarkan(err.message, true); }
  }

  isi.onclick = async (e) => {
    const tombol = e.target.closest('button');
    if (!tombol) return;
    if ('tambah' in tombol.dataset) return formPenumpang(null, muat);
    if (tombol.dataset.halaman) { h = Number(tombol.dataset.halaman); await muat(); window.scrollTo(0, 0); return; }
    const p = data[tombol.closest('[data-i]').dataset.i];
    if (tombol.dataset.aksi === 'ubah') return formPenumpang(p, muat);
    bukaForm({
      judul: `Hapus ${p.nama}?`, tombol: 'Hapus penumpang', bahaya: true, isi: html`<p>Data yang dihapus tidak bisa dikembalikan.</p>`,
      kirim: async () => { await api(`/penumpang/${p.id_penumpang}`, 'DELETE'); kabarkan('Penumpang dihapus'); await muat(); },
    });
  };
  form.oninput = tunda(() => { h = 1; muat(); });
  form.onsubmit = (e) => e.preventDefault();
  await muat();
}
