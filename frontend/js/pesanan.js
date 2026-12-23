import { html, ikon, luncur, api, query, rupiah, tanggal, waktuPesan, status, halaman, kabarkan, bukaForm, bukaLembar, tunda, terbaru } from './util.js';
import { tiketDariPesanan } from './tiket.js';

export async function tampilkan(isi) {
  isi.innerHTML = html`<div class="kepala"><h1>Pesanan</h1>
    <form class="alat">
      <label class="cari"><span class="tak-terlihat">Cari</span><input type="search" name="cari" placeholder="Kode, nama, atau nomor penerbangan"></label>
      <fieldset class="pilah"><legend class="tak-terlihat">Status</legend>${[['', 'Semua'], ['Menunggu', 'Menunggu'], ['Lunas', 'Lunas'], ['Dibatalkan', 'Dibatalkan']].map(([nilai, label]) => html`<label><input type="radio" name="status" value="${nilai}" ${nilai ? '' : 'checked'}><span>${label}</span></label>`)}</fieldset>
    </form></div><div class="hasil"></div>`;
  const form = isi.querySelector('form');
  luncur(isi.querySelector('.pilah'), ':checked');
  const hasil = isi.querySelector('.hasil');
  const urut = terbaru();
  let data = [];
  let h = 1;

  async function muat() {
    try {
      const jawab = await urut(api(`/pemesanan?${query({ ...Object.fromEntries(new FormData(form)), halaman: h })}`));
      if (!jawab) return;
      data = jawab.data;
      hasil.innerHTML = data.length ? html`<div class="gulung"><table>
        <thead><tr><th>Kode</th><th>Penumpang</th><th>Penerbangan</th><th>Kursi</th><th class="angka">Harga</th><th>Dipesan</th><th>Status</th><th><span class="tak-terlihat">Tindakan</span></th></tr></thead>
        <tbody>${data.map((p, i) => {
          const s = p.detail_transaksi.status_transaksi;
          return html`<tr>
            <td><strong>${p.id_pemesanan}</strong></td><td>${p.nama_penumpang}</td>
            <td>${p.penerbangan.berangkat.kode} ke ${p.penerbangan.tiba.kode}, ${p.id_penerbangan}<br><small>${tanggal(p.penerbangan.berangkat.tanggal)}, ${p.penerbangan.berangkat.jam}</small></td>
            <td>${p.tiket.nomor_kursi}<br><small>${p.tiket.kelas_penerbangan}</small></td>
            <td class="angka">${rupiah(p.tiket.harga_tiket)}<br><small>${p.detail_transaksi.metode_pembayaran}</small></td>
            <td>${waktuPesan(p.tanggal_pemesanan)}</td><td>${status(s)}</td>
            <td class="tindakan" data-i="${i}">
              ${s === 'Menunggu' && html`<button type="button" class="teks" data-aksi="lunas">${ikon('centang')}Tandai lunas</button>`}
              ${s !== 'Dibatalkan' && !p.penerbangan.sudah_berangkat && html`<button type="button" class="teks merah" data-aksi="batal">${ikon('silang')}Batalkan</button>`}
              <button type="button" class="teks" data-aksi="lihat">${ikon('tiket')}Lihat tiket</button>
            </td></tr>`;
        })}</tbody></table></div>${halaman(jawab, 'pesanan')}` : html`<p class="kosong">Tidak ada pesanan yang cocok. Coba kata lain atau pilih Semua.</p>`;
    } catch (err) { kabarkan(err.message, true); }
  }

  const ubah = async (p, s) => { await api(`/pemesanan/${p.id_pemesanan}/status`, 'PATCH', { status: s }); await muat(); };
  hasil.onclick = async (e) => {
    const tombol = e.target.closest('button');
    if (!tombol) return;
    if (tombol.dataset.halaman) { h = Number(tombol.dataset.halaman); await muat(); window.scrollTo(0, 0); return; }
    const p = data[tombol.closest('[data-i]').dataset.i];
    if (tombol.dataset.aksi === 'lihat') bukaLembar(`Tiket ${p.id_pemesanan}`, tiketDariPesanan(p));
    if (tombol.dataset.aksi === 'lunas') {
      try { await ubah(p, 'Lunas'); kabarkan(`Pesanan ${p.id_pemesanan} ditandai lunas`); } catch (err) { kabarkan(err.message, true); }
    }
    if (tombol.dataset.aksi === 'batal') {
      bukaForm({
        judul: `Batalkan pesanan ${p.id_pemesanan}?`, tombol: 'Batalkan pesanan', batal: 'Kembali', bahaya: true,
        isi: html`<p>Kursi ${p.tiket.nomor_kursi} atas nama ${p.nama_penumpang} akan dibuka lagi untuk dijual. Pesanan yang dibatalkan tidak bisa diaktifkan kembali.</p>`,
        kirim: async () => { await ubah(p, 'Dibatalkan'); kabarkan(`Pesanan ${p.id_pemesanan} dibatalkan`); },
      });
    }
  };
  form.oninput = tunda(() => { h = 1; muat(); });
  form.onsubmit = (e) => e.preventDefault();
  await muat();
}
