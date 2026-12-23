import { html } from './util.js';

const HALAMAN = ['jual', 'pesanan', 'penerbangan', 'penumpang', 'maskapai', 'laporan'];
let awal = true;
let bersihkan = null; // hentikan adegan 3D halaman sebelumnya

async function buka() {
  bersihkan?.();
  bersihkan = null;
  const nama = HALAMAN.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'jual';
  document.querySelectorAll('nav a').forEach((a) => {
    const aktif = a.hash === `#${nama}`;
    if (aktif) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'center' }); document.title = `${a.textContent} | Loket Tiket Domestik`; }
    else a.removeAttribute('aria-current');
  });
  // Wadah baru setiap pindah halaman, jadi jawaban halaman lama tidak menimpa yang baru.
  const wadah = document.createElement('div');
  document.body.dataset.halaman = nama;
  wadah.className = 'halaman-isi';
  const main = document.getElementById('isi');
  main.replaceChildren(wadah);
  if (!awal) main.focus({ preventScroll: true });
  awal = false;
  window.scrollTo(0, 0);
  try {
    const { tampilkan } = await import(`./${nama}.js`);
    const selesai = await tampilkan(wadah);
    if (wadah.isConnected) bersihkan = selesai;
    else selesai?.();
  } catch (err) {
    wadah.innerHTML = html`<p class="kosong">${err.message} <button type="button" class="teks">Coba lagi</button></p>`;
    wadah.querySelector('button').onclick = () => location.reload();
  }
}

window.addEventListener('hashchange', buka);
buka();
