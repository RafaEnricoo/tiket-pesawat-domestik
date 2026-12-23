/** Paksa masukan menjadi teks, supaya objek seperti { $ne: null } tidak ikut masuk ke query. */
const teks = (nilai) => (typeof nilai === 'string' || typeof nilai === 'number' ? String(nilai).trim() : '');

/** Regex pencarian yang aman dari karakter khusus. */
const cariRegex = (kata) => new RegExp(teks(kata).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

const PER_HALAMAN = 20;
const nomorHalaman = (nilai) => Math.max(1, parseInt(teks(nilai), 10) || 1);

module.exports = { teks, cariRegex, nomorHalaman, PER_HALAMAN };
