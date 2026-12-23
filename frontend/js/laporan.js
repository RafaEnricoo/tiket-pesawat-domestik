import { html, api, rupiah, kelasCss } from './util.js';

const persen = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const batang = (nilai, maks, kelas = '') => html`<span class="batang ${kelas}"><i style="width:${maks ? (nilai / maks) * 100 : 0}%"></i></span>`;

export async function tampilkan(isi) {
  const l = await api('/laporan');
  const { Lunas = { jumlah: 0, nilai: 0 }, Menunggu = { jumlah: 0, nilai: 0 }, Dibatalkan = { jumlah: 0 } } = l.status;
  const maks = (daftar) => Math.max(...daftar.map((x) => x.pendapatan), 0);
  const [mp, mk, mm] = [maks(l.penerbangan), maks(l.kelas), maks(l.maskapai)];

  isi.innerHTML = html`<div class="kepala"><h1>Laporan</h1></div>
    <p class="ringkas">Uang yang sudah masuk <strong>${rupiah(Lunas.nilai)}</strong> dari ${Lunas.jumlah} pesanan lunas.
      Masih menunggu pembayaran <strong>${rupiah(Menunggu.nilai)}</strong> dari ${Menunggu.jumlah} pesanan.
      Kursi terjual <strong>${l.kursi.terjual} dari ${l.kursi.kapasitas}</strong> (${persen(l.kursi.terjual, l.kursi.kapasitas)}%), dan ${Dibatalkan.jumlah} pesanan dibatalkan.</p>
    <div class="laporan">
      <section class="lebar"><h2>Pendapatan per penerbangan</h2>
        <div class="gulung"><table><thead><tr><th>Nomor</th><th>Rute</th><th class="angka">Pendapatan</th><th class="kolom-batang"><span class="tak-terlihat">Perbandingan</span></th><th class="angka">Terjual</th><th class="angka">Sisa kursi</th></tr></thead>
        <tbody>${l.penerbangan.map((p) => html`<tr><td><strong>${p.id_penerbangan}</strong></td><td>${p.kota_asal} ke ${p.kota_tujuan}</td><td class="angka">${rupiah(p.pendapatan)}</td>
          <td>${batang(p.pendapatan, mp)}</td><td class="angka">${persen(p.tiket, p.kapasitas_kursi)}%</td><td class="angka">${p.sisa_kursi}</td></tr>`)}</tbody></table></div></section>
      <section><h2>Pendapatan per kelas</h2>
        <table><thead><tr><th>Kelas</th><th class="angka">Tiket</th><th class="angka">Pendapatan</th><th class="kolom-batang"><span class="tak-terlihat">Perbandingan</span></th></tr></thead><tbody>${l.kelas.map((k) => html`<tr><td>${k.kelas}</td><td class="angka">${k.tiket}</td><td class="angka">${rupiah(k.pendapatan)}</td><td>${batang(k.pendapatan, mk, kelasCss(k.kelas))}</td></tr>`)}</tbody></table></section>
      <section><h2>Pendapatan per maskapai</h2>
        <table><thead><tr><th>Maskapai</th><th class="angka">Tiket</th><th class="angka">Pendapatan</th><th class="kolom-batang"><span class="tak-terlihat">Perbandingan</span></th></tr></thead><tbody>${l.maskapai.map((m) => html`<tr><td>${m.nama}</td><td class="angka">${m.tiket}</td><td class="angka">${rupiah(m.pendapatan)}</td><td>${batang(m.pendapatan, mm)}</td></tr>`)}</tbody></table></section>
      <section class="lebar"><h2>Rute paling laris</h2>
        <table><thead><tr><th>Rute</th><th class="angka">Penerbangan</th><th class="angka">Tiket terjual</th><th class="angka">Kursi terisi</th></tr></thead><tbody>${l.rute.slice(0, 5).map((r) => html`<tr><td>${r.nama}</td><td class="angka">${r.penerbangan}</td><td class="angka">${r.tiket}</td><td class="angka">${persen(r.tiket, r.kapasitas)}%</td></tr>`)}</tbody></table></section>
    </div>`;
}
