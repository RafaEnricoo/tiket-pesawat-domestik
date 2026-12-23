import * as T from '../vendor/three.js';

// Letak bandara: bujur, lintang.
const LETAK = {
  Balikpapan: [116.89, -1.27], Denpasar: [115.17, -8.75], Jakarta: [106.66, -6.13], Jayapura: [140.52, -2.58], Lombok: [116.28, -8.76],
  Makassar: [119.55, -5.06], Manado: [124.93, 1.55], Medan: [98.88, 3.64], Padang: [100.28, -0.79], Palembang: [104.7, -2.9],
  Pontianak: [109.4, -0.15], Semarang: [110.37, -6.97], Surabaya: [112.79, -7.38], Yogyakarta: [110.06, -7.9],
};
// Letak label yang berdekatan supaya tidak bertumpuk.
const GESER = { Yogyakarta: '-50%, 50%', Denpasar: '-70%, 50%', Lombok: '14%, 20%', Jakarta: '-112%, -20%' };
const ke = ([bujur, lintang], y = 0) => new T.Vector3(bujur - 117.8, y, -(lintang + 2.6) * 1.05);

/** Peta Indonesia 3D dengan jalur penerbangan. Tebal jalur mengikuti jumlah tiket. */
export async function buatPeta(wadah, rute, { saatTunjuk }) {
  const data = await (await fetch('js/peta.json')).json();
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const kanvas = renderer.domElement;
  kanvas.setAttribute('aria-hidden', 'true');
  wadah.prepend(kanvas);
  const label = document.createElement('div');
  label.className = 'label-kota';
  label.setAttribute('aria-hidden', 'true');
  wadah.append(label);

  const adegan = new T.Scene();
  const kamera = new T.PerspectiveCamera(30, 1, 1, 300);
  adegan.add(new T.HemisphereLight('#dcebff', '#1a2b44', 2.2));
  const sinar = new T.DirectionalLight('#fff4d8', 2.4);
  sinar.position.set(-20, 30, 10);
  adegan.add(sinar);

  const m = new T.Matrix4();
  for (const [kunci, warna, tebal] of [['tetangga', '#26384f', 0.1], ['indonesia', '#5f86ad', 0.34]]) {
    const titik = new T.InstancedMesh(new T.CylinderGeometry(0.135, 0.135, tebal, 6).translate(0, tebal / 2, 0), new T.MeshStandardMaterial({ color: warna, roughness: 0.7 }), data[kunci].length);
    data[kunci].forEach((n, i) => {
      const p = ke([data.barat + (n % data.lebar) * data.langkah, data.selatan + Math.floor(n / data.lebar) * data.langkah]);
      titik.setMatrixAt(i, m.makeTranslation(p.x, 0, p.z));
    });
    adegan.add(titik);
  }

  const maks = Math.max(...rute.map((r) => r.tiket), 1);
  const badan = new T.ConeGeometry(0.16, 0.85, 10).rotateX(Math.PI / 2);
  const sayapKecil = new T.BoxGeometry(1, 0.05, 0.24).translate(0, 0, -0.05);
  const ekorKecil = new T.BoxGeometry(0.4, 0.05, 0.14).translate(0, 0, -0.36);
  const ikon = T.mergeGeometries([badan, sayapKecil, ekorKecil].map((g) => g.toNonIndexed()));
  const kota = new Set();
  const jalur = rute.filter((r) => LETAK[r.asal] && LETAK[r.tujuan]).map((r, i) => {
    kota.add(r.asal).add(r.tujuan);
    const [a, b] = [ke(LETAK[r.asal], 0.4), ke(LETAK[r.tujuan], 0.4)];
    const jarak = a.distanceTo(b);
    const samping = new T.Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(jarak * 0.06);
    const titik = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => a.clone().lerp(b, t).addScaledVector(samping, Math.sin(t * Math.PI)).setY(0.4 + Math.sin(t * Math.PI) * (0.8 + jarak * 0.24)));
    const kurva = new T.CatmullRomCurve3(titik);
    const garis = new T.Mesh(new T.TubeGeometry(kurva, 60, 0.035 + (r.tiket / maks) * 0.1, 8), new T.MeshBasicMaterial({ color: '#ffca0a', transparent: true }));
    const pesawat = new T.Mesh(ikon, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, transparent: true }));
    adegan.add(garis, pesawat);
    return { rute: r, kurva, garis, pesawat, jarak, awal: i * 0.37, panjang: garis.geometry.index.count };
  });
  const pin = [...kota].map((nama) => {
    const p = ke(LETAK[nama], 0.4);
    const o = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.16, 24), new T.MeshBasicMaterial({ color: '#ffffff' }));
    o.position.copy(p);
    adegan.add(o);
    const el = document.createElement('span');
    el.textContent = nama;
    label.append(el);
    return { p: p.clone().setY(0.9), el, nama };
  });

  let sorotan = null;
  let lebar = 1;
  let tinggi = 1;
  let sisi = 0;
  const arah = { x: 0, y: 0, tx: 0, ty: 0 };
  const mulai = performance.now();
  const v = new T.Vector3();
  let kotorSampai = mulai + 500;

  function ukur() {
    lebar = wadah.clientWidth;
    tinggi = wadah.clientHeight;
    if (!lebar || !tinggi) return;
    renderer.setSize(lebar, tinggi, false);
    kamera.aspect = lebar / tinggi;
    // Sisakan tempat untuk daftar rute di kanan dan teks di bawah.
    sisi = lebar > 860 ? 325 : 0;
    kamera.setViewOffset(lebar, tinggi, sisi / 2, sisi ? 34 : 0, lebar, tinggi);
    kotorSampai = performance.now() + 500;
  }
  const pengamat = new ResizeObserver(ukur);
  pengamat.observe(wadah);

  function gambar(kini) {
    if (tenang && kini > kotorSampai) return;
    const t = Math.max(0, kini - mulai) / 1000;
    arah.x += (arah.tx - arah.x) * 0.05;
    arah.y += (arah.ty - arah.y) * 0.05;
    const tan = Math.tan(T.MathUtils.degToRad(15));
    const jarak = Math.max(25 / ((tan * (lebar - sisi)) / tinggi), 11.5 / tan);
    const [yaw, pitch] = [arah.x * 0.16, 0.92 - arah.y * 0.1];
    kamera.position.set(Math.sin(yaw) * Math.cos(pitch) * jarak, Math.sin(pitch) * jarak, Math.cos(yaw) * Math.cos(pitch) * jarak);
    kamera.lookAt(0, 0, 0.4);
    for (const j of jalur) {
      const tampil = tenang ? 1 : T.MathUtils.smoothstep(t, 0.3 + j.awal * 0.5, 1.5 + j.awal * 0.5);
      j.garis.geometry.setDrawRange(0, Math.floor((j.panjang * tampil) / 48) * 48);
      const redup = sorotan && sorotan !== j;
      j.garis.material.opacity += ((redup ? 0.12 : 0.95) - j.garis.material.opacity) * (tenang ? 1 : 0.15);
      j.pesawat.material.opacity = j.garis.material.opacity;
      const p = tenang ? 0.5 : (t * 2.6 / j.jarak + j.awal) % 1;
      j.pesawat.visible = tampil === 1;
      j.pesawat.scale.setScalar(Math.min(1, Math.sin(p * Math.PI) * 5) + 0.001);
      j.kurva.getPointAt(p, j.pesawat.position);
      j.pesawat.lookAt(j.kurva.getTangentAt(p, v).add(j.pesawat.position));
    }
    for (const k of pin) {
      v.copy(k.p).project(kamera);
      const x = ((v.x + 1) / 2) * lebar;
      k.el.style.transform = `translate(${x}px, ${((1 - v.y) / 2) * tinggi}px) translate(${GESER[k.nama] ?? '-50%, -140%'})`;
      k.el.classList.toggle('redup', Boolean(sorotan) && sorotan.rute.asal !== k.nama && sorotan.rute.tujuan !== k.nama);
    }
    renderer.render(adegan, kamera);
  }
  const jalan = () => renderer.setAnimationLoop(document.hidden ? null : gambar);
  document.addEventListener('visibilitychange', jalan);
  jalan();

  const penunjuk = new T.Raycaster();
  const layar = new T.Vector2();
  const sorot = (nama) => { sorotan = jalur.find((j) => j.rute.nama === nama) ?? null; kotorSampai = performance.now() + 500; };
  kanvas.onpointermove = (e) => {
    const r = kanvas.getBoundingClientRect();
    layar.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    [arah.tx, arah.ty] = [layar.x, layar.y];
    penunjuk.setFromCamera(layar, kamera);
    const kena = penunjuk.intersectObjects(jalur.map((j) => j.garis), false)[0];
    const nama = jalur.find((j) => j.garis === kena?.object)?.rute.nama ?? null;
    if (nama !== (sorotan?.rute.nama ?? null)) { sorot(nama); saatTunjuk(nama); }
  };
  kanvas.onpointerleave = () => { arah.tx = arah.ty = 0; sorot(null); saatTunjuk(null); };

  return {
    sorot,
    buang() {
      renderer.setAnimationLoop(null);
      document.removeEventListener('visibilitychange', jalan);
      pengamat.disconnect();
      adegan.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
