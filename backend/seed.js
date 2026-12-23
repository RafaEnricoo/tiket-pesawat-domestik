// Mengisi database dengan data contoh. Semua nama, maskapai, dan kontak di sini fiktif.
const mongoose = require('mongoose');
const { sambungkan } = require('./db');
const { keUTC, keSetempat } = require('./kota');
const { KELAS, FASILITAS, denahKursi } = require('./kabin');
const Maskapai = require('./models/maskapai');
const Penumpang = require('./models/penumpang');
const Penerbangan = require('./models/penerbangan');
const Tiket = require('./models/tiket');
const Pemesanan = require('./models/pemesanan');
const { Penghitung } = require('./models/penghitung');

const HARI = 86400000;

// Pengacak dengan benih tetap, supaya data contoh selalu sama setiap kali dibuat.
let benih = 2025;
function acak() {
  benih = (benih + 0x6d2b79f5) | 0;
  let t = Math.imul(benih ^ (benih >>> 15), 1 | benih);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pilih = (daftar) => daftar[Math.floor(acak() * daftar.length)];
function kocok(daftar) {
  const hasil = [...daftar];
  for (let i = hasil.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1));
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}

const MASKAPAI = [
  ['Kelana Air', 'KLN'], ['Samudra Air', 'SMR'], ['Bentang Air', 'BTG'], ['Arunika Air', 'ARK'], ['Tirta Air', 'TRT'],
];

// nomor, maskapai, asal, tujuan, hari ke-, jam setempat, durasi, kapasitas, harga ekonomi, keterisian
const PENERBANGAN = [
  ['KL400', 1, 'Jakarta', 'Denpasar', 1, '10:00', 120, 164, 1250000, 0.72],
  ['SM650', 2, 'Semarang', 'Makassar', 1, '13:30', 120, 152, 1100000, 0.38],
  ['BT701', 3, 'Yogyakarta', 'Medan', 2, '07:45', 180, 164, 1500000, 0.44],
  ['AR892', 4, 'Surabaya', 'Lombok', 2, '13:15', 75, 140, 800000, 0.61],
  ['TR220', 5, 'Balikpapan', 'Jakarta', 3, '17:00', 130, 152, 1000000, 0.33],
  ['KL900', 1, 'Jakarta', 'Surabaya', 3, '15:00', 90, 164, 950000, 0.57],
  ['SM118', 2, 'Makassar', 'Jayapura', 4, '05:20', 205, 152, 2100000, 0.29],
  ['KL402', 1, 'Jakarta', 'Denpasar', 5, '18:40', 120, 164, 1350000, 0.41],
  ['BT315', 3, 'Semarang', 'Jakarta', 6, '06:10', 70, 140, 700000, 0.48],
  ['AR540', 4, 'Denpasar', 'Yogyakarta', 6, '20:05', 85, 140, 900000, 0.22],
];
const KALI_HARGA = { Ekonomi: 1, Premium: 1.4, Bisnis: 2, 'First Class': 3.2 };

const PRIA = ['Adi', 'Bayu', 'Candra', 'Dimas', 'Eko', 'Galih', 'Hendra', 'Irfan', 'Krisna', 'Yoga'];
const WANITA = ['Ayu', 'Citra', 'Dewi', 'Fitri', 'Intan', 'Kartika', 'Laras', 'Nadia', 'Putri', "Nur'aini"];
const BELAKANG = ['Anggraini', 'Hidayat', 'Kusuma', 'Lestari', 'Maulana', 'Nugraha', 'Pratama', 'Ramadhan', 'Saputra', 'Setiawan', 'Utami', 'Wibowo'];

async function isiData() {
  const sekarang = Date.now();
  const model = [Maskapai, Penumpang, Penerbangan, Tiket, Pemesanan, Penghitung];
  await Promise.all(model.map((m) => m.deleteMany({})));

  await Maskapai.insertMany(MASKAPAI.map(([nama, kode_icao], i) => {
    const domain = `${nama.toLowerCase().replace(' ', '')}.example.com`;
    return {
      id_maskapai: `M${String(i + 1).padStart(3, '0')}`, nama, kode_icao,
      kontak_info: { nomor_telp: `0800-000-00${i + 10}`, email: `layanan@${domain}`, website: domain },
    };
  }));

  const nama = [...PRIA.map((d) => [d, 'Pria']), ...WANITA.map((d) => [d, 'Wanita'])]
    .flatMap(([depan, jk]) => BELAKANG.map((belakang) => [`${depan} ${belakang}`, jk]));
  const penumpang = kocok(nama).map(([n, jenis_kelamin], i) => ({
    id_penumpang: `P${String(i + 1).padStart(4, '0')}`, nama: n, jenis_kelamin,
    tanggal_lahir: new Date(Date.UTC(1960 + Math.floor(acak() * 45), Math.floor(acak() * 12), 1 + Math.floor(acak() * 28))),
    nomor_ktp: String(i + 1).padStart(16, '0'),
    kontak: { email: `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`, nomor_hp: `0800-0000-${String(i + 1).padStart(4, '0')}` },
  }));
  await Penumpang.insertMany(penumpang);

  const daftarTiket = [];
  const daftarPesanan = [];
  const daftarPenerbangan = PENERBANGAN.map(([id, m, asal, tujuan, hari, jam, durasi, kapasitas, ekonomi, isi]) => {
    const { tanggal } = keSetempat(new Date(sekarang + hari * HARI), asal);
    const jenis_tiket = KELAS.map((kelas) => ({ kelas, harga: Math.round((ekonomi * KALI_HARGA[kelas]) / 50000) * 50000 }));

    const kursi = kocok(denahKursi(kapasitas)).slice(0, Math.round(kapasitas * isi));
    const pemesan = kocok(penumpang);
    kursi.forEach(({ nomor, kelas }, i) => {
      const undi = acak();
      const status = undi < 0.82 ? 'Lunas' : undi < 0.94 ? 'Menunggu' : 'Dibatalkan';
      const id_tiket = `T${String(daftarTiket.length + 1).padStart(5, '0')}`;
      daftarTiket.push({
        id_tiket, id_penerbangan: id, nomor_kursi: nomor, kelas_penerbangan: kelas,
        harga_tiket: jenis_tiket.find((j) => j.kelas === kelas).harga, fasilitas: FASILITAS[kelas], aktif: status !== 'Dibatalkan',
      });
      daftarPesanan.push({
        id_pemesanan: Array.from({ length: 6 }, () => pilih([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join(''),
        id_penumpang: pemesan[i].id_penumpang, id_tiket, id_penerbangan: id,
        tanggal_pemesanan: new Date(sekarang - Math.floor(acak() * 14 * HARI) - 60000),
        detail_transaksi: { metode_pembayaran: pilih(Pemesanan.METODE), status_transaksi: status },
      });
    });
    return {
      id_penerbangan: id, id_maskapai: `M00${m}`, kota_asal: asal, kota_tujuan: tujuan,
      tanggal_keberangkatan: keUTC(`${tanggal}T${jam}`, asal), durasi_penerbangan_menit: durasi, kapasitas_kursi: kapasitas, jenis_tiket,
    };
  });
  await Penerbangan.insertMany(daftarPenerbangan);
  await Tiket.insertMany(daftarTiket);
  await Pemesanan.insertMany(daftarPesanan);
  await Penghitung.insertMany([
    { _id: 'maskapai', nilai: MASKAPAI.length }, { _id: 'penumpang', nilai: penumpang.length }, { _id: 'tiket', nilai: daftarTiket.length },
  ]);
  return { maskapai: MASKAPAI.length, penumpang: penumpang.length, penerbangan: PENERBANGAN.length, pemesanan: daftarPesanan.length };
}

module.exports = { isiData };

if (require.main === module) {
  sambungkan()
    .then(async () => {
      const berisi = await Pemesanan.estimatedDocumentCount();
      if (berisi && !process.argv.includes('--timpa')) {
        console.log('Database sudah berisi data. Untuk menghapus semuanya dan mengisi ulang: npm run seed -- --timpa');
        return;
      }
      console.log('Data contoh dibuat:', await isiData());
    })
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}
