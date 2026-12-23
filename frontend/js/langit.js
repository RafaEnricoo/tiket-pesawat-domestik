import * as T from '../vendor/three.js';

// Warna langit menurut jam keberangkatan. Jam di antaranya dicampur.
const WAKTU = [
  { jam: 0, atas: '#040a1c', cakrawala: '#1d3560', bawah: '#0a1630', awan: '#3b5180', teduh: '#111f40', cahaya: '#a9c0ff', kuat: 1.1, bintang: 1 },
  { jam: 4.4, atas: '#0a1536', cakrawala: '#3a4d83', bawah: '#131f42', awan: '#495d90', teduh: '#17244a', cahaya: '#b4c2ff', kuat: 1.2, bintang: 0.9 },
  { jam: 5.4, atas: '#2b4585', cakrawala: '#ffb08a', bawah: '#7d7aa8', awan: '#ffc9b5', teduh: '#7f7fb0', cahaya: '#ffc299', kuat: 2.2, bintang: 0.2 },
  { jam: 7.5, atas: '#2a78c4', cakrawala: '#ffe3c4', bawah: '#a9cbe0', awan: '#fff6ea', teduh: '#a3bfd8', cahaya: '#ffe6c2', kuat: 2.9, bintang: 0 },
  { jam: 10, atas: '#1766b5', cakrawala: '#c3e4f5', bawah: '#8dc0df', awan: '#ffffff', teduh: '#9fc2dc', cahaya: '#fff6e4', kuat: 3.2, bintang: 0 },
  { jam: 15, atas: '#1c6cba', cakrawala: '#d3e6ee', bawah: '#93c0da', awan: '#ffffff', teduh: '#a2c0d8', cahaya: '#fff0d6', kuat: 3.1, bintang: 0 },
  { jam: 17, atas: '#2b4c95', cakrawala: '#ffa765', bawah: '#a56f7e', awan: '#ffc6a0', teduh: '#8b6c96', cahaya: '#ffb77a', kuat: 2.6, bintang: 0 },
  { jam: 18.7, atas: '#141d4d', cakrawala: '#c4607a', bawah: '#3c2f5e', awan: '#96678f', teduh: '#2c2857', cahaya: '#e2a4bd', kuat: 1.6, bintang: 0.5 },
  { jam: 20, atas: '#040a1c', cakrawala: '#1d3560', bawah: '#0a1630', awan: '#3b5180', teduh: '#111f40', cahaya: '#a9c0ff', kuat: 1.1, bintang: 1 },
  { jam: 24, atas: '#040a1c', cakrawala: '#1d3560', bawah: '#0a1630', awan: '#3b5180', teduh: '#111f40', cahaya: '#a9c0ff', kuat: 1.1, bintang: 1 },
];
const WARNA = ['atas', 'cakrawala', 'bawah', 'awan', 'teduh', 'cahaya'];
const palet = WAKTU.map((w) => ({ ...w, ...Object.fromEntries(WARNA.map((k) => [k, new T.Color(w[k])])) }));

export function suasana(jam) {
  const i = Math.max(1, palet.findIndex((w) => w.jam >= jam));
  const [a, b] = [palet[i - 1], palet[i]];
  const t = (jam - a.jam) / (b.jam - a.jam);
  return {
    ...Object.fromEntries(WARNA.map((k) => [k, a[k].clone().lerp(b[k], t)])),
    kuat: T.MathUtils.lerp(a.kuat, b.kuat, t), bintang: T.MathUtils.lerp(a.bintang, b.bintang, t),
  };
}

const kubah = (s) => new T.Mesh(new T.SphereGeometry(400, 32, 24), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false,
  uniforms: {
    atas: { value: s.atas }, cakrawala: { value: s.cakrawala }, bawah: { value: s.bawah }, cahaya: { value: s.cahaya },
    matahari: { value: new T.Vector3(0.55, 0.16, -0.82).normalize() },
  },
  vertexShader: 'varying vec3 arah; void main(){ arah = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform vec3 atas, cakrawala, bawah, cahaya, matahari; varying vec3 arah;
    void main(){
      vec3 d = normalize(arah);
      vec3 c = d.y > 0.0 ? mix(cakrawala, atas, pow(smoothstep(0.0, 0.6, d.y), 0.75)) : mix(cakrawala, bawah, smoothstep(0.0, 0.3, -d.y));
      float s = max(dot(d, matahari), 0.0);
      c += cahaya * (pow(s, 900.0) * 1.6 + pow(s, 24.0) * 0.28);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}));

function teksturAwan() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * 6.28;
    const r = Math.sqrt(Math.random());
    const [x, y, u] = [128 + Math.cos(a) * r * 74, 140 + Math.sin(a) * r * 40, 18 + Math.random() * 34];
    const w = g.createRadialGradient(x, y, 0, x, y, u);
    w.addColorStop(0, 'rgba(255,255,255,.34)');
    w.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = w;
    g.fillRect(0, 0, 256, 256);
  }
  return new T.CanvasTexture(c);
}

/** Langit, bintang, dan awan yang bergerak ke belakang pesawat. */
export function buatLangit(renderer, { hemat = false } = {}) {
  const grup = new T.Group();
  const kini = suasana(10);
  let tujuan = kini;
  const dome = kubah(kini);
  dome.renderOrder = -3;

  const titik = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const v = new T.Vector3().randomDirection();
    v.y = Math.abs(v.y);
    v.multiplyScalar(380).toArray(titik, i * 3);
  }
  const bintang = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(titik, 3)),
    new T.PointsMaterial({ color: '#dfe8ff', size: 1.7, sizeAttenuation: false, transparent: true, depthWrite: false }),
  );
  bintang.renderOrder = -2;

  // Setiap gumpalan awan terdiri dari beberapa lembar yang selalu menghadap kamera.
  const pusat = [];
  for (let g = 0; g < (hemat ? 14 : 26); g++) {
    const [x, z, y] = [(Math.random() - 0.5) * 240, -95 + Math.random() * 105, -21 + Math.random() * 7];
    const besar = 0.7 + Math.random() * 0.9;
    for (let i = 0; i < 5; i++) pusat.push([x + (Math.random() - 0.5) * 24 * besar, y + Math.random() * 4 * besar, z + (Math.random() - 0.5) * 10, (12 + Math.random() * 14) * besar]);
  }
  pusat.sort((a, b) => a[2] - b[2]);
  const lembar = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { peta: { value: teksturAwan() }, geser: { value: 0 }, awan: { value: kini.awan }, teduh: { value: kini.teduh } },
    vertexShader: `
      uniform float geser; varying vec2 vUv; varying float pudar;
      void main(){
        vUv = uv;
        vec3 p = instanceMatrix[3].xyz; float s = instanceMatrix[0][0];
        p.x = mod(p.x + geser + 120.0, 240.0) - 120.0;
        pudar = 1.0 - smoothstep(85.0, 118.0, abs(p.x));
        vec4 v = viewMatrix * vec4(p, 1.0);
        v.xy += position.xy * vec2(s * 1.5, s);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform sampler2D peta; uniform vec3 awan, teduh; varying vec2 vUv; varying float pudar;
      void main(){
        float a = texture2D(peta, vUv).a;
        gl_FragColor = vec4(mix(teduh, awan, smoothstep(0.22, 0.68, vUv.y + a * 0.12)), a * pudar * 0.92);
        #include <colorspace_fragment>
      }`,
  }), pusat.length);
  const m = new T.Matrix4();
  pusat.forEach(([x, y, z, s], i) => lembar.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z)));
  lembar.frustumCulled = false;
  lembar.renderOrder = -1;
  grup.add(dome, bintang, lembar);

  // Pantulan langit di badan pesawat.
  const pmrem = new T.PMREMGenerator(renderer);
  let pantulan;
  function lingkungan(s) {
    const adegan = new T.Scene();
    const d = kubah(s);
    adegan.add(d);
    pantulan?.dispose();
    pantulan = pmrem.fromScene(adegan, 0.02, 1, 1000);
    d.geometry.dispose();
    d.material.dispose();
    return pantulan.texture;
  }

  return {
    grup, kini,
    /** Tentukan jam baru. Mengembalikan pantulan untuk scene.environment. */
    keJam(jam, langsung) {
      tujuan = suasana(jam);
      if (langsung) this.perbarui(99, 0);
      return lingkungan(tujuan);
    },
    perbarui(dt, laju) {
      const k = 1 - Math.exp(-dt * 2.2);
      for (const w of WARNA) kini[w].lerp(tujuan[w], k);
      kini.kuat += (tujuan.kuat - kini.kuat) * k;
      kini.bintang += (tujuan.bintang - kini.bintang) * k;
      bintang.material.opacity = kini.bintang;
      bintang.visible = kini.bintang > 0.02;
      lembar.material.uniforms.geser.value = (lembar.material.uniforms.geser.value + dt * laju) % 240;
    },
    buang() { pantulan?.dispose(); pmrem.dispose(); },
  };
}
