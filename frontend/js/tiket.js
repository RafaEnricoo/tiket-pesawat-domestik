import { html, rupiah, tanggal, durasi, kelasCss, status } from './util.js';

const ujung = (label, w) => html`<div class="ujung">
  <strong class="kode">${w.kode}</strong><span>${w.kota}</span>
  <span class="jam">${w.jam} <small>${w.zona}</small></span>
</div>`;

/** Lembar tiket. Dipakai sebagai pratinjau saat menjual dan sebagai tiket jadi. */
export function lembarTiket({ penerbangan: p, maskapai, nama, kursi, kelas, harga, fasilitas, pesanan }) {
  return html`<div class="wadah-tiket"><article class="tiket ${kelas ? kelasCss(kelas) : ''}">
    <div class="badan">
      <header><strong>${maskapai}</strong><span>${p.id_penerbangan}</span><span>${tanggal(p.berangkat.tanggal)}</span></header>
      <div class="rute">
        ${ujung('Dari', p.berangkat)}
        <div class="lintasan"><span>${durasi(p.durasi_penerbangan_menit)}</span></div>
        ${ujung('Ke', p.tiba)}
      </div>
      <dl>
        <div class="lebar"><dt>Penumpang</dt><dd>${nama || 'Belum dipilih'}</dd></div>
        ${fasilitas && html`<div><dt>Bagasi</dt><dd>${fasilitas.bagasi}</dd></div>`}
        <div class="lebar makanan"><dt>Makanan</dt><dd>${fasilitas?.makanan ?? '-'}</dd></div>
      </dl>
    </div>
    <div class="sobekan">
      <dl>
        ${kursi ? html`<div><dt>Kursi</dt><dd class="kursi-besar">${kursi}</dd></div>
        <div><dt>Kelas</dt><dd>${kelas}</dd></div>
        <div><dt>Harga</dt><dd>${rupiah(harga)}</dd></div>` : html`<div class="lebar"><dt>Kursi</dt><dd>Belum dipilih</dd></div>
        <p class="lebar">Buka “Pilih kursi” atau “Denah 2D”, lalu klik kursi yang berwarna.</p>`}
        ${pesanan && html`<div><dt>Kode pesanan</dt><dd class="kode-pesanan">${pesanan.id_pemesanan}</dd></div>
          <div class="lebar">${status(pesanan.detail_transaksi.status_transaksi)}</div>`}
      </dl>
    </div>
  </article></div>`;
}

export const tiketDariPesanan = (p) => lembarTiket({
  penerbangan: p.penerbangan, maskapai: p.maskapai, nama: p.nama_penumpang, kursi: p.tiket.nomor_kursi,
  kelas: p.tiket.kelas_penerbangan, harga: p.tiket.harga_tiket, fasilitas: p.tiket.fasilitas, pesanan: p,
});
