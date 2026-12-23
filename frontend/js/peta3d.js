import * as T from '../vendor/three.js';
import { liveri } from './liveri.js';

// Letak bandara: bujur, lintang.
const LETAK = {
  Balikpapan: [116.89, -1.27], Denpasar: [115.17, -8.75], Jakarta: [106.66, -6.13], Jayapura: [140.52, -2.58], Lombok: [116.28, -8.76],
  Makassar: [119.55, -5.06], Manado: [124.93, 1.55], Medan: [98.88, 3.64], Padang: [100.28, -0.79], Palembang: [104.7, -2.9],
  Pontianak: [109.4, -0.15], Semarang: [110.37, -6.97], Surabaya: [112.79, -7.38], Yogyakarta: [110.06, -7.9],
};
// Letak label yang berdekatan supaya tidak bertumpuk.
const GESER = { Yogyakarta: '-50%, 50%', Denpasar: '-70%, 50%', Lombok: '14%, 20%', Jakarta: '-112%, -20%', Semarang: '-85%, -115%', Surabaya: '-5%, -130%' };
const WARNA_PIN = { '': new T.Color('#ffffff'), asal: new T.Color('#e8480c'), tiba: new T.Color('#0b7a70') };
const PADAT = ['Semarang', 'Surabaya', 'Yogyakarta', 'Lombok']; // disembunyikan di layar kecil
const ke = ([bujur, lintang], y = 0) => new T.Vector3(bujur - 117.8, y, -(lintang + 2.6) * 1.05);

/** Jet penumpang kecil dengan hidung ke arah +z: bagian putih dan bagian berwarna maskapai. */
function jetKecil() {
  const pelat = (titik, tebal) => {
    const s = new T.Shape();
    titik.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
    return new T.ExtrudeGeometry(s, { depth: tebal, bevelEnabled: false });
  };
  const datar = (titik, y) => [1, -1].map((s) => pelat((s === 1 ? titik : [...titik].reverse()).map(([a, b]) => [a * s, b]), 0.022).rotateX(Math.PI / 2).translate(0, y, 0));
  const gabung = (g) => T.mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.computeVertexNormals(); return y; }));
  const profil = [[0, -1.02], [0.03, -0.98], [0.075, -0.72], [0.1, -0.42], [0.105, 0.5], [0.098, 0.68], [0.075, 0.83], [0.04, 0.92], [0, 0.95]];
  const badan = new T.LatheGeometry(profil.map(([x, y]) => new T.Vector2(x, y)), 18).rotateX(Math.PI / 2);
  const mesin = [1, -1].map((s) => new T.CylinderGeometry(0.062, 0.045, 0.24, 14).rotateX(Math.PI / 2).translate(s * 0.33, -0.1, 0.13));
  return {
    putih: gabung([badan,
      ...datar([[0.06, 0.3], [0.36, 0.06], [0.95, -0.27], [0.95, -0.36], [0.38, -0.17], [0.06, -0.2]], -0.03),
      ...datar([[0.03, -0.72], [0.37, -0.93], [0.37, -1.01], [0.03, -0.94]], 0.03)]),
    warna: gabung([...mesin, pelat([[-0.98, 0.05], [-1.06, 0.42], [-0.93, 0.42], [-0.62, 0.08]], 0.028).rotateY(-Math.PI / 2).translate(0.014, 0, 0)]),
  };
}

/** Peta Indonesia 3D dengan jalur penerbangan. Tebal jalur mengikuti jumlah tiket. */
export async function buatPeta(wadah, rute, { saatTunjuk }) {
  const data = await (await fetch('js/peta.json')).json();
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2));
  const kanvas = renderer.domElement;
  kanvas.setAttribute('aria-hidden', 'true');
  wadah.prepend(kanvas);
  const label = document.createElement('div');
  label.className = 'label-kota';
  label.setAttribute('aria-hidden', 'true');
  wadah.append(label);

  const adegan = new T.Scene();
  const kamera = new T.PerspectiveCamera(30, 1, 1, 300);
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  adegan.add(new T.HemisphereLight('#ffffff', '#b9dbe4', 2.1));
  const sinar = new T.DirectionalLight('#fff3dc', 2.6);
  sinar.position.set(-22, 26, -12);
  sinar.castShadow = true;
  sinar.shadow.mapSize.set(2048, 2048);
  Object.assign(sinar.shadow.camera, { left: -30, right: 30, top: 20, bottom: -20, near: 1, far: 80 });
  sinar.shadow.normalBias = 0.03;
  adegan.add(sinar);

  // Daratan dibentuk dari garis pantai asli, lalu diangkat sedikit dari laut.
  for (const [kunci, warna, tebing, tebal] of [['tetangga', '#dbe5e6', '#c3d2d5', 0.12], ['indonesia', '#5bb59b', '#2c7d6c', 0.42]]) {
    const bentuk = data[kunci].filter((r) => r.every((v, i) => i % 2 === 0 || v > -12.9)).map((r) => {
      const s = new T.Shape();
      for (let i = 0; i < r.length; i += 2) {
        const p = ke([r[i], r[i + 1]]);
        s[i ? 'lineTo' : 'moveTo'](p.x, -p.z);
      }
      return s;
    });
    // Laut dangkal di sekeliling pantai.
    if (kunci === 'indonesia') {
      for (const [lebarPantai, buram, y] of [[0.75, 0.28, 0.012], [0.36, 0.5, 0.02]]) {
        const dangkal = new T.Mesh(
          new T.ExtrudeGeometry(bentuk, { depth: 0.001, bevelEnabled: true, bevelThickness: 0.001, bevelSize: lebarPantai, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y, 0),
          new T.MeshBasicMaterial({ color: '#ecfbfa', transparent: true, opacity: buram, depthWrite: false }),
        );
        dangkal.renderOrder = -1;
        adegan.add(dangkal);
      }
    }
    const daratan = new T.Mesh(
      new T.ExtrudeGeometry(bentuk, { depth: tebal, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2 }).rotateX(-Math.PI / 2),
      [new T.MeshStandardMaterial({ color: warna, roughness: 0.85 }), new T.MeshStandardMaterial({ color: tebing, roughness: 0.9 })],
    );
    daratan.castShadow = daratan.receiveShadow = true;
    adegan.add(daratan);
  }
  const laut = new T.Mesh(new T.PlaneGeometry(160, 90).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.2, color: '#0d4a5e' }));
  laut.receiveShadow = true;
  adegan.add(laut);

  const maks = Math.max(...rute.map((r) => r.tiket), 1);
  const jet = jetKecil();
  const kota = new Set();
  const jalur = rute.filter((r) => LETAK[r.asal] && LETAK[r.tujuan]).map((r, i) => {
    kota.add(r.asal).add(r.tujuan);
    const [a, b] = [ke(LETAK[r.asal], 0.4), ke(LETAK[r.tujuan], 0.4)];
    const jarak = a.distanceTo(b);
    const samping = new T.Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(jarak * 0.06);
    const titik = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => a.clone().lerp(b, t).addScaledVector(samping, Math.sin(t * Math.PI)).setY(0.4 + Math.sin(t * Math.PI) * (0.8 + jarak * 0.24)));
    const kurva = new T.CatmullRomCurve3(titik);
    const garis = new T.Mesh(new T.TubeGeometry(kurva, 72, 0.03 + (r.tiket / maks) * 0.085, 8), new T.MeshStandardMaterial({ color: '#e8480c', roughness: 0.5, emissive: '#d93d04', emissiveIntensity: 0.35, transparent: true }));
    const pesawat = new T.Group();
    const cat = [['putih', '#ffffff'], ['warna', liveri(r.id_maskapai)[0]]].map(([bagian, color]) => {
      const m = new T.Mesh(jet[bagian], new T.MeshStandardMaterial({ color, roughness: 0.35, transparent: true, side: T.DoubleSide }));
      m.castShadow = true;
      pesawat.add(m);
      return m.material;
    });
    garis.castShadow = true;
    adegan.add(garis, pesawat);
    return { rute: r, kurva, garis, pesawat, cat, jarak, awal: i * 0.37, panjang: garis.geometry.index.count };
  });
  const pin = [...kota].map((nama) => {
    const p = ke(LETAK[nama], 0.4);
    const o = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.2, 28), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }));
    o.position.copy(p);
    adegan.add(o);
    const el = document.createElement('span');
    el.textContent = nama;
    if (PADAT.includes(nama)) el.className = 'padat';
    label.append(el);
    return { p: p.clone().setY(0.9), el, nama, o };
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
      for (const m of j.cat) m.opacity = j.garis.material.opacity;
      const berbayang = j.garis.material.opacity > 0.5;
      j.garis.castShadow = berbayang;
      for (const m of j.pesawat.children) m.castShadow = berbayang;
      const p = tenang ? 0.5 : (t * 1.9 / j.jarak + j.awal) % 1;
      j.pesawat.visible = tampil === 1;
      j.pesawat.scale.setScalar(Math.min(1, Math.sin(p * Math.PI) * 5) * (lebar > 860 ? 0.95 : 1.4) + 0.001);
      j.kurva.getPointAt(p, j.pesawat.position);
      j.pesawat.position.y += 0.16;
      j.pesawat.lookAt(j.kurva.getTangentAt(p, v).add(j.pesawat.position)); // hidung mengikuti jalur, naik lalu turun
    }
    for (const k of pin) {
      v.copy(k.p).project(kamera);
      const x = ((v.x + 1) / 2) * lebar;
      k.el.style.transform = `translate(${x}px, ${((1 - v.y) / 2) * tinggi}px) translate(${GESER[k.nama] ?? '-50%, -140%'})`;
      // Kota asal oranye dan kota tujuan toska, sama dengan titik di daftar rute.
      const peran = sorotan?.rute.asal === k.nama ? 'asal' : sorotan?.rute.tujuan === k.nama ? 'tiba' : '';
      const halus = tenang ? 1 : 0.16;
      k.o.material.color.lerp(WARNA_PIN[peran], halus);
      k.o.scale.setScalar(T.MathUtils.lerp(k.o.scale.x, peran ? 2 : 1, halus));
      k.el.classList.toggle('asal', peran === 'asal');
      k.el.classList.toggle('tiba', peran === 'tiba');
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
      adegan.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) m.dispose(); if (o.isInstancedMesh) o.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
