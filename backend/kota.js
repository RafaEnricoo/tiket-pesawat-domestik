// Waktu keberangkatan disimpan sebagai UTC. Zona tiap kota dipakai untuk
// mengubahnya ke jam setempat, karena WIB, WITA, dan WIT berbeda satu jam.
const ZONA = { WIB: 7, WITA: 8, WIT: 9 };

const KOTA = {
  Balikpapan: { kode: 'BPN', zona: 'WITA' },
  Denpasar: { kode: 'DPS', zona: 'WITA' },
  Jakarta: { kode: 'CGK', zona: 'WIB' },
  Jayapura: { kode: 'DJJ', zona: 'WIT' },
  Lombok: { kode: 'LOP', zona: 'WITA' },
  Makassar: { kode: 'UPG', zona: 'WITA' },
  Manado: { kode: 'MDC', zona: 'WITA' },
  Medan: { kode: 'KNO', zona: 'WIB' },
  Padang: { kode: 'PDG', zona: 'WIB' },
  Palembang: { kode: 'PLM', zona: 'WIB' },
  Pontianak: { kode: 'PNK', zona: 'WIB' },
  Semarang: { kode: 'SRG', zona: 'WIB' },
  Surabaya: { kode: 'SUB', zona: 'WIB' },
  Yogyakarta: { kode: 'YIA', zona: 'WIB' },
};

const JAM = 3600000;

/** Jam setempat 'YYYY-MM-DDTHH:MM' di sebuah kota menjadi Date (UTC). */
function keUTC(waktuSetempat, kota) {
  if (!KOTA[kota] || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(waktuSetempat)) return null;
  const tanggal = new Date(`${waktuSetempat}:00Z`);
  // Tolak tanggal yang tidak ada di kalender, misalnya 31 Februari.
  if (Number.isNaN(tanggal.getTime()) || tanggal.toISOString().slice(0, 16) !== waktuSetempat) return null;
  return new Date(tanggal.getTime() - ZONA[KOTA[kota].zona] * JAM);
}

/** Date (UTC) menjadi tanggal dan jam setempat di sebuah kota. */
function keSetempat(tanggal, kota) {
  const { kode, zona } = KOTA[kota];
  const iso = new Date(tanggal.getTime() + ZONA[zona] * JAM).toISOString();
  return { kota, kode, zona, tanggal: iso.slice(0, 10), jam: iso.slice(11, 16) };
}

module.exports = { KOTA, keUTC, keSetempat };
