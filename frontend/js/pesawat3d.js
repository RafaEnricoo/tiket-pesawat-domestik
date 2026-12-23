import * as T from '../vendor/three.js';

const R = 2; // jari-jari badan pesawat, kira-kira dalam meter
const LANTAI = -0.62;
const POTONG = Math.acos(0.05); // sudut batas atap dan dinding
const HIDUNG = 4.6;
const EKOR = 9;

export const WARNA_KELAS = { 'First Class': '#8a55c4', Bisnis: '#1f78d8', Premium: '#12a08a', Ekonomi: '#e8703f' };
const TERISI = '#9aa6b2';
const PILIH = '#ffca0a';
const JARAK = { 'First Class': 1.45, Bisnis: 1.22, Premium: 1, Ekonomi: 0.88 };
const Z_ENAM = { A: 1.6, B: 1.07, C: 0.54, D: -0.54, E: -1.07, F: -1.6 };
const Z_EMPAT = { A: 1.45, C: 0.68, D: -0.68, F: -1.45 };
const BAJU = ['#2f4a6d', '#7d3b45', '#4d6b52', '#c9b48a', '#51506e', '#d5d9de', '#93603f', '#39707a'];
const KULIT = ['#c98f66', '#b57a50', '#dba57d', '#9c6540'];

const LIVERI = { KL: ['#d9232e', '#ffb81c'], SM: ['#0b4ea2', '#39b5e6'], BT: ['#4b2a86', '#f59a23'], AR: ['#e4572e', '#ffd166'], TR: ['#00796b', '#9ad14b'] };
const CADANGAN = Object.values(LIVERI);
const liveri = (nomor) => LIVERI[nomor.slice(0, 2)] ?? CADANGAN[(nomor.charCodeAt(0) + nomor.charCodeAt(1)) % CADANGAN.length];

const jepit = T.MathUtils.clamp;

/** Letak setiap baris kursi di sepanjang kabin. */
export function tataKursi(kursi) {
  const baris = new Map();
  let x = 0.9;
  let lalu;
  for (const k of kursi) {
    const n = parseInt(k.nomor, 10);
    if (baris.has(n)) continue;
    if (lalu && lalu !== k.kelas) x += 0.55;
    x += JARAK[k.kelas] / 2;
    baris.set(n, { x, kelas: k.kelas });
    x += JARAK[k.kelas] / 2;
    lalu = k.kelas;
  }
  const panjang = x + 0.9;
  const total = HIDUNG + panjang + EKOR;
  const geser = HIDUNG - total / 2; // titik nol dunia ada di tengah pesawat
  for (const b of baris.values()) b.x += geser;
  const letak = kursi.map((k) => {
    const { x: bx } = baris.get(parseInt(k.nomor, 10));
    const lebar = k.kelas === 'First Class' || k.kelas === 'Bisnis';
    return { ...k, x: bx, z: (lebar ? Z_EMPAT : Z_ENAM)[k.nomor.at(-1)], lebar };
  });
  return { baris, letak, panjang, total, awal: geser, akhir: geser + panjang };
}

// ---------- Badan ----------
function profil(x, total) {
  if (x < HIDUNG - 0.6) {
    const t = jepit(x / (HIDUNG - 0.6), 0, 1);
    const r = R * (1 - (1 - t) ** 2.1) ** 0.62;
    return [Math.max(r, 0.001), -0.42 * (1 - t) ** 2];
  }
  const s = jepit((x - (total - EKOR + 0.4)) / (EKOR - 0.4), 0, 1);
  const r = R * (1 - 0.9 * s ** 1.55);
  return [s >= 1 ? 0.001 : r, (R - r) * 0.72];
}

function kulit(x0, x1, t0, t1, total, skala = 1, nx = 28, nt = 40) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    const [r, cy] = profil(x, total);
    for (let j = 0; j <= nt; j++) {
      const t = t0 + ((t1 - t0) * j) / nt;
      pos.push(x - total / 2, cy + r * skala * Math.cos(t), r * skala * Math.sin(t));
      uv.push(x / total, t / (Math.PI * 2));
    }
  }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nt; j++) {
      const a = i * (nt + 1) + j;
      const b = a + nt + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Cat badan pesawat: sisi kiri dan kanan digambar terpisah supaya tulisannya tidak terbalik. */
async function cat({ total, panjang, nama, warna, aksen }, jeda) {
  const W = 3072;
  const u = W / total;
  const H = Math.round(u * 2 * Math.PI * R);
  const kanvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
  const [c, m] = [kanvas(), kanvas()];
  const [g, e] = [c.getContext('2d'), m.getContext('2d')];
  g.fillStyle = '#f5f7f9';
  g.fillRect(0, 0, W, H);
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, H);
  const ekor = total - EKOR;

  const sisi = (gambar) => {
    for (const s of [1, -1]) {
      for (const k of [g, e]) { k.save(); k.translate(0, s === 1 ? H / 4 : (H * 3) / 4); k.scale(u, u * s); }
      gambar(s);
      g.restore();
      e.restore();
    }
  };
  sisi((s) => {
    // Perut abu-abu dan sapuan warna maskapai ke arah ekor.
    g.fillStyle = '#c9d2da';
    g.fillRect(0, 1.75, total, 1.5);
    const sapuan = (mulai, isi) => {
      g.fillStyle = isi;
      g.beginPath();
      g.moveTo(mulai, 3.2);
      g.bezierCurveTo(mulai + 7, 2.2, ekor - 3, 1.5, ekor + 2.2, -3.2);
      g.lineTo(total, -3.2);
      g.lineTo(total, 3.2);
      g.fill();
    };
    sapuan(ekor - 13, aksen);
    sapuan(ekor - 10.5, warna);

    // Jendela kabin.
    for (let x = HIDUNG + 0.7; x < HIDUNG + panjang - 0.5; x += 0.52) {
      g.fillStyle = '#cdd5dc';
      g.beginPath(); g.roundRect(x - 0.15, -0.62, 0.3, 0.42, 0.13); g.fill();
      g.fillStyle = '#182534';
      e.fillStyle = Math.random() < 0.82 ? '#ffd9a3' : '#3b2f20';
      for (const k of [g, e]) { k.beginPath(); k.roundRect(x - 0.11, -0.58, 0.22, 0.34, 0.1); k.fill(); }
    }
    // Pintu depan dan belakang.
    g.strokeStyle = '#8d9aa6';
    g.lineWidth = 0.035;
    for (const x of [HIDUNG - 0.75, ekor + 0.35]) { g.beginPath(); g.roundRect(x, -0.95, 0.85, 1.75, 0.16); g.stroke(); }

    g.save();
    g.translate(HIDUNG + 1.4, -1.02);
    g.fillStyle = warna;
    g.font = '700 1.02px B612, Verdana, sans-serif';
    g.textBaseline = 'alphabetic';
    if (s === -1) { g.scale(-1, 1); g.textAlign = 'right'; }
    g.fillText(nama, 0, 0);
    g.restore();
  });
  await jeda();
  // Kaca kokpit melingkari hidung.
  const kaca = (x0, x1, a0, a1) => {
    const y = (a) => (((a / 360) % 1) + 1) % 1 * H;
    g.fillStyle = '#101b28';
    g.beginPath(); g.roundRect(x0 * u, y(a0), (x1 - x0) * u, ((a1 - a0) / 360) * H, 14); g.fill();
  };
  for (const [a0, a1, x0, x1] of [[3, 25, 0.95, 1.55], [28, 50, 1.02, 1.72], [53, 70, 1.2, 2]]) { kaca(x0, x1, a0, a1); kaca(x0, x1, -a1, -a0); }

  return [c, m].map((k) => {
    const t = new T.CanvasTexture(k);
    t.flipY = false;
    t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

/** Sambungkan beberapa penampang airfoil menjadi sayap. Penampang: [x, y, z, panjang, tebal, tegak]. */
function sayap(penampang) {
  const n = 12;
  const pos = [];
  const idx = [];
  for (const [x, y, z, p, tebal, tegak = 0] of penampang) {
    for (let i = 0; i < n * 2; i++) {
      const atas = i < n;
      const t = atas ? i / n : 1 - (i - n) / n;
      const h = tebal * p * 2.6 * (Math.sqrt(t) - t) * (atas ? 1 : -0.55);
      pos.push(x + t * p, y + h * (1 - tegak), z + h * tegak);
    }
  }
  const m = n * 2;
  for (let s = 0; s < penampang.length - 1; s++) {
    for (let i = 0; i < m; i++) {
      const [a, b] = [s * m + i, s * m + ((i + 1) % m)];
      idx.push(a, b, a + m, b, b + m, a + m);
    }
  }
  const u = (penampang.length - 1) * m;
  for (let i = 1; i < m - 1; i++) idx.push(u, u + i, u + i + 1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function berwarna(g, warna) {
  const c = new T.Color(warna);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}

function mesin(warna) {
  const grup = new T.Group();
  const titik = [[0.86, 0], [1.02, 0.05], [1.08, 0.3], [1.1, 1.2], [1, 2.3], [0.78, 3.1], [0.7, 3.1], [0.82, 1.2], [0.86, 0]].map(([r, y]) => new T.Vector2(r, y));
  const selubung = new T.Mesh(new T.LatheGeometry(titik, 36).rotateZ(-Math.PI / 2), new T.MeshPhysicalMaterial({ color: warna, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, side: T.DoubleSide }));
  const bibir = new T.Mesh(new T.LatheGeometry([[0.85, 0.06], [0.93, -0.05], [1.04, 0.08]].map(([r, y]) => new T.Vector2(r, y)), 36).rotateZ(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#dfe5ea', metalness: 0.95, roughness: 0.18, side: T.DoubleSide }));
  const inti = new T.Mesh(new T.ConeGeometry(0.55, 1.5, 24).rotateZ(-Math.PI / 2).translate(3.3, 0, 0), new T.MeshStandardMaterial({ color: '#5b6672', metalness: 0.8, roughness: 0.4 }));
  const bilah = [];
  for (let i = 0; i < 20; i++) bilah.push(new T.BoxGeometry(0.03, 0.66, 0.17).rotateY(0.6).translate(0, 0.5, 0).rotateX((i / 20) * Math.PI * 2));
  bilah.push(new T.ConeGeometry(0.24, 0.5, 20).rotateZ(Math.PI / 2).translate(-0.15, 0, 0));
  const kipas = new T.Mesh(T.mergeGeometries(bilah), new T.MeshStandardMaterial({ color: '#7d8894', metalness: 0.85, roughness: 0.32 }));
  kipas.position.x = 0.42;
  const gelap = new T.Mesh(new T.CircleGeometry(0.84, 28).rotateY(-Math.PI / 2).translate(0.62, 0, 0), new T.MeshBasicMaterial({ color: '#0b1118' }));
  grup.add(selubung, bibir, inti, kipas, gelap);
  return { grup, kipas };
}

// ---------- Kabin ----------
const kotak = (p, t, l, r, x, y, z = 0) => new T.RoundedBoxGeometry(p, t, l, 2, r).translate(x, y, z);

function geometriKursi() {
  const sandaran = new T.RoundedBoxGeometry(0.13, 0.7, 0.46, 2, 0.05).rotateZ(-0.16).translate(0.25, 0.72, 0);
  return T.mergeGeometries([
    berwarna(kotak(0.48, 0.15, 0.46, 0.05, 0, 0.36), '#ffffff'),
    berwarna(sandaran, '#ffffff'),
    berwarna(kotak(0.12, 0.2, 0.32, 0.05, 0.3, 1.03), '#f1f1f1'),
    berwarna(kotak(0.4, 0.07, 0.05, 0.02, 0.04, 0.53, 0.245), '#c4c4c4'),
    berwarna(kotak(0.4, 0.07, 0.05, 0.02, 0.04, 0.53, -0.245), '#c4c4c4'),
    berwarna(kotak(0.28, 0.3, 0.3, 0.03, 0.05, 0.15), '#3a3a3a'),
  ]);
}

function geometriOrang() {
  const badan = T.mergeGeometries([
    new T.CapsuleGeometry(0.15, 0.26, 4, 10).scale(0.85, 1, 1.12).rotateZ(-0.14).translate(0.1, 0.66, 0),
    new T.CapsuleGeometry(0.07, 0.3, 3, 8).rotateZ(Math.PI / 2).translate(-0.12, 0.48, 0.085),
    new T.CapsuleGeometry(0.07, 0.3, 3, 8).rotateZ(Math.PI / 2).translate(-0.12, 0.48, -0.085),
  ]);
  const kepala = new T.SphereGeometry(0.115, 14, 10).scale(1, 1.12, 0.95).translate(0.13, 1.06, 0);
  const rambut = new T.SphereGeometry(0.126, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateZ(-0.55).translate(0.14, 1.075, 0);
  return { badan, kepala, rambut };
}

function karpet(tata) {
  const W = 3072;
  const u = W / tata.panjang;
  const H = Math.round(u * 3.7);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d');
  g.scale(u, u);
  g.fillStyle = '#2b3848';
  g.fillRect(0, 0, tata.panjang, 3.7);
  g.fillStyle = '#3d4d60';
  g.fillRect(0, 1.58, tata.panjang, 0.54);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 0.3px B612, Verdana, sans-serif';
  for (const [n, b] of tata.baris) {
    const x = b.x - tata.awal;
    g.fillStyle = WARNA_KELAS[b.kelas];
    g.fillRect(x - JARAK[b.kelas] / 2, 1.56, JARAK[b.kelas], 0.035);
    g.fillRect(x - JARAK[b.kelas] / 2, 2.105, JARAK[b.kelas], 0.035);
    g.fillStyle = '#ffffff';
    g.fillText(n, x, 1.86);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Bangun pesawat lengkap dengan kabinnya. `jeda` dipanggil di antara langkah supaya gambar tidak tersendat. */
export async function buatPesawat({ kursi, nomor, maskapai }, jeda) {
  const tata = tataKursi(kursi);
  const { total, panjang, awal } = tata;
  const [warna, aksen] = liveri(nomor);
  const grup = new T.Group();
  const [peta, petaMalam] = await cat({ total, panjang, nama: maskapai, warna, aksen }, jeda);
  await jeda();
  const catBadan = (lain) => new T.MeshPhysicalMaterial({
    map: peta, emissiveMap: petaMalam, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.1, ...lain,
  });
  const badan = catBadan();
  const catAtap = catBadan({ transparent: true });
  const logam = new T.MeshPhysicalMaterial({ color: '#d5dce3', roughness: 0.36, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2, side: T.DoubleSide });
  const warnai = new T.MeshPhysicalMaterial({ color: warna, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.1, side: T.DoubleSide });
  const dalam = new T.MeshStandardMaterial({ color: '#e9edf1', roughness: 0.75, side: T.DoubleSide });
  const tambah = (g, m, bayang = true) => {
    const o = new T.Mesh(g, m);
    o.castShadow = bayang;
    o.receiveShadow = true;
    grup.add(o);
    return o;
  };

  const [xa, xb] = [HIDUNG, HIDUNG + panjang];
  const TAU = Math.PI * 2;
  tambah(kulit(0, xa, 0, TAU, total, 1, 30, 56), badan);
  tambah(kulit(xb, total, 0, TAU, total, 1, 26, 56), badan);
  tambah(kulit(xa, xb, POTONG, TAU - POTONG, total, 1, 2, 40), badan);
  const atap = tambah(kulit(xa, xb, -POTONG, POTONG, total, 1, 2, 40), catAtap);
  const langitKabin = new T.Mesh(kulit(xa, xb, -POTONG, POTONG, total, 0.965, 2, 24), new T.MeshStandardMaterial({ color: '#e9edf1', side: T.BackSide, transparent: true }));
  atap.add(langitKabin);
  tambah(kulit(xa, xb, POTONG, TAU - POTONG, total, 0.965, 2, 32), dalam, false);
  for (const s of [1, -1]) {
    const y = R * Math.cos(POTONG);
    tambah(new T.BoxGeometry(panjang, 0.03, R * 0.035).translate(awal + panjang / 2, y, s * R * 0.9815), logam, false);
  }
  for (const x of [awal + 0.02, tata.akhir - 0.02]) tambah(new T.CircleGeometry(R * 0.965, 48).rotateY(Math.PI / 2).translate(x, 0, 0), dalam, false);
  await jeda();
  const lantai = tambah(new T.PlaneGeometry(panjang, 3.7).rotateX(-Math.PI / 2).translate(awal + panjang / 2, LANTAI, 0), new T.MeshStandardMaterial({ map: karpet(tata), roughness: 0.9 }), false);

  await jeda();

  // Sayap, ekor, dan mesin.
  const sx = -2.6;
  const kipas = [];
  for (const s of [1, -1]) {
    tambah(sayap([[sx - 1, -1.2, s * 1.2, 7.4, 0.11], [sx + 1.6, -0.95, s * 5.6, 4.7, 0.095], [sx + 6.5, -0.1, s * 15.6, 1.75, 0.08], [sx + 7.1, 0.35, s * 16.3, 1.4, 0.07, 0.7], [sx + 8.2, 1.9, s * 16.75, 0.75, 0.06, 1]]), logam);
    tambah(sayap([[total / 2 - 5, 1.25, s * 0.4, 3.4, 0.09], [total / 2 - 1.7, 1.75, s * 6.3, 1.25, 0.08]]), logam);
    const m = mesin(warna);
    m.grup.position.set(sx - 1.5, -2.35, s * 5.7);
    m.grup.traverse((o) => { o.castShadow = true; });
    grup.add(m.grup);
    kipas.push(m.kipas);
    tambah(new T.BoxGeometry(2.6, 0.75, 0.16).translate(sx + 1, -1.4, s * 5.7), logam);
  }
  const tx = total / 2;
  tambah(sayap([[tx - 7.6, 1.5, 0, 5.9, 0.075, 1], [tx - 5.9, 2.6, 0, 4.6, 0.075, 1], [tx - 2.3, 7.4, 0, 2.3, 0.07, 1]]), warnai);
  for (const s of [1, -1]) {
    const lambang = tambah(new T.RingGeometry(0.5, 0.82, 40).rotateY(s === 1 ? 0 : Math.PI).translate(tx - 2.75, 4.75, s * 0.25), new T.MeshBasicMaterial({ color: aksen }), false);
    lambang.receiveShadow = false;
  }

  // Lampu di ujung sayap dan ekor.
  const lampu = [];
  const sinar = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    const g = c.getContext('2d');
    const w = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    w.addColorStop(0, '#fff'); w.addColorStop(0.2, 'rgba(255,255,255,.7)'); w.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = w; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  for (const [x, y, z, c, kedip] of [[sx + 7.2, 0.4, 16.5, '#ff3b30', 0], [sx + 7.2, 0.4, -16.5, '#34e27a', 0], [tx + 0.1, 1.4, 0, '#ffffff', 1], [-1, 2.15, 0, '#ff5a4d', 1]]) {
    const l = new T.Sprite(new T.SpriteMaterial({ map: sinar, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    l.position.set(x, y, z);
    l.userData.kedip = kedip;
    lampu.push(l);
    (kedip && x === -1 ? atap : grup).add(l);
  }

  await jeda();

  // Kursi dan penumpangnya.
  const n = tata.letak.length;
  const mKursi = new T.InstancedMesh(geometriKursi(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), n);
  const sentuh = new T.InstancedMesh(new T.BoxGeometry(0.8, 1.15, 0.52).translate(0.05, 0.58, 0), new T.MeshBasicMaterial(), n);
  sentuh.visible = false;
  const o = new T.Object3D();
  const c = new T.Color();
  const indeks = new Map();
  const taruh = (i, naik = 0) => {
    const k = tata.letak[i];
    o.position.set(k.x, LANTAI + naik, k.z);
    o.scale.set(k.lebar ? 1.18 : 1, 1, k.lebar ? 1.5 : 1.08);
    o.updateMatrix();
    mKursi.setMatrixAt(i, o.matrix);
    sentuh.setMatrixAt(i, o.matrix);
  };
  const warnaKursi = (i, mode) => {
    const k = tata.letak[i];
    c.set(mode === 'pilih' ? PILIH : k.terisi ? TERISI : WARNA_KELAS[k.kelas]);
    if (mode === 'tunjuk') c.lerp(new T.Color('#ffffff'), 0.4);
    mKursi.setColorAt(i, c);
    mKursi.instanceColor.needsUpdate = true;
  };
  tata.letak.forEach((k, i) => { indeks.set(k.nomor, i); taruh(i); warnaKursi(i); });
  mKursi.castShadow = mKursi.receiveShadow = true;

  await jeda();
  const isi = tata.letak.filter((k) => k.terisi);
  const bagian = geometriOrang();
  const orang = [['badan', BAJU, 0.85], ['kepala', KULIT, 0.6], ['rambut', ['#1d1512', '#2b1d16', '#3a2a20', '#0f0f12'], 0.8]].map(([nama, pilihan, roughness]) => {
    const m = new T.InstancedMesh(bagian[nama], new T.MeshStandardMaterial({ roughness }), Math.max(1, isi.length));
    m.count = isi.length;
    isi.forEach((k, i) => {
      const acak = (parseInt(k.nomor, 10) * 7 + k.nomor.charCodeAt(k.nomor.length - 1) * 13) * (nama.length + 1);
      o.position.set(k.x, LANTAI, k.z);
      o.scale.setScalar(0.95 + (acak % 9) / 80);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(pilihan[acak % pilihan.length]));
    });
    m.castShadow = m.receiveShadow = true;
    return m;
  });
  const kabin = new T.Group();
  kabin.add(mKursi, ...orang);
  grup.add(kabin, sentuh);

  // Sorot cahaya pada kursi terpilih.
  const gradasi = Object.assign(document.createElement('canvas'), { width: 4, height: 64 });
  const gg = gradasi.getContext('2d');
  const w = gg.createLinearGradient(0, 0, 0, 64);
  w.addColorStop(0, '#000'); w.addColorStop(1, '#fff');
  gg.fillStyle = w; gg.fillRect(0, 0, 4, 64);
  const sorot = new T.Mesh(new T.CylinderGeometry(0.5, 0.36, 3, 32, 1, true).translate(0, 1.5, 0), new T.MeshBasicMaterial({ color: PILIH, alphaMap: new T.CanvasTexture(gradasi), transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  sorot.visible = false;
  grup.add(sorot);

  let terpilih = -1;
  let tertunjuk = -1;
  return {
    grup, tata, sentuh, indeks, lantai,
    tunjuk(i) {
      if (i === tertunjuk) return;
      if (tertunjuk >= 0 && tertunjuk !== terpilih) warnaKursi(tertunjuk);
      tertunjuk = i;
      if (i >= 0 && i !== terpilih) warnaKursi(i, 'tunjuk');
    },
    pilih(nomorKursi) {
      if (terpilih >= 0) { taruh(terpilih); warnaKursi(terpilih); }
      terpilih = indeks.get(nomorKursi) ?? -1;
      sorot.visible = terpilih >= 0;
      if (terpilih >= 0) {
        const k = tata.letak[terpilih];
        taruh(terpilih, 0.12);
        warnaKursi(terpilih, 'pilih');
        sorot.position.set(k.x, LANTAI + 0.3, k.z);
        sorot.scale.set(k.lebar ? 1.3 : 1, 1, k.lebar ? 1.3 : 1);
      }
      mKursi.instanceMatrix.needsUpdate = true;
    },
    /** buka: 0 atap terpasang, 1 atap terangkat. malam: 0 sampai 1. */
    perbarui(dt, t, buka, malam) {
      for (const k of kipas) k.rotation.x -= dt * 22;
      atap.position.y = buka * buka * 5;
      atap.visible = buka < 0.98;
      atap.castShadow = buka < 0.3;
      catAtap.opacity = langitKabin.material.opacity = 1 - jepit((buka - 0.35) / 0.6, 0, 1);
      kabin.visible = buka > 0.01;
      badan.emissiveIntensity = catAtap.emissiveIntensity = malam * 1.5;
      for (const l of lampu) {
        const nyala = l.userData.kedip ? Math.max(0, Math.sin(t * 5.2) - 0.75) * 4 : 1;
        l.scale.setScalar((0.5 + malam * 1.5) * nyala + 0.001);
      }
      sorot.material.opacity = 0.42 + Math.sin(t * 3) * 0.1;
    },
    buang() {
      grup.traverse((x) => {
        x.geometry?.dispose();
        for (const m of [x.material ?? []].flat()) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        }
        if (x.isInstancedMesh) x.dispose();
      });
    },
  };
}
