import * as T from '../vendor/three.js';
import { liveri } from './liveri.js';

const R = 2; // jari-jari badan pesawat, kira-kira dalam meter
const LANTAI = -0.62;
const POTONG = Math.acos(0.05); // sudut batas atap dan dinding
const HIDUNG = 4.6;
const EKOR = 9;
// Penampang sayap dari pangkal ke ujung: x, y, z, panjang, tebal, tegak.
const BENTANG = [[-1.4, -1.25, 1, 7.9, 0.114], [0.6, -1.08, 3.4, 5.9, 0.105], [1.7, -0.9, 5.8, 4.65, 0.095], [3.6, -0.55, 9.6, 3.4, 0.088], [5.6, -0.12, 13.4, 2.3, 0.082], [6.85, 0.16, 15.6, 1.7, 0.078], [7.35, 0.48, 16.25, 1.42, 0.07, 0.6], [7.95, 1.1, 16.6, 1.08, 0.065, 0.9], [8.75, 2.2, 16.85, 0.6, 0.06, 1]];

const WARNA_KELAS = { 'First Class': '#8b4794', Bisnis: '#1f66c4', Premium: '#0d8f83', Ekonomi: '#d79a12' };
const TERISI = '#7d8a90';
const PILIH = '#ff4d0d';
const JARAK = { 'First Class': 1.45, Bisnis: 1.22, Premium: 1, Ekonomi: 0.88 };
const Z_ENAM = { A: 1.6, B: 1.07, C: 0.54, D: -0.54, E: -1.07, F: -1.6 };
const Z_EMPAT = { A: 1.45, C: 0.68, D: -0.68, F: -1.45 };
const BAJU = ['#3c5876', '#8c4048', '#5d7a5f', '#d8c7a3', '#5f5c80', '#e4e6e8', '#a5714d', '#45808a', '#2c3440', '#c98a92'];
const CELANA = ['#2a3038', '#3f4b5c', '#55483c', '#23262b', '#6d6457'];
const KULIT = ['#c98f66', '#b57a50', '#dba57d', '#a06a45'];
const RAMBUT = ['#17110f', '#241812', '#30221a', '#0e0e11'];
const KERUDUNG = ['#e8dccb', '#9fb4b0', '#c99aa0', '#3f4a5a', '#d9b98a', '#7c8f77'];
const HURUF = '"Archivo", "Arial Black", sans-serif';

const jepit = T.MathUtils.clamp;

/** Letak setiap baris kursi di sepanjang kabin. */
export function tataKursi(kursi) {
  const baris = new Map();
  let x = 1.9; // ruang dapur di depan baris pertama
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
  const panjang = x + 1.5;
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

const teksturKanvas = (k, warna = true) => {
  const t = new T.CanvasTexture(k);
  t.flipY = false;
  if (warna) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};
const kanvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

/** Cat badan pesawat: sisi kiri dan kanan digambar terpisah supaya tulisannya tidak terbalik. */
async function cat({ total, panjang, nama, nomor, warna, aksen }, jeda) {
  const W = 4096;
  const u = W / total;
  const H = Math.round(u * 2 * Math.PI * R);
  const c = kanvas(W, H);
  const m = kanvas(W / 2, Math.round(H / 2)); // jendela yang menyala saat malam
  // Digambar di prosesor supaya tidak menyendat kartu grafis yang sedang menggambar awan.
  const [g, e] = [c, m].map((k) => k.getContext('2d', { willReadFrequently: true }));
  const dasar = g.createLinearGradient(0, 0, 0, H);
  for (const [t, w] of [[0, '#f7f9fa'], [0.3, '#f3f6f7'], [0.42, '#dfe5e8'], [0.5, '#cfd7db'], [0.58, '#dfe5e8'], [0.7, '#f3f6f7'], [1, '#f7f9fa']]) dasar.addColorStop(t, w);
  g.fillStyle = dasar;
  g.fillRect(0, 0, W, H);
  e.fillStyle = '#000';
  e.fillRect(0, 0, m.width, m.height);
  const ekor = total - EKOR;

  const sisi = (gambar) => {
    for (const s of [1, -1]) {
      g.save(); g.translate(0, s === 1 ? H / 4 : (H * 3) / 4); g.scale(u, u * s);
      e.save(); e.scale(0.5, 0.5); e.translate(0, s === 1 ? H / 4 : (H * 3) / 4); e.scale(u, u * s);
      gambar(s);
      g.restore();
      e.restore();
    }
  };
  sisi(() => {
    // Sapuan warna maskapai ke arah ekor.
    const sapuan = (mulai, isi) => {
      g.fillStyle = isi;
      g.beginPath();
      g.moveTo(mulai, 3.2);
      g.bezierCurveTo(mulai + 8, 2.3, ekor - 2.2, 1.3, ekor + 2.4, -3.2);
      g.lineTo(total, -3.2);
      g.lineTo(total, 3.2);
      g.fill();
    };
    sapuan(ekor - 14.5, aksen);
    sapuan(ekor - 13.4, '#ffffff');
    const w = g.createLinearGradient(ekor - 10, 0, total, 0);
    w.addColorStop(0, warna);
    w.addColorStop(1, `#${new T.Color(warna).multiplyScalar(0.62).getHexString()}`);
    sapuan(ekor - 12.6, w);
  });
  await jeda();

  // Sambungan pelat dan garis keling.
  g.strokeStyle = 'rgba(60,80,90,.17)';
  g.lineWidth = u * 0.012;
  for (let x = 2.4; x < total - 1; x += 1.62) { g.beginPath(); g.moveTo(x * u, 0); g.lineTo(x * u, H); g.stroke(); }
  for (const t of [0.09, 0.19, 0.315, 0.4, 0.6, 0.685, 0.81, 0.91]) { g.beginPath(); g.moveTo(2 * u, t * H); g.lineTo((total - 1.5) * u, t * H); g.stroke(); }
  g.fillStyle = 'rgba(60,80,90,.13)';
  for (let x = 2.4; x < total - 1; x += 1.62) for (let y = 0; y < H; y += u * 0.09) g.fillRect(x * u + u * 0.04, y, u * 0.014, u * 0.014);
  await jeda();

  sisi((s) => {
    // Jendela kabin: bingkai, kaca, dan pantulan di tepi atas.
    for (let x = HIDUNG + 0.9; x < HIDUNG + panjang - 0.7; x += 0.53) {
      g.fillStyle = 'rgba(70,90,100,.35)';
      g.beginPath(); g.roundRect(x - 0.158, -0.635, 0.316, 0.45, 0.14); g.fill();
      g.fillStyle = '#e4eaed';
      g.beginPath(); g.roundRect(x - 0.145, -0.62, 0.29, 0.425, 0.13); g.fill();
      const kaca = g.createLinearGradient(0, -0.6, 0, -0.22);
      kaca.addColorStop(0, '#0e171c'); kaca.addColorStop(0.55, '#26363f'); kaca.addColorStop(1, '#51646d');
      g.fillStyle = kaca;
      g.beginPath(); g.roundRect(x - 0.105, -0.58, 0.21, 0.345, 0.1); g.fill();
      e.fillStyle = Math.random() < 0.85 ? '#ffdca8' : '#4a3a24';
      e.beginPath(); e.roundRect(x - 0.105, -0.58, 0.21, 0.345, 0.1); e.fill();
    }
    // Pintu penumpang dengan jendela kecil dan gagangnya, lalu pintu kargo.
    for (const x of [HIDUNG - 0.55, ekor + 0.2]) {
      g.strokeStyle = 'rgba(60,78,88,.75)';
      g.lineWidth = 0.028;
      g.beginPath(); g.roundRect(x, -0.98, 0.86, 1.85, 0.17); g.stroke();
      g.fillStyle = '#26363f';
      g.beginPath(); g.roundRect(x + 0.35, -0.58, 0.16, 0.25, 0.07); g.fill();
      g.fillStyle = 'rgba(60,78,88,.7)';
      g.fillRect(x + 0.56, -0.08, 0.17, 0.05);
    }
    g.strokeStyle = 'rgba(60,78,88,.45)';
    g.lineWidth = 0.024;
    for (const x of [HIDUNG + 3.2, ekor - 6]) { g.beginPath(); g.roundRect(x, 1.05, 1.9, 1.15, 0.12); g.stroke(); }

    const tulis = (teks, x, y, ukuran, isi, tebal = 800) => {
      g.save();
      g.translate(x, y);
      g.fillStyle = isi;
      g.font = `${tebal} 100px ${HURUF}`;
      g.fontStretch = 'expanded';
      g.scale(ukuran / 100, ukuran / 100);
      if (s === -1) { g.scale(-1, 1); g.textAlign = 'right'; }
      g.fillText(teks, 0, 0);
      g.restore();
    };
    tulis(nama, HIDUNG + 1.7, -0.98, 1.12, warna);
    tulis(`PK-${nomor.slice(0, 2)}${String.fromCharCode(65 + (Number(nomor.slice(2)) % 26))}`, ekor + 1.45, 0.42, 0.5, '#ffffff', 700);
    // Bendera Indonesia di belakang pintu depan.
    g.fillStyle = '#d8202c'; g.fillRect(HIDUNG + 0.72, -1.5, 0.62, 0.2);
    g.fillStyle = '#ffffff'; g.fillRect(HIDUNG + 0.72, -1.3, 0.62, 0.2);
    g.strokeStyle = 'rgba(60,78,88,.8)'; g.lineWidth = 0.02; g.strokeRect(HIDUNG + 0.72, -1.5, 0.62, 0.4);
  });
  await jeda();

  // Kaca kokpit dengan bingkai gelap melingkari hidung.
  const y = (a) => ((((a / 360) % 1) + 1) % 1) * H;
  const panel = (titik, isi, lekuk) => {
    for (const k of [1, -1]) {
      g.beginPath();
      titik.forEach(([x, a], i) => g[i ? 'lineTo' : 'moveTo'](x * u, k === 1 ? y(a) : H - y(a)));
      g.closePath();
      g.fillStyle = g.strokeStyle = isi;
      g.lineJoin = 'round';
      g.lineWidth = lekuk;
      g.fill();
      g.stroke();
    }
  };
  panel([[0.98, 0.5], [0.98, 30], [1.12, 58], [1.5, 80], [2.42, 74], [2.3, 58], [1.86, 40], [1.74, 0.5]], '#1a2226', u * 0.08);
  const kilau = g.createLinearGradient(0.9 * u, 0, 2.3 * u, 0);
  kilau.addColorStop(0, '#0a1013'); kilau.addColorStop(0.6, '#33464f'); kilau.addColorStop(1, '#6d848e');
  panel([[1.07, 2.5], [1.07, 28], [1.7, 35], [1.62, 2.5]], kilau, u * 0.05);
  panel([[1.12, 34], [1.22, 55], [1.98, 57], [1.8, 40]], kilau, u * 0.05);
  panel([[1.3, 61], [1.55, 74], [2.22, 71], [2.08, 62]], kilau, u * 0.05);
  g.fillStyle = '#1a2226';
  for (const [a, b] of [[0, 0.01], [0.99, 1]]) g.fillRect(0.98 * u, a * H, 0.7 * u, (b - a) * H * 0.25);

  return [teksturKanvas(c), teksturKanvas(m)].map((t) => { t.wrapT = T.RepeatWrapping; return t; });
}

/** Garis sirip, sayap depan, dan panel di permukaan sayap. x mengikuti tali busur, y mengikuti bentang. */
function catSayap(warna) {
  const c = kanvas(512, 1024);
  const g = c.getContext('2d');
  g.fillStyle = '#c3ccd1'; g.fillRect(0, 0, 512, 1024);
  const w = g.createLinearGradient(0, 0, 512, 0);
  w.addColorStop(0, '#f2f5f6'); w.addColorStop(0.09, '#e3e9ec'); w.addColorStop(0.1, '#aeb9bf'); w.addColorStop(0.7, '#c6cfd4'); w.addColorStop(1, '#b4bfc5');
  g.fillStyle = w; g.fillRect(0, 0, 512, 1024);
  g.strokeStyle = 'rgba(50,68,78,.5)'; g.lineWidth = 2.5;
  const garis = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  garis(368, 60, 368, 930); garis(50, 60, 50, 960);
  for (const b of [60, 330, 335, 640, 645, 930]) garis(368, b, 512, b);
  for (let b = 110; b < 960; b += 85) garis(4, b, 50, b + 6);
  g.fillStyle = 'rgba(80,98,108,.22)';
  for (const [a, b] of [[345, 470], [480, 560], [570, 640]]) g.fillRect(300, a, 62, b - a); // spoiler
  g.strokeStyle = 'rgba(50,68,78,.16)'; g.lineWidth = 1.4;
  for (let b = 40; b < 1000; b += 42) garis(54, b, 366, b);
  for (const x of [130, 210, 290]) garis(x, 20, x, 960);
  g.fillStyle = warna; g.fillRect(0, 958, 512, 66);
  return teksturKanvas(c);
}

function catEkor(warna, aksen) {
  const c = kanvas(512, 512);
  const g = c.getContext('2d');
  const w = g.createLinearGradient(0, 512, 300, 0);
  w.addColorStop(0, `#${new T.Color(warna).multiplyScalar(0.72).getHexString()}`); w.addColorStop(1, warna);
  g.fillStyle = w; g.fillRect(0, 0, 512, 512);
  const busur = (a, isi) => { g.fillStyle = isi; g.beginPath(); g.moveTo(a, 0); g.bezierCurveTo(a + 150, 60, 480, 200, 512, 380 - a * 0.4); g.lineTo(512, 0); g.fill(); };
  busur(120, '#ffffff'); busur(150, aksen);
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(372, 0); g.lineTo(372, 512); g.stroke();
  return teksturKanvas(c);
}

/** Sambungkan beberapa penampang airfoil menjadi sayap. Penampang: [x, y, z, panjang, tebal, tegak]. */
function sayap(penampang) {
  const n = 18;
  const pos = [];
  const uv = [];
  const idx = [];
  penampang.forEach(([x, y, z, p, tebal, tegak = 0], b) => {
    for (let i = 0; i <= n * 2; i++) {
      const atas = i <= n;
      const t = (atas ? i / n : 2 - i / n) ** 1.6;
      const h = tebal * p * 2.6 * (Math.sqrt(t) - t) * (atas ? 1 : -0.55);
      pos.push(x + t * p, y + h * (1 - tegak), z + h * tegak);
      uv.push(t, b / (penampang.length - 1));
    }
  });
  const m = n * 2 + 1;
  for (let s = 0; s < penampang.length - 1; s++) {
    for (let i = 0; i < m; i++) {
      if (i === m - 1) continue;
      const [a, b] = [s * m + i, s * m + i + 1];
      idx.push(a, b, a + m, b, b + m, a + m);
    }
  }
  const u = (penampang.length - 1) * m;
  for (let i = 1; i < m - 1; i++) idx.push(u, u + i, u + i + 1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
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
  const putar = (titik, bahan) => new T.Mesh(new T.LatheGeometry(titik.map(([r, y]) => new T.Vector2(r, y)), 56).rotateZ(-Math.PI / 2), bahan);
  const krom = new T.MeshStandardMaterial({ color: '#e6ebee', metalness: 1, roughness: 0.12, side: T.DoubleSide });
  const cat = new T.MeshPhysicalMaterial({ color: warna, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: T.DoubleSide });
  const panas = new T.MeshStandardMaterial({ color: '#8d8478', metalness: 0.95, roughness: 0.36, side: T.DoubleSide });
  const luar = putar([[1.06, 0.2], [1.13, 0.6], [1.16, 1.15], [1.13, 1.8], [1.02, 2.5], [0.93, 2.85], [0.9, 2.85], [0.96, 2.3]], cat);
  const bibir = putar([[0.88, 0.32], [0.87, 0.12], [0.91, 0], [0.97, -0.02], [1.03, 0.06], [1.063, 0.2]], krom);
  const lorong = putar([[0.88, 0.32], [0.9, 0.9], [0.86, 1.1]], new T.MeshStandardMaterial({ color: '#9aa6ac', metalness: 0.4, roughness: 0.5, side: T.DoubleSide }));
  const inti = putar([[0.74, 2.2], [0.72, 2.8], [0.56, 3.5], [0.52, 3.5], [0.55, 2.8]], panas);
  const nosel = putar([[0.4, 2.9], [0.36, 3.5], [0.2, 4], [0.001, 4.25]], panas);
  const bilah = [];
  for (let i = 0; i < 24; i++) {
    const b = new T.BoxGeometry(0.02, 0.62, 0.2, 1, 5, 1);
    const p = b.attributes.position;
    for (let k = 0; k < p.count; k++) { // puntir bilah dari pangkal ke ujung
      const [y, z, x] = [p.getY(k), p.getZ(k), p.getX(k)];
      const a = 0.45 + (y + 0.31) * 1.1;
      p.setXYZ(k, x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a));
    }
    b.computeVertexNormals();
    bilah.push(b.translate(0, 0.55, 0).rotateX((i / 24) * Math.PI * 2));
  }
  const kipas = new T.Group();
  kipas.add(new T.Mesh(T.mergeGeometries(bilah), new T.MeshStandardMaterial({ color: '#5e6a70', metalness: 0.9, roughness: 0.28 })));
  const k = kanvas(256, 128);
  const g = k.getContext('2d');
  g.fillStyle = '#3a444a'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.moveTo(20, 120); g.quadraticCurveTo(120, 90, 200, 30); g.stroke();
  kipas.add(new T.Mesh(new T.ConeGeometry(0.27, 0.56, 28).rotateZ(Math.PI / 2).translate(-0.2, 0, 0), new T.MeshStandardMaterial({ map: teksturKanvas(k), roughness: 0.4, metalness: 0.3 })));
  kipas.position.x = 0.62;
  const gelap = new T.Mesh(new T.CircleGeometry(0.88, 32).rotateY(-Math.PI / 2).translate(0.86, 0, 0), new T.MeshStandardMaterial({ color: '#12181b', roughness: 0.9 }));
  grup.add(luar, bibir, lorong, inti, nosel, kipas, gelap);
  return { grup, kipas };
}

// ---------- Kabin ----------
const kotak = (p, t, l, r, x, y, z = 0) => new T.RoundedBoxGeometry(p, t, l, 2, r).translate(x, y, z);

/** Gelapkan bagian bawah, meniru bayangan lembut di sela-sela kursi. */
function redupBawah(g, y0, y1, gelap = 0.45) {
  const [p, c] = [g.attributes.position, g.attributes.color];
  for (let i = 0; i < p.count; i++) {
    const k = T.MathUtils.lerp(gelap, 1, T.MathUtils.smoothstep(p.getY(i), y0, y1));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}

function geometriKursi() {
  const miring = (g) => g.rotateZ(-0.17).translate(0.23, 0.42, 0);
  const b = (p, t, l, r, x, y, z, n = 1) => new T.RoundedBoxGeometry(p, t, l, n, r).translate(x, y, z);
  return redupBawah(T.mergeGeometries([
    berwarna(b(0.46, 0.13, 0.45, 0.055, -0.02, 0.385, 0, 2), '#ffffff'), // bantalan duduk
    berwarna(miring(b(0.1, 0.3, 0.43, 0.045, 0, 0.13, 0, 2)), '#f4f4f4'), // sandaran bawah
    berwarna(miring(b(0.1, 0.34, 0.43, 0.045, 0.005, 0.45, 0, 2)), '#ffffff'), // sandaran atas
    berwarna(miring(b(0.09, 0.17, 0.3, 0.04, -0.012, 0.69, 0, 2)), '#ffffff'), // sandaran kepala
    berwarna(miring(b(0.016, 0.15, 0.26, 0.006, -0.062, 0.7, 0)), '#dfe3e4'), // kain penutup
    berwarna(miring(b(0.05, 0.78, 0.45, 0.02, 0.065, 0.36, 0)), '#6f7a80'), // cangkang belakang
    berwarna(miring(b(0.012, 0.15, 0.24, 0.004, 0.096, 0.56, 0)), '#0b0f12'), // layar
    berwarna(miring(b(0.02, 0.2, 0.36, 0.008, 0.098, 0.2, 0)), '#515b61'), // kantong
    berwarna(b(0.36, 0.045, 0.05, 0.02, 0.02, 0.6, 0.247), '#5b666c'),
    berwarna(b(0.36, 0.045, 0.05, 0.02, 0.02, 0.6, -0.247), '#5b666c'),
    berwarna(b(0.05, 0.2, 0.035, 0.012, 0.16, 0.5, 0.247), '#49535a'),
    berwarna(b(0.05, 0.2, 0.035, 0.012, 0.16, 0.5, -0.247), '#49535a'),
    berwarna(b(0.3, 0.05, 0.4, 0.015, 0, 0.29, 0), '#3f484d'),
    berwarna(new T.BoxGeometry(0.05, 0.28, 0.05).toNonIndexed().translate(-0.1, 0.14, 0.15), '#b9c2c7'),
    berwarna(new T.BoxGeometry(0.05, 0.28, 0.05).toNonIndexed().translate(0.14, 0.14, 0.15), '#b9c2c7'),
    berwarna(new T.BoxGeometry(0.05, 0.28, 0.05).toNonIndexed().translate(-0.1, 0.14, -0.15), '#b9c2c7'),
    berwarna(new T.BoxGeometry(0.05, 0.28, 0.05).toNonIndexed().translate(0.14, 0.14, -0.15), '#b9c2c7'),
  ]), 0.05, 0.62);
}

function geometriOrang() {
  const batang = (r, a, b2, seg = 8) => { // kapsul dari titik a ke b
    const [p, q] = [new T.Vector3(...a), new T.Vector3(...b2)];
    const arah = q.clone().sub(p);
    const g = new T.CapsuleGeometry(r, arah.length(), 3, seg);
    const o = new T.Object3D();
    o.position.copy(p).add(q).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), arah.normalize());
    o.updateMatrix();
    return g.applyMatrix4(o.matrix);
  };
  const dua = (f) => [1, -1].flatMap((s) => f(s));
  const kepala = (g) => g.translate(0.125, 1.1, 0);
  return {
    baju: T.mergeGeometries([
      new T.CapsuleGeometry(0.135, 0.28, 5, 14).scale(0.78, 1, 1.18).rotateZ(-0.17).translate(0.1, 0.7, 0),
      ...dua((s) => [batang(0.052, [0.1, 0.86, s * 0.175], [0.03, 0.66, s * 0.205]), batang(0.043, [0.03, 0.66, s * 0.205], [-0.13, 0.6, s * 0.15])]),
    ]),
    celana: T.mergeGeometries(dua((s) => [batang(0.075, [0.06, 0.5, s * 0.085], [-0.27, 0.51, s * 0.095]), batang(0.055, [-0.28, 0.48, s * 0.095], [-0.31, 0.12, s * 0.095])])),
    kulit: T.mergeGeometries([
      kepala(new T.SphereGeometry(0.1, 18, 14).scale(0.96, 1.2, 0.86)),
      kepala(new T.SphereGeometry(0.018, 6, 5).translate(-0.1, -0.01, 0)),
      batang(0.046, [0.125, 0.93, 0], [0.125, 1.02, 0]),
      ...dua((s) => [new T.SphereGeometry(0.036, 8, 6).scale(1.3, 0.7, 1).translate(-0.18, 0.59, s * 0.14)]),
    ]),
    pendek: kepala(new T.SphereGeometry(0.117, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 1.2, 0.92).rotateZ(-0.5).translate(0.008, 0.006, 0)),
    panjang: T.mergeGeometries([
      kepala(new T.SphereGeometry(0.119, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.2, 0.98).rotateZ(-0.55).translate(0.01, 0.006, 0)),
      new T.CapsuleGeometry(0.075, 0.16, 4, 12).scale(0.7, 1, 1.25).translate(0.19, 0.99, 0),
    ]),
    kerudung: T.mergeGeometries([
      kepala(new T.SphereGeometry(0.119, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.72).scale(1, 1.2, 0.98).rotateZ(-0.95).translate(0.014, 0.004, 0)),
      new T.CylinderGeometry(0.085, 0.185, 0.2, 18, 1, true).scale(0.85, 1, 1.12).translate(0.115, 0.93, 0),
    ]),
  };
}

function karpet(tata) {
  const W = 4096;
  const u = W / tata.panjang;
  const c = kanvas(W, Math.round(u * 3.7));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(u, u);
  g.fillStyle = '#7f8683';
  g.fillRect(0, 0, tata.panjang, 3.7);
  // Anyaman karpet.
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(10,30,36,.10)';
    g.fillRect(Math.random() * tata.panjang, Math.random() * 3.7, 0.05, 0.014);
  }
  g.fillStyle = '#9ca19b';
  g.fillRect(0, 1.57, tata.panjang, 0.56);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const k of tata.letak) { // bayangan lembut di bawah kursi
    const [x, y] = [k.x - tata.awal + 0.05, k.z + 1.85];
    const b = g.createRadialGradient(x, y, 0.05, x, y, k.lebar ? 0.52 : 0.42);
    b.addColorStop(0, 'rgba(8,22,28,.62)'); b.addColorStop(1, 'rgba(8,22,28,0)');
    g.fillStyle = b;
    g.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
  }
  for (const [n, b] of tata.baris) {
    const x = b.x - tata.awal;
    g.fillStyle = WARNA_KELAS[b.kelas];
    g.fillRect(x - JARAK[b.kelas] / 2, 1.555, JARAK[b.kelas], 0.03);
    g.fillRect(x - JARAK[b.kelas] / 2, 2.115, JARAK[b.kelas], 0.03);
    g.save();
    g.translate(x, 1.75);
    g.scale(0.0032, 0.0032);
    g.font = `700 100px ${HURUF}`;
    g.fillStyle = '#ffffff';
    g.fillText(n, 0, 0);
    g.restore();
  }
  const t = teksturKanvas(c);
  t.flipY = true;
  return t;
}

function kain() {
  const c = kanvas(64, 64);
  const g = c.getContext('2d');
  for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) { const v = 110 + ((x + y) % 4) * 22 + Math.random() * 60; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); }
  const t = teksturKanvas(c, false);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

/** Bangun pesawat lengkap dengan kabinnya. `jeda` dipanggil di antara langkah supaya gambar tidak tersendat. */
export async function buatPesawat({ kursi, nomor, maskapai, idMaskapai }, jeda) {
  await Promise.all([document.fonts.load(`800 20px ${HURUF}`), document.fonts.load(`700 20px ${HURUF}`)]);
  const tata = tataKursi(kursi);
  const { total, panjang, awal } = tata;
  const [warna, aksen] = liveri(idMaskapai);
  const grup = new T.Group();
  const [peta, petaMalam] = await cat({ total, panjang, nama: maskapai, nomor, warna, aksen }, jeda);
  await jeda();
  const catBadan = (lain) => new T.MeshPhysicalMaterial({
    map: peta, emissiveMap: petaMalam, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.045, ...lain,
  });
  const badan = catBadan();
  const catAtap = catBadan({ transparent: true });
  const logam = new T.MeshPhysicalMaterial({ map: catSayap(warna), roughness: 0.4, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.18, side: T.DoubleSide });
  const polos = new T.MeshPhysicalMaterial({ color: '#d9e0e3', roughness: 0.4, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12, side: T.DoubleSide });
  const warnai = new T.MeshPhysicalMaterial({ map: catEkor(warna, aksen), roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05, side: T.DoubleSide });
  const dalam = new T.MeshStandardMaterial({ color: '#eceeec', roughness: 0.75, side: T.DoubleSide });
  const tambah = (g, m, bayang = true, induk = grup) => {
    const o = new T.Mesh(g, m);
    o.castShadow = bayang;
    o.receiveShadow = true;
    induk.add(o);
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
    tambah(new T.BoxGeometry(panjang, 0.03, R * 0.035).translate(awal + panjang / 2, y, s * R * 0.9815), polos, false);
  }
  for (const x of [awal + 0.02, tata.akhir - 0.02]) tambah(new T.CircleGeometry(R * 0.965, 48).rotateY(Math.PI / 2).translate(x, 0, 0), dalam, false);
  // Dapur di depan dan kamar kecil di belakang.
  const lemari = [];
  for (const s of [1, -1]) {
    lemari.push(new T.RoundedBoxGeometry(0.75, 0.95, 1.15, 2, 0.04).translate(awal + 0.55, LANTAI + 0.475, s * 1.22));
    lemari.push(new T.RoundedBoxGeometry(0.95, 1.15, 1.2, 2, 0.04).translate(tata.akhir - 0.62, LANTAI + 0.575, s * 1.2));
  }
  tambah(T.mergeGeometries(lemari), new T.MeshStandardMaterial({ color: '#dfe4e4', roughness: 0.5 }));
  await jeda();
  const lantai = tambah(new T.PlaneGeometry(panjang, 3.7).rotateX(-Math.PI / 2).translate(awal + panjang / 2, LANTAI, 0), new T.MeshStandardMaterial({ map: karpet(tata), roughness: 0.9 }), false);

  await jeda();

  // Sayap, ekor, dan mesin.
  const sx = -2.6;
  // Perut tempat sayap menyatu dengan badan. Puncaknya harus di bawah LANTAI.
  tambah(new T.SphereGeometry(1, 40, 24).scale(6.2, 0.84, 1.98).translate(sx + 2.9, -1.53, 0), polos);
  for (const x of [awal + 4, awal + panjang * 0.62]) tambah(sayap([[x, 1.94, 0, 0.5, 0.06, 1], [x + 0.22, 2.35, 0, 0.24, 0.06, 1]]), polos, true, atap); // antena
  const kipas = [];
  for (const s of [1, -1]) {
    tambah(sayap(BENTANG.map(([x, y, z, p, t, g]) => [sx + x, y, s * z, p, t, g])), logam);
    // Penutup rel sirip di bawah sayap.
    for (const [z, x, y, l] of [[4.2, 5.2, -1.25, 1.5], [7.6, 6.2, -0.98, 1.25], [10.9, 7.1, -0.68, 1]]) tambah(new T.CapsuleGeometry(0.13, l, 5, 12).rotateZ(Math.PI / 2 - 0.05).scale(1, 1.25, 1).translate(sx + x, y, s * z), polos);
    tambah(sayap([[total / 2 - 5, 1.25, s * 0.4, 3.4, 0.09], [total / 2 - 1.7, 1.75, s * 6.3, 1.25, 0.08]]), polos);
    const m = mesin(warna);
    m.grup.position.set(sx - 1.75, -2.42, s * 5.7);
    m.grup.traverse((o) => { o.castShadow = true; });
    grup.add(m.grup);
    kipas.push(m.kipas);
    tambah(sayap([[sx - 1, -1.62, s * 5.7, 3.6, 0.05, 1], [sx + 0.7, -0.95, s * 5.7, 3.2, 0.05, 1]]), polos);
  }
  const tx = total / 2;
  tambah(sayap([[tx - 7.6, 1.5, 0, 5.9, 0.075, 1], [tx - 5.9, 2.6, 0, 4.6, 0.075, 1], [tx - 2.3, 7.4, 0, 2.3, 0.07, 1], [tx - 1.95, 7.62, 0, 1.75, 0.03, 1]]), warnai);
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
  const mKursi = new T.InstancedMesh(geometriKursi(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, bumpMap: kain(), bumpScale: 0.6 }), n);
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
  const sidik = (k) => (parseInt(k.nomor, 10) * 37 + k.nomor.charCodeAt(k.nomor.length - 1) * 101) % 9973;
  const kepala = (k) => ['pendek', 'kerudung', 'pendek', 'panjang', 'pendek', 'kerudung'][sidik(k) % 6];
  const orang = [['baju', BAJU, 0.88], ['celana', CELANA, 0.9], ['kulit', KULIT, 0.55], ['pendek', RAMBUT, 0.7], ['panjang', RAMBUT, 0.6], ['kerudung', KERUDUNG, 0.92]].map(([nama, pilihan, roughness], b) => {
    const pemakai = b < 3 ? isi : isi.filter((k) => kepala(k) === nama);
    const m = new T.InstancedMesh(bagian[nama], new T.MeshStandardMaterial({ roughness, side: nama === 'kerudung' ? T.DoubleSide : 0 }), Math.max(1, pemakai.length));
    m.count = pemakai.length;
    pemakai.forEach((k, i) => {
      const a = sidik(k);
      o.position.set(k.x, LANTAI, k.z);
      o.rotation.y = ((a % 7) - 3) * 0.025;
      o.scale.set(1, 0.95 + (a % 9) / 90, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(pilihan[(a >> (b + 1)) % pilihan.length]));
    });
    o.rotation.y = 0;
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
  const sorot = new T.Mesh(new T.CylinderGeometry(0.5, 0.36, 3, 32, 1, true).translate(0, 1.5, 0), new T.MeshBasicMaterial({ color: PILIH, alphaMap: new T.CanvasTexture(gradasi), transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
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
      kabin.visible = lantai.visible = buka > 0.01;
      badan.emissiveIntensity = catAtap.emissiveIntensity = malam * 1.5;
      for (const l of lampu) {
        const nyala = l.userData.kedip ? Math.max(0, Math.sin(t * 5.2) - 0.75) * 4 : 1;
        l.scale.setScalar((0.5 + malam * 1.5) * nyala + 0.001);
      }
      sorot.material.opacity = 0.3 + Math.sin(t * 3) * 0.1;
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
