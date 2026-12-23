// ---------- HTML yang aman ----------
class Html extends String {}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const aman = (nilai) => {
  if (Array.isArray(nilai)) return nilai.map(aman).join('');
  if (nilai instanceof Html) return String(nilai);
  if (nilai === null || nilai === undefined || nilai === false) return '';
  return String(nilai).replace(/[&<>"']/g, (c) => ESC[c]);
};

/** Template HTML. Semua nilai di-escape otomatis, kecuali hasil html`` lain. */
export const html = (potongan, ...nilai) => new Html(potongan.reduce((hasil, p, i) => hasil + aman(nilai[i - 1]) + p));

// ---------- API ----------
export async function api(jalur, metode = 'GET', body) {
  let res;
  try {
    res = await fetch(`/api${jalur}`, {
      method: metode, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Server tidak bisa dihubungi. Pastikan aplikasinya masih berjalan.');
  }
  if (res.status === 204) return null;
  const isi = await res.json();
  if (!res.ok) throw new Error(isi.error);
  return isi;
}
export const query = (isi) => new URLSearchParams(Object.entries(isi).filter(([, v]) => v)).toString();
export const referensi = await api('/referensi').catch(() => ({ kota: {}, kelas: [], metode: [] }));

// ---------- Format ----------
export const rupiah = (n) => `Rp${n.toLocaleString('id-ID')}`;
/** 'YYYY-MM-DD' menjadi 'Kam, 25 Des 2026'. */
export const tanggal = (iso, opsi = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(`${iso.slice(0, 10)}T00:00Z`).toLocaleDateString('id-ID', { ...opsi, timeZone: 'UTC' });
export const waktuPesan = (iso) =>
  new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const durasi = (m) => [m >= 60 && `${Math.floor(m / 60)} jam`, m % 60 && `${m % 60} mnt`].filter(Boolean).join(' ');
export const kelasCss = (kelas) => `k-${kelas.split(' ')[0].toLowerCase()}`;

// ---------- Komponen ----------
export const opsi = (daftar, terpilih) =>
  daftar.map((d) => {
    const [nilai, label] = Array.isArray(d) ? d : [d, d];
    return html`<option value="${nilai}" ${nilai === terpilih ? 'selected' : ''}>${label}</option>`;
  });

const lencana = { Lunas: 'lunas', Menunggu: 'menunggu', Dibatalkan: 'batal' };
export const status = (s) => html`<span class="status ${lencana[s]}">${s}</span>`;

export function halaman({ halaman: h, jumlah_halaman: n, total }, satuan) {
  return html`<div class="halaman">
    <span>${total.toLocaleString('id-ID')} ${satuan}</span>
    <button type="button" class="tombol" data-halaman="${h - 1}" ${h <= 1 ? 'disabled' : ''}>Sebelumnya</button>
    <span>Halaman ${h} dari ${n}</span>
    <button type="button" class="tombol" data-halaman="${h + 1}" ${h >= n ? 'disabled' : ''}>Berikutnya</button>
  </div>`;
}

let pewaktu;
export function kabarkan(pesan, gagal = false) {
  const el = document.getElementById('kabar');
  el.textContent = pesan;
  el.className = gagal ? 'tampil gagal' : 'tampil';
  clearTimeout(pewaktu);
  pewaktu = setTimeout(() => { el.className = ''; }, 5000);
}

const dialog = document.getElementById('dialog');
export function tutupDialog() { dialog.close(); }
/** Tampilkan formulir di dialog. `kirim` menerima nilai formulir; dialog tertutup kalau berhasil. */
export function bukaForm({ judul, isi, tombol, bahaya = false, batal = 'Batal', kirim }) {
  dialog.innerHTML = html`<form>
    <h2 id="judul-dialog">${judul}</h2>
    ${isi}
    <p class="galat" role="alert" hidden></p>
    <div class="aksi">
      <button type="button" class="tombol" data-tutup>${batal}</button>
      <button class="tombol ${bahaya ? 'bahaya' : 'utama'}">${tombol}</button>
    </div>
  </form>`;
  const form = dialog.querySelector('form');
  form.querySelector('[data-tutup]').onclick = tutupDialog;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const galat = form.querySelector('.galat');
    const kirimTombol = form.querySelector('.aksi button:last-child');
    galat.hidden = true;
    kirimTombol.disabled = true;
    try {
      await kirim(Object.fromEntries(new FormData(form)));
      tutupDialog();
    } catch (err) {
      galat.textContent = err.message;
      galat.hidden = false;
    } finally {
      kirimTombol.disabled = false;
    }
  };
  dialog.className = '';
  dialog.onpointermove = null;
  dialog.showModal();
}
/** Tampilkan isi bebas di dialog, misalnya tiket. */
export function bukaLembar(judul, isi) {
  dialog.innerHTML = html`<h2 id="judul-dialog" class="tak-terlihat">${judul}</h2>${isi}
    <div class="aksi">
      <button type="button" class="tombol" data-tutup>Tutup</button>
      <button type="button" class="tombol utama" data-cetak>Cetak tiket</button>
    </div>`;
  dialog.querySelector('[data-tutup]').onclick = tutupDialog;
  dialog.querySelector('[data-cetak]').onclick = () => window.print();
  dialog.className = 'lembar';
  dialog.showModal();
  // Tiket sedikit miring mengikuti penunjuk.
  const wadah = dialog.querySelector('.wadah-tiket');
  dialog.onpointermove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = wadah.getBoundingClientRect();
    wadah.style.setProperty('--mx', Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
    wadah.style.setProperty('--my', Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)));
  };
}

export function tunda(fungsi, ms = 250) {
  let id;
  return (...arg) => { clearTimeout(id); id = setTimeout(() => fungsi(...arg), ms); };
}
/** Abaikan jawaban lama kalau pengguna sudah mengetik atau memilih yang lain. */
export function terbaru() {
  let nomor = 0;
  return async (janji) => {
    const milikku = ++nomor;
    const hasil = await janji;
    return milikku === nomor ? hasil : undefined;
  };
}
