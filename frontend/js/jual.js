import { html, ikon, luncur, api, query, referensi, rupiah, tanggal, opsi, kelasCss, kabarkan, bukaLembar, tunda, terbaru } from './util.js';
import { lembarTiket, tiketDariPesanan } from './tiket.js';
import { formPenumpang } from './penumpang.js';
import { ekor } from './liveri.js';

const FASILITAS = {
  'First Class': { bagasi: '40 kg', makanan: 'Makanan lengkap, snack, dan minuman' },
  Bisnis: { bagasi: '30 kg', makanan: 'Makanan hangat dan minuman' },
  Premium: { bagasi: '25 kg', makanan: 'Kotak snack dan minuman' },
  Ekonomi: { bagasi: '20 kg', makanan: 'Snack ringan' },
};
// Moncong pesawat di kiri, dilihat dari atas: kursi A di sisi bawah dan F di sisi atas.
const JALUR = { F: 1, E: 2, D: 3, C: 5, B: 6, A: 7 };
const KURSI = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.500c1.500 0 2.200.8 2.500 2.200L11 13h6.500a2 2 0 0 1 2 2v2.500H9.500c-1.600 0-2.600-.8-3-2.400L4.600 6.500C4.200 4.800 5.300 3.500 7 3.500ZM8 17.500h9V21H8Z"/></svg>`;
const LEGA = ['First Class', 'Bisnis']; // susunan 2-2, kursinya lebih lebar
const layarLebar = matchMedia('(min-width: 1101px)');

export async function tampilkan(isi) {
  const pilihan = { penerbangan: null, kursi: null, penumpang: null };
  let daftar = [];
  let kursi = [];
  let panggung = null;
  let tampilan = 'luar'; // luar, kabin, atau denah
  // Pilihan pencarian hanya berisi kota dan tanggal yang memang punya jadwal.
  const jadwal = await api('/penerbangan?mendatang=1').catch(() => []);
  const unik = (ambil) => [...new Set(jadwal.map(ambil))].sort();

  isi.innerHTML = html`<div class="jual">
    <div class="panggung"></div>
    <section class="papan-terbang" aria-label="Pilih penerbangan">
      <h1>Jual tiket</h1>
      <form class="saring">
        <label>Dari<select name="asal"><option value="">Semua kota</option>${opsi(unik((p) => p.kota_asal))}</select></label>
        <label>Ke<select name="tujuan"><option value="">Semua kota</option>${opsi(unik((p) => p.kota_tujuan))}</select></label>
        <label class="lebar">Tanggal berangkat<select name="tanggal"><option value="">Semua tanggal</option>${opsi(unik((p) => p.berangkat.tanggal).map((t) => [t, tanggal(t, { weekday: 'long', day: 'numeric', month: 'long' })]))}</select></label>
      </form>
      <ul class="daftar-terbang"></ul>
    </section>
    <div class="judul-rute" aria-live="polite"></div>
    <section class="denah" aria-label="Denah kursi" hidden></section>
    <div class="kendali">
      <ul class="harga"></ul>
      <div class="tampilan" role="group" aria-label="Tampilan pesawat">
        <button type="button" data-tampilan="luar">Pesawat</button>
        <button type="button" data-tampilan="kabin">Pilih kursi</button>
        <button type="button" data-tampilan="denah">Denah 2D</button>
      </div>
    </div>
    <aside class="kasir" aria-label="Tiket">
      <div class="pratinjau"></div>
      <form class="jual-form">
        <div class="cari-penumpang">
          <label for="cari-orang">Penumpang</label>
          <input id="cari-orang" type="search" placeholder="Ketik nama atau ID" autocomplete="off">
          <ul class="hasil-cari" hidden></ul>
          <button type="button" class="teks" data-baru>${ikon('tambah')}Tambah penumpang baru</button>
        </div>
        <label>Pembayaran<select name="metode">${opsi(referensi.metode)}</select></label>
        <label class="centang"><input type="checkbox" role="switch" name="lunas" checked>Sudah dibayar</label>
        <button class="tombol terbit" disabled>Terbitkan tiket</button>
      </form>
    </aside>
    <div class="label-kursi" role="status" hidden></div>
  </div>`;
  const cari = (s) => isi.querySelector(s);
  luncur(cari('.tampilan'), '[aria-pressed=true]');
  const form = cari('.saring');
  const ul = cari('.daftar-terbang');
  const formJual = cari('.jual-form');
  const label = cari('.label-kursi');
  const urutDaftar = terbaru();
  const urutKursi = terbaru();
  const hargaKelas = (p, kelas) => p.jenis_tiket.find((j) => j.kelas === kelas).harga;

  // ---------- Panggung 3D ----------
  try {
    const { buatPanggung } = await import('./panggung.js');
    if (!isi.isConnected) return undefined;
    const kotak = cari('.panggung');
    panggung = await buatPanggung(kotak, {
      area() {
        // Pakai offset, bukan getBoundingClientRect, supaya animasi masuk panel tidak ikut terukur.
        if (!layarLebar.matches) return { kiri: 0, kanan: 0, atas: 0, bawah: 0 };
        const [papan, rute, kendali, kasir] = ['.papan-terbang', '.judul-rute', '.kendali', '.kasir'].map(cari);
        return {
          kiri: papan.offsetLeft + papan.offsetWidth + 12, kanan: kotak.offsetWidth - kasir.offsetLeft + 12,
          atas: rute.offsetTop + rute.offsetHeight, bawah: kotak.offsetHeight - kendali.offsetTop,
        };
      },
      saatPilih: (k) => pilihKursi(k),
      saatTunjuk(k, x, y, papanTik) {
        label.hidden = !k;
        if (!k) return;
        const teks = `${k.nomor}, ${k.kelas}, ${k.terisi ? 'terisi' : rupiah(hargaKelas(pilihan.penerbangan, k.kelas))}`;
        if (label.textContent !== teks) label.textContent = teks;
        if (!papanTik) label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -130%)`;
      },
    });
    if (!isi.isConnected) { panggung.buang(); return undefined; }
  } catch (err) {
    // Tanpa WebGL, loket tetap bisa dipakai lewat denah 2D.
    console.warn('Tampilan 3D tidak tersedia, memakai denah 2D.', err);
    tampilan = 'denah';
    cari('.jual').classList.add('tanpa-3d');
    isi.querySelectorAll('[data-tampilan]').forEach((b) => { b.disabled = b.dataset.tampilan !== 'denah'; });
  }

  function gantiTampilan(baru) {
    tampilan = baru;
    isi.querySelectorAll('[data-tampilan]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tampilan === baru));
    cari('.denah').hidden = baru !== 'denah';
    cari('.jual').dataset.tampilan = baru;
    panggung?.tampilkan(baru);
  }

  // ---------- Daftar penerbangan ----------
  async function muatDaftar() {
    try {
      const hasil = await urutDaftar(api(`/penerbangan?${query({ ...Object.fromEntries(new FormData(form)), mendatang: 1 })}`));
      if (!hasil) return;
      daftar = hasil;
      gambarDaftar();
      if (!daftar.some((p) => p.id_penerbangan === pilihan.penerbangan?.id_penerbangan)) await pilihTerbang(daftar[0]);
    } catch (err) { kabarkan(err.message, true); }
  }

  function gambarDaftar() {
    ul.innerHTML = daftar.length ? html`${daftar.map((p) => html`<li>
      <button type="button" data-id="${p.id_penerbangan}" aria-pressed="${p.id_penerbangan === pilihan.penerbangan?.id_penerbangan}">
        ${ekor(p.id_maskapai, 34)}
        <span class="rute-kecil">${p.berangkat.kode}<i aria-label="ke"></i>${p.tiba.kode}</span>
        <span class="jam">${p.berangkat.jam}</span>
        <span class="penuh">${p.kota_asal} ke ${p.kota_tujuan}</span>
        <span>${tanggal(p.berangkat.tanggal, { weekday: 'short', day: 'numeric', month: 'short' })}, ${p.id_penerbangan}</span>
        <span class="kanan">${p.sisa_kursi ? `Sisa ${p.sisa_kursi}` : 'Penuh'}</span>
      </button></li>`)}` : html`<li class="kosong">Tidak ada penerbangan yang cocok. Ubah kota atau tanggalnya.</li>`;
  }

  async function pilihTerbang(p, animasi = true) {
    pilihan.penerbangan = p ?? null;
    pilihan.kursi = null;
    ul.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === p?.id_penerbangan));
    cari('.jual').classList.toggle('tanpa-jadwal', !p);
    if (!p) {
      cari('.judul-rute').innerHTML = html`<h2>Belum ada penerbangan</h2><p>Ubah pencarian atau tambahkan jadwal di menu Penerbangan.</p>`;
      return;
    }
    gambarTiket();
    const hasil = await urutKursi(api(`/penerbangan/${encodeURIComponent(p.id_penerbangan)}/kursi`));
    if (!hasil || !isi.isConnected) return;
    kursi = hasil;
    gambarRute(p);
    gambarDenah(p);
    const [j, m] = p.berangkat.jam.split(':').map(Number);
    // Tulisan di atas langit gelap berwarna putih, di atas langit terang berwarna gelap.
    cari('.jual').dataset.langit = j + m / 60 < 4.9 || j + m / 60 > 19 ? 'gelap' : 'terang';
    panggung?.muat({ kursi, nomor: p.id_penerbangan, maskapai: p.maskapai, idMaskapai: p.id_maskapai }, j + m / 60, animasi);
  }

  function gambarRute(p) {
    cari('.judul-rute').innerHTML = html`<h2>${p.kota_asal} ke ${p.kota_tujuan}</h2>
      <p>${tanggal(p.berangkat.tanggal)}, pukul ${p.berangkat.jam} ${p.berangkat.zona}</p>`;
    cari('.harga').innerHTML = html`${referensi.kelas.map((kelas) => html`<li><button type="button" class="${kelasCss(kelas)}" data-kelas="${kelas}">
      ${KURSI}<strong>${kelas}</strong><span>${rupiah(hargaKelas(p, kelas))}</span><small>Sisa ${kursi.filter((k) => k.kelas === kelas && !k.terisi).length}</small></button></li>`)}`;
  }

  // ---------- Denah 2D ----------
  function gambarDenah(p) {
    const kolom = Math.max(...kursi.map((k) => parseInt(k.nomor, 10)));
    // Kelompok baris per kelas, dipisah lorong kecil supaya batas kelasnya terlihat.
    const zona = referensi.kelas.map((kelas) => {
      const baris = kursi.filter((k) => k.kelas === kelas).map((k) => parseInt(k.nomor, 10));
      return { kelas, dari: Math.min(...baris), sampai: Math.max(...baris) };
    }).filter((z) => z.dari <= z.sampai);
    const letak = (nomor) => nomor + zona.findIndex((z) => nomor <= z.sampai);
    const susunan = zona.map((z) => `repeat(${z.sampai - z.dari + 1},minmax(var(--lebar-kursi),1fr))`).join(' var(--sela) ');
    cari('.denah').innerHTML = html`<div class="keterangan"><span class="bisa"><i></i><i></i><i></i><i></i>Berwarna bisa dipilih</span><span class="terisi"><i></i>Abu-abu sudah terisi</span><span class="dipilih"><i></i>Pilihanmu</span>
      ${panggung ? html`<button type="button" class="teks" data-kembali>Ganti penerbangan</button>` : ''}</div>
      <div class="gulung" tabindex="-1">
      <div class="pesawat" style="grid-template-columns:${susunan}" role="group" aria-label="Denah kursi. Gunakan tombol panah untuk berpindah.">
        ${zona.map((z) => html`<span class="nama-kelas ${kelasCss(z.kelas)}" style="grid-column:${letak(z.dari)}/${letak(z.sampai) + 1}">${z.kelas}</span>`)}
        <i class="mesin"></i><i class="mesin bawah"></i><i class="sayap"></i><i class="sayap bawah"></i><i class="sirip-ekor"></i><i class="sirip-ekor bawah"></i><i class="ekor-tegak"></i>
        ${Array.from({ length: kolom }, (_, i) => html`<span class="nomor" style="grid-area:5/${letak(i + 1)}">${i + 1}</span>`)}
        ${kursi.map((k) => html`<button type="button" class="kursi ${kelasCss(k.kelas)} ${LEGA.includes(k.kelas) ? 'lega' : ''}" data-kursi="${k.nomor}" tabindex="-1"
          style="grid-area:${JALUR[k.nomor.at(-1)] + 1}/${letak(parseInt(k.nomor, 10))};--n:${parseInt(k.nomor, 10)}" title="${k.nomor}, ${k.kelas}${k.terisi ? ', terisi' : ''}"
          aria-label="Kursi ${k.nomor}, ${k.kelas}, ${k.terisi ? 'terisi' : rupiah(hargaKelas(p, k.kelas))}" aria-pressed="false"
          ${k.terisi ? 'aria-disabled="true"' : ''}>${k.nomor.at(-1)}</button>`)}
      </div></div>`;
    const tombol = [...isi.querySelectorAll('.kursi')];
    (tombol.find((k) => !k.ariaDisabled) ?? tombol[0]).tabIndex = 0;
  }
  cari('.denah').onclick = (e) => {
    if (e.target.closest('[data-kembali]')) { gantiTampilan('luar'); cari('.daftar-terbang [aria-pressed=true]')?.focus(); return; }
    const t = e.target.closest('.kursi');
    if (t && !t.ariaDisabled) pilihKursi(kursi.find((k) => k.nomor === t.dataset.kursi));
  };
  cari('.denah').onkeydown = (e) => {
    const arah = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const dari = e.target.closest('.kursi');
    if (!arah || !dari) return;
    e.preventDefault();
    const semua = [...isi.querySelectorAll('.kursi')];
    let [kolom, jalur] = [parseInt(dari.dataset.kursi, 10), JALUR[dari.dataset.kursi.at(-1)]];
    for (let i = 0; i < 60; i++) {
      kolom += arah[0]; jalur += arah[1];
      if (jalur < 1 || jalur > 7 || kolom < 1) return;
      const ke = semua.find((k) => parseInt(k.dataset.kursi, 10) === kolom && JALUR[k.dataset.kursi.at(-1)] === jalur);
      if (ke) { dari.tabIndex = -1; ke.tabIndex = 0; ke.focus(); return; }
    }
  };

  function pilihKursi(k) {
    pilihan.kursi = { nomor: k.nomor, kelas: k.kelas };
    isi.querySelectorAll('.kursi').forEach((t) => {
      const ini = t.dataset.kursi === k.nomor;
      t.setAttribute('aria-pressed', ini);
      t.tabIndex = ini ? 0 : -1;
    });
    panggung?.pilih(k.nomor);
    gambarTiket();
  }

  // ---------- Tiket dan penumpang ----------
  function gambarTiket() {
    const { penerbangan: p, kursi: k, penumpang } = pilihan;
    cari('.pratinjau').innerHTML = lembarTiket({
      penerbangan: p, maskapai: p.maskapai, nama: penumpang?.nama, kursi: k?.nomor, kelas: k?.kelas,
      harga: k && hargaKelas(p, k.kelas), fasilitas: k && FASILITAS[k.kelas],
    });
    const tombol = cari('.terbit');
    tombol.disabled = !(k && penumpang);
    tombol.textContent = !k ? 'Pilih kursi dulu' : !penumpang ? 'Pilih penumpang dulu' : 'Terbitkan tiket';
  }

  const input = cari('#cari-orang');
  const hasilCari = cari('.hasil-cari');
  const urutCari = terbaru();
  let ditemukan = [];
  function pakaiPenumpang(orang) {
    pilihan.penumpang = orang;
    input.value = orang ? orang.nama : '';
    hasilCari.hidden = true;
    if (pilihan.penerbangan) gambarTiket();
  }
  input.oninput = tunda(async () => {
    if (pilihan.penumpang) { pilihan.penumpang = null; gambarTiket(); }
    const kata = input.value.trim();
    if (!kata) { hasilCari.hidden = true; return; }
    try {
      const jawab = await urutCari(api(`/penumpang?${query({ cari: kata })}`));
      if (!jawab) return;
      ditemukan = jawab.data.slice(0, 5);
      hasilCari.innerHTML = ditemukan.length
        ? html`${ditemukan.map((o, i) => html`<li><button type="button" data-i="${i}"><strong>${o.nama}</strong><br>${o.id_penumpang}, ${o.kontak.email}</button></li>`)}`
        : html`<li class="kosong">Tidak ditemukan. Tambahkan sebagai penumpang baru.</li>`;
      hasilCari.hidden = false;
    } catch (err) { kabarkan(err.message, true); }
  }, 200);
  hasilCari.onclick = (e) => { const b = e.target.closest('button'); if (b) pakaiPenumpang(ditemukan[b.dataset.i]); };
  cari('.cari-penumpang').onkeydown = (e) => { if (e.key === 'Escape') hasilCari.hidden = true; };
  cari('[data-baru]').onclick = () => formPenumpang(null, pakaiPenumpang);

  formJual.onsubmit = async (e) => {
    e.preventDefault();
    const tombol = cari('.terbit');
    if (tombol.disabled) return;
    tombol.disabled = true;
    const p = pilihan.penerbangan;
    try {
      const pesanan = await api('/pemesanan', 'POST', {
        id_penerbangan: p.id_penerbangan, id_penumpang: pilihan.penumpang.id_penumpang, nomor_kursi: pilihan.kursi.nomor,
        metode_pembayaran: formJual.metode.value, lunas: formJual.lunas.checked,
      });
      pakaiPenumpang(null);
      kabarkan(`Tiket ${pesanan.id_pemesanan} terbit untuk ${pesanan.nama_penumpang}, kursi ${pesanan.tiket.nomor_kursi}`);
      bukaLembar(`Tiket ${pesanan.id_pemesanan}`, tiketDariPesanan(pesanan));
    } catch (err) { kabarkan(err.message, true); }
    // Muat ulang juga saat gagal, karena kursinya mungkin baru terjual di loket lain.
    await muatDaftar();
    const terbaruP = daftar.find((x) => x.id_penerbangan === p.id_penerbangan);
    if (terbaruP) await pilihTerbang(terbaruP, false).catch((err) => kabarkan(err.message, true));
  };

  form.onchange = muatDaftar;
  ul.onclick = (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.id !== pilihan.penerbangan?.id_penerbangan) pilihTerbang(daftar.find((p) => p.id_penerbangan === b.dataset.id)).catch((err) => kabarkan(err.message, true));
  };
  cari('.kendali').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tampilan) return void gantiTampilan(b.dataset.tampilan);
    if (tampilan === 'denah') {
      isi.querySelector(`.kursi.${kelasCss(b.dataset.kelas)}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    } else { if (tampilan !== 'kabin') gantiTampilan('kabin'); panggung.keKelas(b.dataset.kelas); }
  };

  gantiTampilan(tampilan);
  await muatDaftar();
  panggung?.ukur();
  return () => panggung?.buang();
}
