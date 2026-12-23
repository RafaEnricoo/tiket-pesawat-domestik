import { html, api, rupiah, kelasCss } from './util.js';

const persen = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const batang = (nilai, maks, kelas = '') => html`<span class="batang ${kelas}"><i style="width:${maks ? (nilai / maks) * 100 : 0}%"></i></span>`;

export async function tampilkan(isi) {
  const l = await api('/laporan');
  const { Lunas = { jumlah: 0, nilai: 0 }, Menunggu = { jumlah: 0, nilai: 0 }, Dibatalkan = { jumlah: 0 } } = l.status;
  const maks = (daftar) => Math.max(...daftar.map((x) => x.pendapatan), 0);
  const [mp, mk, mm] = [maks(l.penerbangan), maks(l.kelas), maks(l.maskapai)];

  isi.innerHTML = html`<section class="peta" aria-label="Peta rute">
      <div class="peta-kanvas"></div>
      <div class="peta-teks"><h1>Laporan</h1>
        <p>Uang yang sudah masuk <strong>${rupiah(Lunas.nilai)}</strong> dari ${Lunas.jumlah} pesanan lunas. Masih menunggu pembayaran <strong>${rupiah(Menunggu.nilai)}</strong>.</p>
        <p>Kursi terjual <strong>${l.kursi.terjual} dari ${l.kursi.kapasitas}</strong> (${persen(l.kursi.terjual, l.kursi.kapasitas)}%), dan ${Dibatalkan.jumlah} pesanan dibatalkan.</p></div>
      <div class="peta-rute"><h2>Rute paling laris</h2><ol>${l.rute.map((r) => html`<li><button type="button" data-rute="${r.nama}">
        <span>${r.nama}</span><strong>${r.tiket} tiket</strong><small>${persen(r.tiket, r.kapasitas)}% kursi terisi</small></button></li>`)}</ol></div>
    </section>
    <div class="laporan">
      <section class="lebar"><h2>Pendapatan per penerbangan</h2>
        <div class="gulung"><table><thead><tr><th>Nomor</th><th>Rute</th><th class="angka">Pendapatan</th><th class="kolom-batang"><span class="tak-terlihat">Perbandingan</span></th><th class="angka">Terjual</th><th class="angka">Sisa kursi</th></tr></thead>
        <tbody>${l.penerbangan.map((p) => html`<tr><td><strong>${p.id_penerbangan}</strong></td><td>${p.kota_asal} ke ${p.kota_tujuan}</td><td class="angka">${rupiah(p.pendapatan)}</td>
          <td>${batang(p.pendapatan, mp)}</td><td class="angka">${persen(p.tiket, p.kapasitas_kursi)}%</td><td class="angka">${p.sisa_kursi}</td></tr>`)}</tbody></table></div></section>
      <section><h2>Pendapatan per kelas</h2>
        <table><thead><tr><th>Kelas</th><th class="angka">Tiket</th><th class="angka">Pendapatan</th><th class="kolom-batang"><span class="tak-terlihat">Perbandingan</span></th></tr></thead><tbody>${l.kelas.map((k) => html`<tr><td>${k.kelas}</td><td class="angka">${k.tiket}</td><td class="angka">${rupiah(k.pendapatan)}</td><td>${batang(k.pendapatan, mk, kelasCss(k.kelas))}</td></tr>`)}</tbody></table></section>
      <section><h2>Pendapatan per maskapai</h2>
        <table><thead><tr><th>Maskapai</th><th class="angka">Tiket</th><th class="angka">Pendapatan</th><th class="kolom-batang"><span class="tak-terlihat">Perbandingan</span></th></tr></thead><tbody>${l.maskapai.map((m) => html`<tr><td>${m.nama}</td><td class="angka">${m.tiket}</td><td class="angka">${rupiah(m.pendapatan)}</td><td>${batang(m.pendapatan, mm)}</td></tr>`)}</tbody></table></section>
    </div>`;

  // Peta hanya pelengkap: tanpa WebGL, angka dan daftar rutenya tetap ada.
  const kotak = isi.querySelector('.peta');
  const tombol = [...kotak.querySelectorAll('[data-rute]')];
  try {
    const { buatPeta } = await import('./peta3d.js');
    if (!isi.isConnected) return undefined;
    const rute = l.rute.map((r) => { const [asal, tujuan] = r.nama.split(' ke '); return { ...r, asal, tujuan }; });
    const peta = await buatPeta(kotak.querySelector('.peta-kanvas'), rute, { saatTunjuk: (nama) => tombol.forEach((b) => b.classList.toggle('sorot', b.dataset.rute === nama)) });
    for (const b of tombol) {
      b.onpointerenter = b.onfocus = b.onclick = () => peta.sorot(b.dataset.rute);
      b.onpointerleave = b.onblur = () => peta.sorot(null);
    }
    return () => peta.buang();
  } catch (err) {
    console.warn('Peta 3D tidak tersedia.', err);
    return undefined;
  }
}
