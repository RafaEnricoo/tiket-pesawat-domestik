import { html } from './util.js';

// Warna utama dan aksen tiap maskapai, dipakai di pesawat 3D dan semua halaman.
const LIVERI = [
  ['#c8202f', '#f7b32b'], ['#0a5fb4', '#4cc3ea'], ['#5b3191', '#f28c28'], ['#e2572b', '#ffd36b'],
  ['#0b7d6e', '#a5d64c'], ['#b0286a', '#ffb199'], ['#1f6f8b', '#f4d35e'], ['#7a4a21', '#e8b04b'],
];
/** Urutannya mengikuti ID maskapai, misalnya M001. */
export const liveri = (idMaskapai) => LIVERI[(Math.max(1, parseInt(String(idMaskapai ?? '').replace(/\D/g, ''), 10) || 1) - 1) % LIVERI.length];

/** Sirip ekor pesawat dengan warna maskapai. */
export function ekor(idMaskapai, ukuran = 40) {
  const [warna, aksen] = liveri(idMaskapai);
  return html`<svg class="ekor" width="${ukuran}" height="${ukuran}" viewBox="0 0 40 40" aria-hidden="true">
    <path fill="${warna}" d="M3 36 17.200 7.400C18.400 5.200 20.200 4 22.700 4h6.100c2.300 0 3.700 1.200 4.100 3.400L38 36Z"/>
    <path fill="${aksen}" d="M12 36C22 33 31 26 34.300 15.200L38 36Z"/>
    <path fill="none" stroke="#fff" stroke-width="1.600" d="M11.500 36C21.500 33 30.700 25.800 34.200 14.700"/></svg>`;
}
