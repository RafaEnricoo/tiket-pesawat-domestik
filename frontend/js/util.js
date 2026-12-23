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

const BULAN = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toLocaleDateString('id-ID', { month: 'long', timeZone: 'UTC' }));
/** Tanggal, bulan, dan tahun sebagai tiga dropdown, supaya urutannya tidak bergantung bahasa browser. */
export function pilihTanggal(label, nama, iso, tahun) {
  const [t, b, h] = iso ? iso.slice(0, 10).split('-').map(Number) : [];
  const pilih = (bagian, teks, daftar, kini) => html`<select name="${nama}_${bagian}" aria-label="${label}, ${teks.toLowerCase()}" required><option value="" hidden>${teks}</option>${opsi(daftar, kini && String(kini))}</select>`;
  return html`<fieldset class="tanggal lebar"><legend>${label}</legend>
    ${pilih('hari', 'Tanggal', Array.from({ length: 31 }, (_, i) => String(i + 1)), h)}
    ${pilih('bulan', 'Bulan', BULAN.map((n, i) => [String(i + 1), n]), b)}
    ${pilih('tahun', 'Tahun', [...new Set([...tahun, ...(t ? [t] : [])])].map(String), t)}</fieldset>`;
}
/** Gabungkan tiga dropdown tadi menjadi 'YYYY-MM-DD' dan buang bagian-bagiannya. */
export function ambilTanggal(n, nama) {
  const [h, b, t] = ['hari', 'bulan', 'tahun'].map((x) => { const v = Number(n[`${nama}_${x}`]); delete n[`${nama}_${x}`]; return v; });
  const d = new Date(Date.UTC(t, b - 1, h));
  if (d.getUTCMonth() !== b - 1) throw new Error(`${BULAN[b - 1]} ${t} tidak punya tanggal ${h}`);
  return d.toISOString().slice(0, 10);
}

const lencana = { Lunas: 'lunas', Menunggu: 'menunggu', Dibatalkan: 'batal' };
export const status = (s) => html`<span class="status ${lencana[s]}">${s}</span>`;

const GAMBAR = {
  tiket: 'M3 8.500V6h18v2.500a3.500 3.500 0 0 0 0 7V18H3v-2.500a3.500 3.500 0 0 0 0-7Z',
  silang: 'M6.500 6.500l11 11m0-11-11 11', centang: 'M5 12.500l4.500 4.500L19 7.500', tambah: 'M12 5v14M5 12h14',
  ubah: 'M4.500 19.500l1-4.500L16 4.500l3.500 3.500L9 18.500Z', hapus: 'M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500',
  kiri: 'M14.500 6l-6 6 6 6', kanan: 'M9.500 6l6 6-6 6',
};
export const ikon = (nama) => html`<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="${GAMBAR[nama]}"/></svg>`;

/** Nomor halaman: selalu ada yang pertama, terakhir, dan sekitar halaman sekarang. */
export function halaman({ halaman: h, jumlah_halaman: n, total }, satuan) {
  const nomor = [...new Set([1, h - 1, h, h + 1, n])].filter((x) => x >= 1 && x <= n);
  return html`<nav class="halaman" aria-label="Halaman">
    <span>${total.toLocaleString('id-ID')} ${satuan}</span>
    <button type="button" data-halaman="${h - 1}" aria-label="Halaman sebelumnya" ${h <= 1 ? 'disabled' : ''}>${ikon('kiri')}</button>
    ${nomor.map((x, i) => html`${i && x - nomor[i - 1] > 1 ? html`<i>…</i>` : ''}<button type="button" data-halaman="${x}" aria-label="Halaman ${x}" ${x === h ? 'aria-current="page"' : ''}>${x}</button>`)}
    <button type="button" data-halaman="${h + 1}" aria-label="Halaman berikutnya" ${h >= n ? 'disabled' : ''}>${ikon('kanan')}</button>
  </nav>`;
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

/** Penanda pilihan yang meluncur dari tombol lama ke tombol baru di dalam satu grup. */
export function luncur(wadah, terpilih) {
  const penanda = document.createElement('i');
  penanda.className = 'luncur';
  penanda.setAttribute('aria-hidden', 'true');
  wadah.append(penanda);
  const ukur = () => {
    const el = wadah.querySelector(terpilih);
    penanda.hidden = !el;
    if (!el) return;
    const kotak = el.closest('label') ?? el;
    penanda.style.width = `${kotak.offsetWidth}px`;
    penanda.style.transform = `translateX(${kotak.offsetLeft}px)`;
  };
  new ResizeObserver(ukur).observe(wadah);
  new MutationObserver(ukur).observe(wadah, { subtree: true, attributeFilter: ['aria-current', 'aria-pressed'] });
  wadah.addEventListener('change', ukur);
  document.fonts.ready.then(ukur);
  ukur();
  // Pasang gerakannya setelah posisi awal, supaya tidak meluncur dari pojok saat halaman dibuka.
  requestAnimationFrame(() => requestAnimationFrame(() => penanda.classList.add('hidup')));
}
