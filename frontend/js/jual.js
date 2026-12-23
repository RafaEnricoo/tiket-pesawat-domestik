import { html, api, query, referensi, rupiah, tanggal, opsi, kelasCss, kabarkan, bukaLembar, tunda, terbaru } from './util.js';
import { lembarTiket, tiketDariPesanan } from './tiket.js';
import { formPenumpang } from './penumpang.js';

const FASILITAS = {
  'First Class': { bagasi: '40 kg', makanan: 'Makanan lengkap, snack, dan minuman' },
  Bisnis: { bagasi: '30 kg', makanan: 'Makanan hangat dan minuman' },
  Premium: { bagasi: '25 kg', makanan: 'Kotak snack dan minuman' },
  Ekonomi: { bagasi: '20 kg', makanan: 'Snack ringan' },
};
// Moncong pesawat di kiri, dilihat dari atas: kursi A di sisi bawah dan F di sisi atas.
const JALUR = { F: 1, E: 2, D: 3, C: 5, B: 6, A: 7 };

export async function tampilkan(isi) {
  const pilihan = { penerbangan: null, kursi: null, penumpang: null };
  let daftar = [];
  const kota = Object.keys(referensi.kota);

  isi.innerHTML = html`<div class="jual">
    <section class="pilih-terbang" aria-label="Pilih penerbangan">
      <h1>Jual tiket</h1>
      <form class="saring">
        <label>Dari<select name="asal"><option value="">Semua kota</option>${opsi(kota)}</select></label>
        <label>Ke<select name="tujuan"><option value="">Semua kota</option>${opsi(kota)}</select></label>
        <label class="lebar">Tanggal berangkat<input type="date" name="tanggal"></label>
      </form>
      <ul class="daftar-terbang"></ul>
    </section>
    <section class="meja" aria-label="Kursi dan tiket"></section>
  </div>`;
  const form = isi.querySelector('.saring');
  const ul = isi.querySelector('.daftar-terbang');
  const meja = isi.querySelector('.meja');
  const urutDaftar = terbaru();
  const urutKursi = terbaru();

  async function muatDaftar() {
    try {
      const saring = Object.fromEntries(new FormData(form));
      const hasil = await urutDaftar(api(`/penerbangan?${query({ ...saring, mendatang: 1 })}`));
      if (!hasil) return;
      daftar = hasil;
      gambarDaftar();
      const masihAda = daftar.find((p) => p.id_penerbangan === pilihan.penerbangan?.id_penerbangan);
      if (!masihAda) await pilihTerbang(daftar[0]);
    } catch (err) { kabarkan(err.message, true); }
  }

  function gambarDaftar() {
    ul.innerHTML = daftar.length ? html`${daftar.map((p) => html`<li>
      <button type="button" data-id="${p.id_penerbangan}" aria-pressed="${p === pilihan.penerbangan || p.id_penerbangan === pilihan.penerbangan?.id_penerbangan}">
        <span class="rute-kecil">${p.berangkat.kode}<i aria-label="ke"></i>${p.tiba.kode}</span>
        <span class="jam">${p.berangkat.jam}</span>
        <span>${p.kota_asal} ke ${p.kota_tujuan}</span>
        <span class="kanan">${tanggal(p.berangkat.tanggal, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        <span>${p.maskapai}, ${p.id_penerbangan}</span>
        <span class="kanan">${p.sisa_kursi ? `Sisa ${p.sisa_kursi} kursi` : 'Penuh'}</span>
      </button></li>`)}` : html`<li class="kosong">Tidak ada penerbangan yang cocok. Ubah kota atau tanggalnya.</li>`;
  }

  async function pilihTerbang(p) {
    pilihan.penerbangan = p ?? null;
    pilihan.kursi = null;
    gambarDaftar();
    if (!p) { meja.innerHTML = html`<p class="kosong">Belum ada penerbangan yang bisa dijual. Tambahkan jadwal di menu Penerbangan.</p>`; return; }
    const kursi = await urutKursi(api(`/penerbangan/${encodeURIComponent(p.id_penerbangan)}/kursi`));
    if (kursi) gambarMeja(p, kursi);
  }

  const hargaKelas = (p, kelas) => p.jenis_tiket.find((j) => j.kelas === kelas).harga;

  function gambarMeja(p, kursi) {
    const kolom = Math.max(...kursi.map((k) => parseInt(k.nomor, 10)));
    const sisa = (kelas) => kursi.filter((k) => k.kelas === kelas && !k.terisi).length;
    meja.innerHTML = html`
      <div class="kepala-meja">
        <h2>${p.kota_asal} ke ${p.kota_tujuan}</h2>
        <p>${tanggal(p.berangkat.tanggal)}, pukul ${p.berangkat.jam} ${p.berangkat.zona}</p>
      </div>
      <ul class="harga">${referensi.kelas.map((kelas) => html`<li class="${kelasCss(kelas)}">
        <span class="contoh"></span><strong>${kelas}</strong><span>${rupiah(hargaKelas(p, kelas))}</span><small>Sisa ${sisa(kelas)}</small></li>`)}
        <li><span class="contoh terisi"></span><strong>Terisi</strong></li></ul>
      <div class="gulung" tabindex="-1">
        <div class="pesawat" style="--kolom:${kolom}" role="group" aria-label="Denah kursi. Gunakan tombol panah untuk berpindah.">
          ${Array.from({ length: kolom }, (_, i) => html`<span class="nomor" style="grid-area:4/${i + 1}">${i + 1}</span>`)}
          ${kursi.map((k) => {
            const baris = parseInt(k.nomor, 10);
            const awal = baris > 1 && [3, 6, 10].includes(baris);
            return html`<button type="button" class="kursi ${kelasCss(k.kelas)} ${awal ? 'awal' : ''}" data-kursi="${k.nomor}" data-kelas="${k.kelas}" tabindex="-1"
              style="grid-area:${JALUR[k.nomor.at(-1)]}/${baris}" title="${k.nomor}, ${k.kelas}${k.terisi ? ', terisi' : ''}"
              aria-label="Kursi ${k.nomor}, ${k.kelas}, ${k.terisi ? 'terisi' : rupiah(hargaKelas(p, k.kelas))}" aria-pressed="false"
              ${k.terisi ? 'aria-disabled="true"' : ''}>${k.nomor.at(-1)}</button>`;
          })}
        </div>
      </div>
      <form class="jual-form">
        <div class="cari-penumpang">
          <label for="cari-orang">Penumpang</label>
          <div class="baris-cari">
            <input id="cari-orang" type="search" placeholder="Ketik nama atau ID penumpang" autocomplete="off">
            <button type="button" class="tombol" data-baru>Penumpang baru</button>
          </div>
          <ul class="hasil-cari" hidden></ul>
        </div>
        <label>Pembayaran<select name="metode">${opsi(referensi.metode)}</select></label>
        <label class="centang"><input type="checkbox" name="lunas" checked> Sudah dibayar</label>
        <button class="tombol utama">Terbitkan tiket</button>
      </form>
      <div class="pratinjau"></div>`;
    pasangMeja(p);
    gambarTiket();
  }

  function gambarTiket() {
    const { penerbangan: p, kursi, penumpang } = pilihan;
    const kotak = meja.querySelector('.pratinjau');
    kotak.innerHTML = lembarTiket({
      penerbangan: p, maskapai: p.maskapai, nama: penumpang?.nama, kursi: kursi?.nomor, kelas: kursi?.kelas,
      harga: kursi && hargaKelas(p, kursi.kelas), fasilitas: kursi && FASILITAS[kursi.kelas],
    });
    meja.querySelector('.jual-form .utama').disabled = !(kursi && penumpang);
  }

  function pakaiPenumpang(orang) {
    pilihan.penumpang = orang;
    const input = meja.querySelector('#cari-orang');
    input.value = orang ? orang.nama : '';
    meja.querySelector('.hasil-cari').hidden = true;
    gambarTiket();
  }

  function pasangMeja(p) {
    const pesawat = meja.querySelector('.pesawat');
    const semuaKursi = [...pesawat.querySelectorAll('.kursi')];
    (semuaKursi.find((k) => !k.ariaDisabled) ?? semuaKursi[0]).tabIndex = 0;

    pesawat.onclick = (e) => {
      const tombol = e.target.closest('.kursi');
      if (!tombol || tombol.ariaDisabled) return;
      semuaKursi.forEach((k) => { k.setAttribute('aria-pressed', k === tombol); k.tabIndex = k === tombol ? 0 : -1; });
      pilihan.kursi = { nomor: tombol.dataset.kursi, kelas: tombol.dataset.kelas };
      gambarTiket();
    };
    pesawat.onkeydown = (e) => {
      const arah = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      const dari = e.target.closest('.kursi');
      if (!arah || !dari) return;
      e.preventDefault();
      let [kolom, jalur] = [parseInt(dari.dataset.kursi, 10), JALUR[dari.dataset.kursi.at(-1)]];
      for (let i = 0; i < 60; i++) {
        kolom += arah[0]; jalur += arah[1];
        if (jalur < 1 || jalur > 7 || kolom < 1) return;
        const ke = semuaKursi.find((k) => parseInt(k.dataset.kursi, 10) === kolom && JALUR[k.dataset.kursi.at(-1)] === jalur);
        if (ke) { dari.tabIndex = -1; ke.tabIndex = 0; ke.focus(); return; }
      }
    };

    const input = meja.querySelector('#cari-orang');
    const hasil = meja.querySelector('.hasil-cari');
    const urutCari = terbaru();
    let ditemukan = [];
    if (pilihan.penumpang) input.value = pilihan.penumpang.nama;
    input.oninput = tunda(async () => {
      if (pilihan.penumpang) { pilihan.penumpang = null; gambarTiket(); }
      const cari = input.value.trim();
      if (!cari) { hasil.hidden = true; return; }
      try {
        const jawab = await urutCari(api(`/penumpang?${query({ cari })}`));
        if (!jawab) return;
        ditemukan = jawab.data.slice(0, 6);
        hasil.innerHTML = ditemukan.length
          ? html`${ditemukan.map((o, i) => html`<li><button type="button" data-i="${i}"><strong>${o.nama}</strong> ${o.id_penumpang}, ${o.kontak.email}</button></li>`)}`
          : html`<li class="kosong">Tidak ditemukan. Tambahkan lewat tombol Penumpang baru.</li>`;
        hasil.hidden = false;
      } catch (err) { kabarkan(err.message, true); }
    }, 200);
    hasil.onclick = (e) => { const b = e.target.closest('button'); if (b) pakaiPenumpang(ditemukan[b.dataset.i]); };
    meja.querySelector('.cari-penumpang').onkeydown = (e) => { if (e.key === 'Escape') hasil.hidden = true; };
    meja.querySelector('[data-baru]').onclick = () => formPenumpang(null, pakaiPenumpang);

    const formJual = meja.querySelector('.jual-form');
    formJual.onsubmit = async (e) => {
      e.preventDefault();
      const tombol = formJual.querySelector('.utama');
      if (tombol.disabled) return;
      tombol.disabled = true;
      try {
        const pesanan = await api('/pemesanan', 'POST', {
          id_penerbangan: p.id_penerbangan, id_penumpang: pilihan.penumpang.id_penumpang, nomor_kursi: pilihan.kursi.nomor,
          metode_pembayaran: formJual.metode.value, lunas: formJual.lunas.checked,
        });
        pilihan.penumpang = null;
        kabarkan(`Tiket ${pesanan.id_pemesanan} terbit untuk ${pesanan.nama_penumpang}, kursi ${pesanan.tiket.nomor_kursi}`);
        bukaLembar(`Tiket ${pesanan.id_pemesanan}`, tiketDariPesanan(pesanan));
        await segarkan(p);
      } catch (err) {
        kabarkan(err.message, true);
        await segarkan(p); // kursi mungkin baru saja terjual di loket lain
      }
    };
  }

  async function segarkan(p) {
    const orang = pilihan.penumpang;
    await muatDaftar();
    await pilihTerbang(daftar.find((x) => x.id_penerbangan === p.id_penerbangan) ?? daftar[0]);
    if (orang) pakaiPenumpang(orang);
  }

  form.onchange = muatDaftar;
  ul.onclick = (e) => {
    const tombol = e.target.closest('button');
    if (tombol) pilihTerbang(daftar.find((p) => p.id_penerbangan === tombol.dataset.id)).catch((err) => kabarkan(err.message, true));
  };
  await muatDaftar();
}
