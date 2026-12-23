import { html, api, rupiah, kelasCss } from './util.js';
import { ekor, liveri } from './liveri.js';

const persen = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const juta = (n) => `Rp${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} juta`;

/** Cincin pembagian pendapatan per kelas. Tiap potong dipisah celah kecil. */
function cincin(kelas) {
  const total = kelas.reduce((a, k) => a + k.pendapatan, 0);
  let mulai = 0;
  const potong = kelas.map((k) => {
    const isi = total ? (k.pendapatan / total) * 100 : 0;
    const p = html`<circle class="${kelasCss(k.kelas)}" data-kelas="${k.kelas}" cx="60" cy="60" r="48" pathLength="100" stroke-dasharray="${Math.max(isi - 0.9, 0)} 100" stroke-dashoffset="${-mulai}"/>`;
    mulai += isi;
    return p;
  });
  return html`<div class="cincin"><svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)">${potong}</g></svg>
    <p><strong>${juta(total)}</strong><small>Total</small></p></div>
    <table><thead><tr><th>Kelas</th><th class="angka">Tiket</th><th class="angka">Pendapatan</th><th class="angka">Bagian</th></tr></thead>
    <tbody>${kelas.map((k) => html`<tr class="${kelasCss(k.kelas)}" data-kelas="${k.kelas}"><td><i class="warna"></i>${k.kelas}</td><td class="angka">${k.tiket}</td><td class="angka">${rupiah(k.pendapatan)}</td><td class="angka">${persen(k.pendapatan, total)}%</td></tr>`)}</tbody></table>`;
}

export async function tampilkan(isi) {
  const l = await api('/laporan');
  const { Lunas = { jumlah: 0, nilai: 0 }, Menunggu = { jumlah: 0, nilai: 0 }, Dibatalkan = { jumlah: 0 } } = l.status;
  const maks = (daftar) => Math.max(...daftar.map((x) => x.pendapatan), 0);
  const [mp, mm] = [maks(l.penerbangan), maks(l.maskapai)];

  isi.innerHTML = html`<section class="peta" aria-label="Peta rute">
      <div class="peta-kanvas"></div>
      <div class="peta-teks"><h1>Laporan</h1>
        <p>Uang yang sudah masuk <strong>${rupiah(Lunas.nilai)}</strong> dari ${Lunas.jumlah} pesanan lunas. Masih menunggu pembayaran <strong>${rupiah(Menunggu.nilai)}</strong>.</p>
        <p>Kursi terjual <strong>${l.kursi.terjual} dari ${l.kursi.kapasitas}</strong> (${persen(l.kursi.terjual, l.kursi.kapasitas)}%), dan ${Dibatalkan.jumlah} pesanan dibatalkan.</p></div>
      <div class="peta-rute"><h2>Rute paling laris</h2><ol>${l.rute.map((r) => html`<li><button type="button" data-rute="${r.nama}" aria-pressed="false">
        <span>${r.nama.split(' ke ').map((kota, i) => html`${i ? ' ke ' : ''}<b class="${i ? 'tiba' : 'asal'}">${kota}</b>`)}</span><strong>${r.tiket} tiket</strong><small>${persen(r.tiket, r.kapasitas)}% kursi terisi</small><i class="isi-kursi"><i style="width:${persen(r.tiket, r.kapasitas)}%"></i></i></button></li>`)}</ol></div>
    </section>
    <div class="laporan">
      <section class="lebar"><h2>Pendapatan per penerbangan</h2>
        <div class="gulung"><table class="grafik"><thead><tr><th>Penerbangan</th><th>Pendapatan</th><th>Kursi terjual</th></tr></thead>
        <tbody>${l.penerbangan.map((p, i) => html`<tr style="--n:${i}"><td><div class="siapa">${ekor(p.id_maskapai, 32)}<span><strong>${p.id_penerbangan}</strong><small>${p.kota_asal} ke ${p.kota_tujuan}</small></span></div></td>
          <td><div class="batang"><i style="width:${mp ? (p.pendapatan / mp) * 78 : 0}%"></i><span>${rupiah(p.pendapatan)}</span></div></td>
          <td><span class="isi-kursi"><i style="width:${persen(p.tiket, p.kapasitas_kursi)}%"></i></span><small>${p.tiket} dari ${p.kapasitas_kursi} (${persen(p.tiket, p.kapasitas_kursi)}%)</small></td></tr>`)}</tbody></table></div></section>
      <section><h2>Pendapatan per kelas</h2><div class="kotak kelas">${cincin(l.kelas)}</div></section>
      <section><h2>Pendapatan per maskapai</h2>
        <ul class="kotak menara">${l.maskapai.map((m, i) => html`<li style="--n:${i};--w:${liveri(m.id_maskapai)[0]}" title="${m.nama}: ${rupiah(m.pendapatan)}, ${m.tiket} tiket">
          <strong>${juta(m.pendapatan)}</strong><i style="height:${mm ? (m.pendapatan / mm) * 100 : 0}%"></i>${ekor(m.id_maskapai, 34)}<span>${m.nama}</span><small>${m.tiket} tiket</small></li>`)}</ul></section>
    </div>`;

  // Grafik mulai bergerak saat terlihat di layar.
  const pengamat = new IntersectionObserver((daftar) => {
    for (const d of daftar) if (d.isIntersecting) { d.target.classList.add('tampil'); pengamat.unobserve(d.target); }
  }, { threshold: 0.2 });
  isi.querySelectorAll('.laporan > section').forEach((s) => pengamat.observe(s));

  // Menunjuk potongan cincin atau barisnya menyorot pasangannya.
  const kelas = isi.querySelector('.kelas');
  const tengah = kelas.querySelector('.cincin p');
  const awal = tengah.innerHTML;
  kelas.onpointerover = (e) => {
    const nama = e.target.closest('[data-kelas]')?.dataset.kelas;
    kelas.classList.toggle('disorot', Boolean(nama));
    kelas.querySelectorAll('[data-kelas]').forEach((x) => x.classList.toggle('sorot', x.dataset.kelas === nama));
    const k = l.kelas.find((x) => x.kelas === nama);
    tengah.innerHTML = k ? html`<strong>${juta(k.pendapatan)}</strong><small>${k.kelas}</small>` : awal;
  };
  kelas.onpointerleave = () => kelas.onpointerover({ target: kelas });

  // Peta hanya pelengkap: tanpa WebGL, angka dan daftar rutenya tetap ada.
  const kotak = isi.querySelector('.peta');
  const tombol = [...kotak.querySelectorAll('[data-rute]')];
  try {
    const { buatPeta } = await import('./peta3d.js');
    if (!isi.isConnected) return undefined;
    const rute = l.rute.map((r) => { const [asal, tujuan] = r.nama.split(' ke '); return { ...r, asal, tujuan }; });
    const peta = await buatPeta(kotak.querySelector('.peta-kanvas'), rute, { saatTunjuk: (nama) => {
      tombol.forEach((b) => b.classList.toggle('sorot', b.dataset.rute === nama));
      if (!nama) peta.sorot(tetap);
    } });
    let tetap = null; // rute yang diklik tetap tersorot sampai diklik lagi
    for (const b of tombol) {
      b.onpointerenter = b.onfocus = () => peta.sorot(b.dataset.rute);
      b.onpointerleave = b.onblur = () => peta.sorot(tetap);
      b.onclick = () => {
        tetap = tetap === b.dataset.rute ? null : b.dataset.rute;
        tombol.forEach((x) => x.setAttribute('aria-pressed', x.dataset.rute === tetap));
        peta.sorot(tetap);
      };
    }
    return () => { pengamat.disconnect(); peta.buang(); };
  } catch (err) {
    console.warn('Peta 3D tidak tersedia.', err);
    return () => pengamat.disconnect();
  }
}
