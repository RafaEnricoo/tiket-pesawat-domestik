import * as T from '../vendor/three.js';

// Suasana menurut jam keberangkatan. Jam di antaranya dicampur.
// tinggi: ketinggian matahari. surya: warna sinar pada awan. teduh: sisi awan yang tidak kena sinar.
const malam = { atas: '#1d4a5c', cakrawala: '#4c7685', bawah: '#2a5868', surya: '#b9d3da', teduh: '#3d6675', cahaya: '#d3e6ea', kuat: 1.5, bintang: 1, tinggi: 0.5 };
const siang = { atas: '#1f6fc2', cakrawala: '#cfe5f2', bawah: '#4f93bf', surya: '#ffffff', teduh: '#7d9fc4', cahaya: '#fff4e2', kuat: 3.3, bintang: 0, tinggi: 0.75 };
const WAKTU = [
  { jam: 0, ...malam },
  { jam: 4.3, ...malam },
  { jam: 5.4, atas: '#4468ad', cakrawala: '#ffc39c', bawah: '#7d86b4', surya: '#ffc9a8', teduh: '#8487b8', cahaya: '#ffd0a8', kuat: 2.5, bintang: 0.15, tinggi: 0.07 },
  { jam: 7.3, atas: '#3a86cf', cakrawala: '#fbe6cf', bawah: '#6fa6c8', surya: '#fff3de', teduh: '#9cb4cf', cahaya: '#ffebcb', kuat: 3.1, bintang: 0, tinggi: 0.32 },
  { jam: 9.5, ...siang },
  { jam: 15, ...siang },
  { jam: 17, atas: '#4a74b8', cakrawala: '#ffb878', bawah: '#a08098', surya: '#ffc89c', teduh: '#7a6699', cahaya: '#ffc48c', kuat: 2.9, bintang: 0, tinggi: 0.09 },
  { jam: 18.5, atas: '#273a7c', cakrawala: '#e58f8b', bawah: '#5c4f86', surya: '#d993a8', teduh: '#54508c', cahaya: '#f0b8c0', kuat: 2, bintang: 0.35, tinggi: 0.05 },
  { jam: 19.8, ...malam },
  { jam: 24, ...malam },
];
const WARNA = ['atas', 'cakrawala', 'bawah', 'surya', 'teduh', 'cahaya'];
const ANGKA = ['kuat', 'bintang', 'tinggi'];
const palet = WAKTU.map((w) => ({ ...w, ...Object.fromEntries(WARNA.map((k) => [k, new T.Color(w[k])])) }));

export function suasana(jam) {
  const i = Math.max(1, palet.findIndex((w) => w.jam >= jam));
  const [a, b] = [palet[i - 1], palet[i]];
  const t = (jam - a.jam) / (b.jam - a.jam);
  return {
    ...Object.fromEntries(WARNA.map((k) => [k, a[k].clone().lerp(b[k], t)])),
    ...Object.fromEntries(ANGKA.map((k) => [k, T.MathUtils.lerp(a[k], b[k], t)])),
  };
}
const arahMatahari = (tinggi, v = new T.Vector3()) => v.set(0.62, tinggi, -0.78).normalize();

const warnaLangit = `
  uniform vec3 atas, cakrawala, bawah, cahaya, matahari; uniform float bintang, pantul;
  vec3 langit(vec3 d){
    float h = max(d.y, 0.0);
    vec3 c = mix(cakrawala, atas, pow(clamp(h / 0.62, 0.0, 1.0), 0.58));
    // Kabut tipis di garis cakrawala, seperti dilihat dari ketinggian jelajah.
    c = mix(c, cakrawala * 1.04, exp(-h * 26.0) * 0.75);
    vec3 dasar = mix(bawah, vec3(dot(cakrawala, vec3(0.33))) * 0.2 + cakrawala * 0.8, pantul);
    c = mix(c, mix(cakrawala, dasar, smoothstep(0.0, 0.16, -d.y)), step(d.y, 0.0));
    float s = max(dot(d, matahari), 0.0);
    c += cahaya * (1.0 - bintang) * (pow(s, 6.0) * 0.10 + pow(s, 60.0) * 0.22 + pow(s, 2200.0) * (2.0 + pantul * 40.0));
    c += cahaya * bintang * smoothstep(0.99988, 0.99993, s) * 1.1;
    return c;
  }`;
const seragamLangit = (s, pantul) => ({
  atas: { value: s.atas }, cakrawala: { value: s.cakrawala }, bawah: { value: s.bawah }, cahaya: { value: s.cahaya },
  matahari: { value: arahMatahari(s.tinggi) }, bintang: { value: s.bintang }, pantul: { value: pantul },
});
const kubah = (s, pantul = 0) => new T.Mesh(new T.SphereGeometry(800, 32, 24), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, depthTest: false, uniforms: seragamLangit(s, pantul),
  vertexShader: 'varying vec3 arah; void main(){ arah = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${warnaLangit} varying vec3 arah;
    void main(){ gl_FragColor = vec4(langit(normalize(arah)), 1.0);
    ${pantul ? '' : '#include <colorspace_fragment>\n gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;'} }`,
}));

/** Lautan awan volumetrik: sinar dari kamera menembus lapisan awan dan menjumlahkan cahaya di sepanjang jalannya. */
const awanFragmen = `
  precision highp float; precision highp sampler3D;
  uniform sampler3D derau; uniform vec3 kamera, matahari, surya, teduh, cakrawala; uniform mat4 balik;
  uniform float geser, bintang; uniform int langkah;
  in vec2 vUv; out vec4 hasil;
  const float DASAR = -62.0, PUNCAK = -15.0;
  float padat(vec3 p, bool rinci){
    float h = (p.y - DASAR) / (PUNCAK - DASAR);
    if (h < 0.0 || h > 1.0) return 0.0;
    p.x -= geser;
    float luas = textureLod(derau, vec3(p.xz * 0.00155, 0.37), 0.0).r;
    float bentuk = textureLod(derau, p * vec3(0.0068, 0.0082, 0.0068), 0.0).r * 0.68 + textureLod(derau, (p.zyx + 31.0) * 0.0163, 0.0).r * 0.32;
    float menara = smoothstep(0.25, 0.8, luas);
    float profil = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.32 + menara * 0.34, 0.62 + menara * 0.38, h));
    float d = bentuk * (0.72 + luas * 0.62) * profil - 0.31;
    if (d <= 0.0) return 0.0;
    if (rinci) d -= (1.0 - textureLod(derau, p * 0.036, 0.0).g) * 0.13 * (1.0 - smoothstep(0.0, 0.35, d));
    return max(d, 0.0) * 2.4;
  }
  void main(){
    vec4 q = balik * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 d = normalize(q.xyz / q.w - kamera);
    if (d.y > -0.004) { hasil = vec4(0.0); return; }
    float a = max((PUNCAK - kamera.y) / d.y, 0.0);
    float b = (DASAR - kamera.y) / d.y;
    if (a > 1500.0) { hasil = vec4(0.0); return; }
    b = min(b, a + 330.0);
    float n = float(langkah);
    float dt = (b - a) / n;
    float acak = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float t = a + dt * acak;
    float miu = dot(d, matahari);
    float fase = 0.75 + 0.55 * pow(max(miu, 0.0), 5.0) + 0.9 * pow(max(miu, 0.0), 40.0) * (1.0 - bintang);
    vec3 warna = vec3(0.0); float tembus = 1.0; float jarak = 0.0; float bobot = 0.0;
    vec3 sinar = normalize(vec3(-0.62, 0.34 + matahari.y * 0.5, 0.25));
    for (int i = 0; i < langkah; i++) {
      vec3 p = kamera + d * t;
      float r = padat(p, true);
      if (r > 0.004) {
        float tebal = 0.0; float l = 2.4;
        for (int j = 0; j < 4; j++) { tebal += padat(p + sinar * l, false) * l; l *= 1.95; }
        float h = (p.y - DASAR) / (PUNCAK - DASAR);
        float terang = max(exp(-tebal * 0.30), exp(-tebal * 0.07) * 0.58);
        float serbuk = 1.0 - exp(-r * 9.0) * 0.45;
        vec3 c = mix(teduh * (0.55 + h * 0.6), surya * 1.12, clamp(terang * fase * serbuk, 0.0, 1.15));
        float lolos = exp(-r * dt * 0.42);
        float isi = tembus * (1.0 - lolos);
        warna += c * isi; jarak += t * isi; bobot += isi;
        tembus *= lolos;
        if (tembus < 0.015) break;
      }
      t += dt;
    }
    float tutup = 1.0 - tembus;
    if (bobot > 0.001) {
      float kabut = 1.0 - exp(-max(jarak / bobot - 60.0, 0.0) * 0.0029);
      warna = mix(warna, cakrawala * tutup, clamp(kabut, 0.0, 0.92));
    }
    // Awan yang sangat jauh melebur dengan cakrawala.
    float pudar = 1.0 - smoothstep(700.0, 1400.0, a);
    hasil = vec4(warna, tutup) * pudar;
  }`;

/** Langit, bintang, dan awan yang bergerak ke belakang pesawat. */
export async function buatLangit(renderer, { hemat = false } = {}) {
  const berkas = await fetch('js/awan.bin');
  if (!berkas.ok) throw new Error('Data awan tidak bisa dimuat');
  const derau = new T.Data3DTexture(new Uint8Array(await berkas.arrayBuffer()), 64, 64, 64);
  Object.assign(derau, { format: T.RGFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });

  const grup = new T.Group();
  const kini = suasana(10);
  let tujuan = kini;
  const dome = kubah(kini);
  dome.renderOrder = -4;
  dome.frustumCulled = false;

  const titik = new Float32Array(900 * 3);
  const acak = new T.Vector3();
  for (let i = 0; i < 900; i++) {
    acak.randomDirection();
    acak.y = Math.abs(acak.y) + 0.02;
    acak.multiplyScalar(700).toArray(titik, i * 3);
  }
  const bintang = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(titik, 3)),
    new T.PointsMaterial({ color: '#e6edff', size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false }),
  );
  bintang.renderOrder = -3;

  // Awan digambar di kanvas yang lebih kecil, lalu ditempel di belakang pesawat.
  const sasaran = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false });
  const segitiga = new T.BufferGeometry();
  segitiga.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  segitiga.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const seragam = {
    derau: { value: derau }, kamera: { value: new T.Vector3() }, matahari: { value: arahMatahari(kini.tinggi) }, balik: { value: new T.Matrix4() },
    surya: { value: kini.surya }, teduh: { value: kini.teduh }, cakrawala: { value: kini.cakrawala }, geser: { value: 0 }, bintang: { value: 0 }, langkah: { value: hemat ? 30 : 46 },
  };
  const mAwan = new T.ShaderMaterial({
    glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: seragam,
    vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: awanFragmen,
  });
  const layarAwan = new T.Mesh(segitiga, mAwan);
  layarAwan.frustumCulled = false;
  const adeganAwan = new T.Scene();
  adeganAwan.add(layarAwan);
  const tempel = new T.Mesh(segitiga, new T.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { gambar: { value: sasaran.texture }, piksel: { value: new T.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D gambar; uniform vec2 piksel; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(gambar, vUv) * 0.28;
        c += (texture2D(gambar, vUv + piksel * vec2(1.0, 0.0)) + texture2D(gambar, vUv - piksel * vec2(1.0, 0.0)) + texture2D(gambar, vUv + piksel * vec2(0.0, 1.0)) + texture2D(gambar, vUv - piksel * vec2(0.0, 1.0))) * 0.12;
        c += (texture2D(gambar, vUv + piksel) + texture2D(gambar, vUv - piksel) + texture2D(gambar, vUv + piksel * vec2(1.0, -1.0)) + texture2D(gambar, vUv + piksel * vec2(-1.0, 1.0))) * 0.06;
        gl_FragColor = vec4(c.rgb / max(c.a, 0.0001), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
      }`,
  }));
  tempel.frustumCulled = false;
  tempel.renderOrder = -2;
  grup.add(dome, bintang, tempel);

  // Pantulan langit di badan pesawat.
  const pmrem = new T.PMREMGenerator(renderer);
  let pantulan;
  function lingkungan(s) {
    const adegan = new T.Scene();
    const d = kubah(s, 1);
    adegan.add(d);
    const lama = pantulan;
    pantulan = pmrem.fromScene(adegan, 0, 1, 1000);
    lama?.dispose();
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
    /** Ukuran layar dalam piksel CSS. `skala` turun lebih dulu kalau kartu grafisnya kewalahan. */
    ukur(lebar, tinggi, skala) {
      sasaran.setSize(Math.max(2, Math.round(lebar * skala)), Math.max(2, Math.round(tinggi * skala)));
      tempel.material.uniforms.piksel.value.set(1 / sasaran.width, 1 / sasaran.height);
    },
    perbarui(dt, laju) {
      const k = 1 - Math.exp(-dt * 1.9);
      for (const w of WARNA) kini[w].lerp(tujuan[w], k);
      for (const w of ANGKA) kini[w] += (tujuan[w] - kini[w]) * k;
      arahMatahari(kini.tinggi, seragam.matahari.value);
      dome.material.uniforms.matahari.value.copy(seragam.matahari.value);
      dome.material.uniforms.bintang.value = seragam.bintang.value = kini.bintang;
      bintang.material.opacity = kini.bintang * 0.9;
      bintang.visible = kini.bintang > 0.02;
      seragam.geser.value += dt * laju;
    },
    /** Gambar awan untuk posisi kamera sekarang. */
    gambarAwan(kamera) {
      kamera.updateMatrixWorld();
      grup.position.copy(kamera.position);
      seragam.kamera.value.copy(kamera.position);
      seragam.balik.value.multiplyMatrices(kamera.matrixWorld, kamera.projectionMatrixInverse);
      renderer.setRenderTarget(sasaran);
      renderer.render(adeganAwan, kamera);
      renderer.setRenderTarget(null);
    },
    buang() { pantulan?.dispose(); pmrem.dispose(); derau.dispose(); sasaran.dispose(); mAwan.dispose(); tempel.material.dispose(); segitiga.dispose(); },
  };
}
