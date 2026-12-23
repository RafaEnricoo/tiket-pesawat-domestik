import * as T from '../vendor/three.js';
import { buatLangit } from './langit.js';
import { buatPesawat } from './pesawat3d.js';

const lerp = T.MathUtils.lerp;
const jepit = T.MathUtils.clamp;
const LAMPU = new T.Color('#fff1dc');

/** Pegas teredam kritis: mulai pelan, berhenti pelan, dan tidak memantul. */
function pegas(kini, laju, tuju, waktu, dt) {
  const w = 2 / waktu;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  for (const s of ['x', 'y', 'z']) {
    const beda = kini[s] - tuju[s];
    const d = (laju[s] + w * beda) * dt;
    laju[s] = (laju[s] - w * d) * e;
    kini[s] = tuju[s] + (beda + d) * e;
  }
}

/**
 * Panggung 3D halaman jual tiket.
 * `area()` mengembalikan bagian kanvas yang tidak tertutup panel: { kiri, kanan, atas, bawah } dalam piksel.
 */
export async function buatPanggung(wadah, { area, saatPilih, saatTunjuk }) {
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kecil = matchMedia('(max-width: 860px)').matches;
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // Setajam layarnya, sampai 4K. Layar biasa digambar 1,5 kali lebih rapat lalu diperkecil supaya tepinya halus.
  let rasio = kecil ? Math.min(devicePixelRatio, 2) : Math.min(Math.max(devicePixelRatio, 1.5), 2);
  renderer.setPixelRatio(rasio);
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const kanvas = renderer.domElement;
  kanvas.tabIndex = 0;
  kanvas.setAttribute('role', 'application');
  kanvas.setAttribute('aria-label', 'Kabin pesawat 3D. Tekan tombol panah untuk berpindah kursi dan Enter untuk memilih.');
  wadah.append(kanvas);

  const adegan = new T.Scene();
  const kamera = new T.PerspectiveCamera(26, 1, 1, 1600);
  let langit;
  try { langit = await buatLangit(renderer, { hemat: kecil }); } catch (err) { renderer.dispose(); kanvas.remove(); throw err; }
  adegan.add(langit.grup);
  const matahari = new T.DirectionalLight('#fff', 3);
  matahari.position.set(-9, 26, 15);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(kecil ? 2048 : 4096, kecil ? 2048 : 4096);
  matahari.shadow.bias = -0.0006;
  matahari.shadow.normalBias = 0.04;
  Object.assign(matahari.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 70 });
  const tepi = new T.DirectionalLight('#fff', 1.4);
  tepi.position.set(16, 6, -22);
  const ruang = new T.HemisphereLight('#fff', '#8aa', 0.5);
  adegan.add(matahari, tepi, ruang);
  adegan.environmentIntensity = 0.95;

  let pesawat = null;
  let modeKabin = false;
  let buka = 0;
  let memasang = false;
  let antre = 0; // penanda pergantian pesawat terakhir
  let gerak = null; // { mulai, lama, dari, ke, kurva, selesai }
  let sembunyi = false; // pesawat menyingkir saat denah 2D dibuka
  let bekerja = 0;
  let geserX = 0; // posisi pesawat, 0 berarti di tengah
  let malam = 0;
  let fokusX = 0;
  let kursor = null;
  let seret = null;
  const putar = { x: 0, y: 0, tx: 0, ty: 0 };
  const arah = { x: 0, y: 0 };
  const mata = new T.Vector3(-40, 16, 60);
  const pandang = new T.Vector3();
  const [tMata, tPandang, lMata, lPandang] = [1, 2, 3, 4].map(() => new T.Vector3());
  const pBuka = { x: 0, y: 0, z: 0 };
  const lBuka = { x: 0, y: 0, z: 0 };
  const tBuka = { x: 0, y: 0, z: 0 };
  let skalaAwan = kecil ? 0.5 : 0.62;
  let awanLama = 9; // jumlah gambar sejak awan terakhir digambar
  let lebar = 1;
  let tinggi = 1;
  let bebas = { kiri: 0, kanan: 0, atas: 0, bawah: 0 };
  let kotorSampai = 0;
  const kotori = (ms = 400) => { kotorSampai = Math.max(kotorSampai, performance.now() + ms); };

  function ukur() {
    lebar = wadah.clientWidth;
    tinggi = wadah.clientHeight;
    if (!lebar || !tinggi) return;
    bebas = area();
    renderer.setSize(lebar, tinggi, false);
    langit.ukur(lebar, tinggi, skalaAwan);
    awanLama = 9;
    kamera.aspect = lebar / tinggi;
    // Geser titik tengah kamera ke tengah bagian yang tidak tertutup panel.
    kamera.setViewOffset(lebar, tinggi, -(bebas.kiri - bebas.kanan) / 2, -(bebas.atas - bebas.bawah) / 2, lebar, tinggi);
    kotori();
  }
  const pengamat = new ResizeObserver(ukur);
  pengamat.observe(wadah);

  function tujuanKamera() {
    const tanV = Math.tan(T.MathUtils.degToRad(kamera.fov / 2));
    const muatX = tanV * ((lebar - bebas.kiri - bebas.kanan) / tinggi); // setengah lebar bidang bebas pada jarak 1
    const muatY = tanV * ((tinggi - bebas.atas - bebas.bawah) / tinggi);
    if (modeKabin && pesawat) {
      const jarak = jepit((kecil ? 3 : 6.2) / muatX, 3 / muatY, 38);
      tPandang.set(fokusX, -0.35, 0.1);
      tMata.set(fokusX, jarak * 0.92, jarak * 0.39);
    } else {
      const panjang = pesawat?.tata.total ?? 36;
      const jarak = Math.max((panjang * 0.53) / muatX, 9.5 / muatY);
      const yaw = -0.56 + putar.x + arah.x * 0.06;
      const pitch = jepit(0.2 + putar.y + arah.y * 0.03, -0.08, 1.1);
      tPandang.set(-panjang * 0.035 * Math.cos(yaw), 1, 0);
      tMata.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(jarak).add(tPandang);
    }
  }

  // ---------- Putaran gambar ----------
  let lalu = performance.now();
  let hitung = 0;
  let jumlah = 0;
  function gambar(kini) {
    const mentah = (kini - lalu) / 1000;
    lalu = kini;
    const dt = Math.min(mentah, 0.05);
    if (tenang && kini > kotorSampai) return;
    const t = kini / 1000;
    if (gerak) {
      const p = jepit((kini - gerak.mulai) / gerak.lama, 0, 1);
      geserX = lerp(gerak.dari, gerak.ke, gerak.kurva(p));
      if (p === 1) { const { selesai } = gerak; gerak = null; selesai(); }
    }
    const k = tenang ? 1 : 1 - Math.exp(-dt * 3.4);
    const tuju = modeKabin && !gerak ? 1 : 0;
    const sebelum = buka;
    tBuka.x = tuju;
    if (tenang) pBuka.x = tuju;
    else pegas(pBuka, lBuka, tBuka, 0.42, dt);
    buka = Math.abs(tuju - pBuka.x) < 0.002 ? tuju : pBuka.x;
    if (sebelum !== buka) renderer.shadowMap.needsUpdate = true;
    putar.x += (putar.tx - putar.x) * k;
    putar.y += (putar.ty - putar.y) * k;
    tujuanKamera();
    if (tenang) { mata.copy(tMata); pandang.copy(tPandang); } else {
      const waktu = seret ? 0.12 : 0.5;
      pegas(mata, lMata, tMata, waktu, dt);
      pegas(pandang, lPandang, tPandang, waktu, dt);
    }
    kamera.position.copy(mata);
    kamera.lookAt(pandang);

    langit.perbarui(tenang ? 99 : dt, tenang ? 0 : 16);
    malam = langit.kini.bintang;
    matahari.color.copy(langit.kini.cahaya);
    matahari.intensity = langit.kini.kuat * lerp(1, 0.85, buka) + buka * malam * 1.3;
    tepi.color.copy(langit.kini.cahaya);
    tepi.position.set(24, 3 + langit.kini.tinggi * 26, -30);
    // Saat atap terbuka, lampu kabin ikut menerangi.
    ruang.color.copy(langit.kini.cakrawala).lerp(LAMPU, buka * (0.6 + malam * 0.3));
    ruang.groundColor.copy(langit.kini.surya);
    ruang.intensity = 0.2 + buka * 0.5 + malam * (0.55 + buka * 1.1);

    if (pesawat) {
      const ayun = tenang ? 0 : 1 - buka * 0.9;
      pesawat.grup.position.set(geserX, Math.sin(t * 0.8) * 0.22 * ayun - Math.abs(geserX) * 0.05, 0);
      pesawat.grup.rotation.x = Math.sin(t * 0.55) * 0.025 * ayun;
      pesawat.grup.rotation.z = Math.sin(t * 0.4) * 0.008 * ayun;
      pesawat.perbarui(tenang ? 0 : dt, t, buka, malam);
      labeli();
    }
    // Awan bergerak pelan, jadi cukup digambar selang-seling saat kamera hampir diam.
    awanLama += 1;
    if (awanLama > 1 || Math.hypot(lMata.x, lMata.y, lMata.z) > 0.6) { langit.gambarAwan(kamera); awanLama = 0; }
    renderer.render(adegan, kamera);

    // Turunkan ketajaman kalau komputernya kewalahan.
    const sibuk = gerak || memasang || (buka > 0 && buka < 1);
    if (mentah < 0.25 && !sibuk) { jumlah += mentah; hitung += 1; }
    if (hitung === 45) {
      const rata = jumlah / hitung;
      hitung = jumlah = 0;
      if (rata > 0.0185) {
        // Awan dulu yang diperkecil karena memang lembut, baru ketajaman pesawat.
        if (skalaAwan > 0.34) skalaAwan = Math.max(0.34, skalaAwan * 0.75);
        else if (rasio > (rata > 0.03 ? 0.75 : Math.min(devicePixelRatio, 1))) rasio = Math.max(0.75, rasio - 0.25);
        else return;
        renderer.setPixelRatio(rasio);
        ukur();
      }
    }
  }
  const jalan = () => { lalu = performance.now(); renderer.setAnimationLoop(document.hidden ? null : gambar); };
  document.addEventListener('visibilitychange', jalan);

  // ---------- Memilih kursi ----------
  const penunjuk = new T.Raycaster();
  const layar = new T.Vector2();
  const titik = new T.Vector3();
  function kursiDi(e) {
    if (!pesawat || !modeKabin || buka < 0.6) return -1;
    const r = kanvas.getBoundingClientRect();
    layar.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    penunjuk.setFromCamera(layar, kamera);
    return penunjuk.intersectObject(pesawat.sentuh, false)[0]?.instanceId ?? -1;
  }
  let tunjukan = -1;
  function tunjuk(i) {
    if (i === tunjukan) return;
    tunjukan = i;
    pesawat?.tunjuk(i);
    kanvas.style.cursor = i >= 0 ? (pesawat.tata.letak[i].terisi ? 'not-allowed' : 'pointer') : '';
    if (i < 0) saatTunjuk(null);
    kotori();
  }
  function labeli() {
    if (tunjukan < 0) return;
    const k = pesawat.tata.letak[tunjukan];
    titik.set(k.x, 0.75, k.z).applyMatrix4(pesawat.grup.matrixWorld).project(kamera);
    saatTunjuk(k, ((titik.x + 1) / 2) * lebar, ((1 - titik.y) / 2) * tinggi);
  }
  const batasFokus = () => [pesawat.tata.awal + 2.5, pesawat.tata.akhir - 2.5];
  const kejar = (x) => { const [a, b] = batasFokus(); fokusX = jepit(x, a, b); kotori(1500); };

  kanvas.onpointerdown = (e) => {
    seret = { x: e.clientX, y: e.clientY, jauh: 0, fokus: fokusX, px: putar.tx, py: putar.ty };
    kanvas.setPointerCapture(e.pointerId);
  };
  kanvas.onpointermove = (e) => {
    const r = kanvas.getBoundingClientRect();
    arah.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    arah.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!seret) { if (e.pointerType === 'mouse') tunjuk(kursiDi(e)); return; }
    const [dx, dy] = [e.clientX - seret.x, e.clientY - seret.y];
    seret.jauh = Math.max(seret.jauh, Math.hypot(dx, dy));
    if (seret.jauh < 6) return;
    tunjuk(-1);
    if (modeKabin) {
      const skala = (2 * mata.distanceTo(pandang) * Math.tan(T.MathUtils.degToRad(kamera.fov / 2))) / tinggi;
      kejar(seret.fokus - dx * skala);
    } else {
      putar.tx = seret.px - dx * 0.006;
      putar.ty = jepit(seret.py + dy * 0.005, -0.18, 0.9);
      kotori(1500);
    }
  };
  kanvas.onpointerup = (e) => {
    const klik = seret && seret.jauh < 6;
    seret = null;
    if (!klik) return;
    const i = kursiDi(e);
    if (i >= 0 && !pesawat.tata.letak[i].terisi) { kursor = i; saatPilih(pesawat.tata.letak[i]); }
  };
  kanvas.onpointercancel = () => { seret = null; };
  kanvas.onpointerleave = () => { arah.x = arah.y = 0; if (!seret) tunjuk(-1); };
  kanvas.addEventListener('wheel', (e) => {
    if (!modeKabin || !pesawat) return;
    e.preventDefault();
    kejar(fokusX + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.012);
  }, { passive: false });
  kanvas.onkeydown = (e) => {
    if (!modeKabin || !pesawat) return;
    const daftar = pesawat.tata.letak;
    if ((e.key === 'Enter' || e.key === ' ') && kursor !== null) {
      e.preventDefault();
      if (!daftar[kursor].terisi) saatPilih(daftar[kursor]);
      return;
    }
    const langkah = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!langkah) return;
    e.preventDefault();
    if (kursor === null) kursor = daftar.reduce((a, k, i) => (Math.abs(k.x - fokusX) < Math.abs(daftar[a].x - fokusX) ? i : a), 0);
    else {
      const k = daftar[kursor];
      let terbaik = null;
      let nilai = Infinity;
      daftar.forEach((d, i) => {
        const [dx, dz] = [d.x - k.x, d.z - k.z];
        const maju = dx * langkah[0] + dz * langkah[1];
        if (maju < 0.2) return;
        const n = maju + Math.abs(langkah[0] ? dz : dx) * 5;
        if (n < nilai) { nilai = n; terbaik = i; }
      });
      if (terbaik !== null) kursor = terbaik;
    }
    tunjuk(kursor);
    kejar(daftar[kursor].x);
    saatTunjuk(daftar[kursor], undefined, undefined, true);
  };

  // ---------- Perintah dari halaman ----------
  const jeda = () => new Promise((lanjut) => { requestAnimationFrame(lanjut); });
  /** Bangun pesawat baru sedikit demi sedikit, lalu tukar setelah semuanya siap di kartu grafis. */
  async function pasang(...isi) {
    memasang = true;
    try { return await susun(...isi); } finally { memasang = false; }
  }
  async function susun(data, giliran) {
    const baru = await buatPesawat(data, tenang ? () => {} : jeda);
    if (giliran !== antre) { baru.buang(); return false; }
    baru.grup.position.x = 500;
    adegan.add(baru.grup);
    await renderer.compileAsync(adegan, kamera);
    const tekstur = new Set();
    baru.grup.traverse((o) => { for (const v of Object.values(o.material ?? {})) if (v?.isTexture) tekstur.add(v); });
    for (const x of tekstur) {
      renderer.initTexture(x);
      if (!tenang) await jeda();
    }
    if (giliran !== antre) { adegan.remove(baru.grup); baru.buang(); return false; }
    const lama = pesawat;
    pesawat = baru;
    if (lama) { adegan.remove(lama.grup); lama.buang(); }
    tunjukan = -1;
    kursor = null;
    kanvas.style.cursor = '';
    saatTunjuk(null);
    renderer.shadowMap.needsUpdate = true;
    kotori(1500);
    return true;
  }
  const terbang = (dari, ke, lama, kurva) => new Promise((selesai) => {
    gerak = { mulai: performance.now(), lama, dari, ke, kurva, selesai };
  });

  /** Masuk atau keluarkan pesawat sesuai tampilan terakhir yang dipilih. */
  function selaraskan() {
    if (bekerja || !pesawat) return;
    if (tenang) { geserX = sembunyi ? -200 : 0; kotori(); return; }
    if (sembunyi && geserX > -95) terbang(geserX, -95, 750, (p) => p * p * p);
    if (!sembunyi && geserX !== 0) terbang(geserX < -60 ? 95 : geserX, 0, 1300, (p) => 1 - (1 - p) ** 4);
  }

  jalan();
  return {
    /** Ganti pesawat. Tanpa `animasi`, hanya isi kursinya yang diperbarui di tempat. */
    async muat(...isi) {
      bekerja += 1;
      try { await this.ganti(...isi); } finally { bekerja -= 1; selaraskan(); }
    },
    async ganti(data, jam, animasi = true) {
      const giliran = ++antre;
      if (!animasi || tenang) {
        if (!await pasang(data, giliran)) return;
        if (!sembunyi) geserX = 0;
        adegan.environment = langit.keJam(jam, tenang);
        if (animasi) fokusX = pesawat.tata.awal + 4;
        return;
      }
      if (pesawat && !sembunyi) await terbang(geserX, -95, 750, (p) => p * p * p);
      if (giliran !== antre) return;
      adegan.environment = langit.keJam(jam, !pesawat);
      if (!await pasang(data, giliran)) return;
      if (sembunyi) { geserX = -95; return; }
      geserX = 95;
      fokusX = pesawat.tata.awal + 4;
      putar.tx = putar.ty = 0;
      await terbang(95, 0, 1700, (p) => 1 - (1 - p) ** 4);
    },
    tampilkan(cara) {
      const aktif = cara === 'kabin';
      modeKabin = aktif;
      sembunyi = cara === 'denah';
      selaraskan();
      putar.tx = putar.ty = 0;
      if (!aktif) tunjuk(-1);
      kotori(2500);
    },
    keKelas(kelas) {
      const x = pesawat.tata.letak.filter((k) => k.kelas === kelas).map((k) => k.x);
      if (!x.length) return;
      // Ekonomi panjang, jadi mulai dari baris terdepannya.
      kejar(kelas === 'Ekonomi' ? x[0] + 4 : (x[0] + x.at(-1)) / 2);
    },
    pilih(nomor) {
      pesawat?.pilih(nomor);
      renderer.shadowMap.needsUpdate = true;
      kotori(1500);
    },
    ukur,
    get info() { return { rasio, skalaAwan, gambar: renderer.info.render.calls, segitiga: renderer.info.render.triangles }; },
    buang() {
      antre += 1;
      renderer.setAnimationLoop(null);
      document.removeEventListener('visibilitychange', jalan);
      pengamat.disconnect();
      pesawat?.buang();
      langit.buang();
      renderer.dispose();
      renderer.forceContextLoss();
      kanvas.remove();
    },
  };
}
