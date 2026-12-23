// Pembagian kabin dari depan ke belakang. Ekonomi mengisi sisa kapasitas.
const DEPAN = [
  { kelas: 'First Class', baris: 2, huruf: 'ACDF' },
  { kelas: 'Bisnis', baris: 3, huruf: 'ACDF' },
  { kelas: 'Premium', baris: 4, huruf: 'ABCDEF' },
];
const KELAS = ['First Class', 'Bisnis', 'Premium', 'Ekonomi'];
const KAPASITAS_MIN = 50;
const KAPASITAS_MAKS = 240;

const FASILITAS = {
  'First Class': { bagasi: '40 kg', makanan: 'Makanan lengkap, snack, dan minuman' },
  Bisnis: { bagasi: '30 kg', makanan: 'Makanan hangat dan minuman' },
  Premium: { bagasi: '25 kg', makanan: 'Kotak snack dan minuman' },
  Ekonomi: { bagasi: '20 kg', makanan: 'Snack ringan' },
};

/** Daftar kursi [{ nomor, kelas }] untuk sebuah kapasitas. */
function denahKursi(kapasitas) {
  const kursi = [];
  let baris = 1;
  for (const kabin of DEPAN) {
    for (let i = 0; i < kabin.baris; i++, baris++) {
      for (const huruf of kabin.huruf) kursi.push({ nomor: baris + huruf, kelas: kabin.kelas });
    }
  }
  for (; kursi.length < kapasitas; baris++) {
    for (const huruf of 'ABCDEF') {
      if (kursi.length < kapasitas) kursi.push({ nomor: baris + huruf, kelas: 'Ekonomi' });
    }
  }
  return kursi;
}

module.exports = { KELAS, FASILITAS, KAPASITAS_MIN, KAPASITAS_MAKS, denahKursi };
