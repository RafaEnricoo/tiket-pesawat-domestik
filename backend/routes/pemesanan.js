const router = require('express').Router();
const { randomInt } = require('node:crypto');
const Pemesanan = require('../models/pemesanan');
const Penerbangan = require('../models/penerbangan');
const Penumpang = require('../models/penumpang');
const Tiket = require('../models/tiket');
const { idBerikutnya } = require('../models/penghitung');
const { denahKursi, FASILITAS } = require('../kabin');
const { denganJadwal } = require('./penerbangan');
const { Galat } = require('../galat');
const { teks, cariRegex, nomorHalaman, PER_HALAMAN } = require('../util');

// Tanpa 0, O, 1, dan I supaya kode mudah dibaca dan didiktekan.
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const kodePemesanan = () => Array.from({ length: 6 }, () => HURUF[randomInt(HURUF.length)]).join('');

// Pemesanan hanya menyimpan ID. Nama, kursi, dan jadwal diambil lewat $lookup berantai,
// jadi selalu mengikuti data terbaru.
const GABUNG = [
  { $lookup: { from: 'penumpang', localField: 'id_penumpang', foreignField: 'id_penumpang', as: 'penumpang' } },
  { $lookup: { from: 'tiket', localField: 'id_tiket', foreignField: 'id_tiket', as: 'tiket' } },
  { $lookup: { from: 'penerbangan', localField: 'id_penerbangan', foreignField: 'id_penerbangan', as: 'penerbangan' } },
  { $unwind: '$penumpang' }, { $unwind: '$tiket' }, { $unwind: '$penerbangan' },
  { $lookup: { from: 'maskapai', localField: 'penerbangan.id_maskapai', foreignField: 'id_maskapai', as: 'maskapai' } },
  { $addFields: { maskapai: { $first: '$maskapai.nama' }, nama_penumpang: '$penumpang.nama' } },
  { $project: { _id: 0, __v: 0, penumpang: 0, 'tiket._id': 0, 'tiket.__v': 0 } },
];
const rapikan = (p) => ({ ...p, penerbangan: denganJadwal(p.penerbangan) });

async function ambil(id) {
  const [pesanan] = await Pemesanan.aggregate([{ $match: { id_pemesanan: id } }, ...GABUNG]);
  if (!pesanan) throw new Galat(404, 'Pemesanan tidak ditemukan');
  return rapikan(pesanan);
}

router.get('/', async (req, res) => {
  const halaman = nomorHalaman(req.query.halaman);
  const saring = {};
  const [cari, status] = [teks(req.query.cari), teks(req.query.status)];
  if (status) saring['detail_transaksi.status_transaksi'] = status;
  if (cari) {
    const pola = cariRegex(cari);
    const penumpang = await Penumpang.distinct('id_penumpang', { nama: pola });
    saring.$or = [{ id_pemesanan: pola }, { id_penerbangan: pola }, { id_penumpang: { $in: penumpang } }];
  }
  const [data, total] = await Promise.all([
    Pemesanan.aggregate([
      { $match: saring }, { $sort: { tanggal_pemesanan: -1, _id: -1 } },
      { $skip: (halaman - 1) * PER_HALAMAN }, { $limit: PER_HALAMAN }, ...GABUNG,
    ]),
    Pemesanan.countDocuments(saring),
  ]);
  res.json({ data: data.map(rapikan), total, halaman, jumlah_halaman: Math.max(1, Math.ceil(total / PER_HALAMAN)) });
});

router.get('/:id', async (req, res) => res.json(await ambil(req.params.id)));

router.post('/', async (req, res) => {
  const body = req.body ?? {};
  const [penerbangan, penumpang] = await Promise.all([
    Penerbangan.findOne({ id_penerbangan: teks(body.id_penerbangan) }).lean(),
    Penumpang.exists({ id_penumpang: teks(body.id_penumpang) }),
  ]);
  if (!penerbangan) throw new Galat(400, 'Penerbangan tidak ditemukan');
  if (!penumpang) throw new Galat(400, 'Penumpang tidak ditemukan');
  if (penerbangan.tanggal_keberangkatan <= new Date()) throw new Galat(409, 'Penerbangan ini sudah berangkat');

  const nomor_kursi = teks(body.nomor_kursi).toUpperCase();
  const kursi = denahKursi(penerbangan.kapasitas_kursi).find((k) => k.nomor === nomor_kursi);
  if (!kursi) throw new Galat(400, 'Kursi tidak ada di pesawat ini');

  // Kelas dan harga ditentukan server dari nomor kursi, bukan dari kiriman browser.
  const { harga } = penerbangan.jenis_tiket.find((j) => j.kelas === kursi.kelas);
  const pesanan = new Pemesanan({
    id_pemesanan: kodePemesanan(),
    id_penumpang: teks(body.id_penumpang),
    id_penerbangan: penerbangan.id_penerbangan,
    id_tiket: await idBerikutnya('tiket', 'T', 5),
    detail_transaksi: {
      metode_pembayaran: teks(body.metode_pembayaran),
      status_transaksi: body.lunas === true ? 'Lunas' : 'Menunggu',
    },
  });
  await pesanan.validate();

  try {
    await Tiket.create({
      id_tiket: pesanan.id_tiket, id_penerbangan: pesanan.id_penerbangan, nomor_kursi,
      kelas_penerbangan: kursi.kelas, harga_tiket: harga, fasilitas: FASILITAS[kursi.kelas],
    });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.nomor_kursi) throw new Galat(409, `Kursi ${nomor_kursi} sudah terjual. Pilih kursi lain.`);
    throw err;
  }
  try {
    await pesanan.save();
  } catch (err) {
    await Tiket.deleteOne({ id_tiket: pesanan.id_tiket }); // jangan sampai kursi terkunci tanpa pesanan
    throw err;
  }
  res.status(201).json(await ambil(pesanan.id_pemesanan));
});

const BOLEH_DARI = { Lunas: ['Menunggu'], Dibatalkan: ['Menunggu', 'Lunas'] };

router.patch('/:id/status', async (req, res) => {
  const status = teks(req.body?.status);
  if (!Object.hasOwn(BOLEH_DARI, status)) throw new Galat(400, 'Status harus Lunas atau Dibatalkan');
  const pesanan = await ambil(req.params.id);
  if (status === 'Dibatalkan' && pesanan.penerbangan.sudah_berangkat) {
    throw new Galat(409, 'Penerbangan sudah berangkat, jadi pesanan tidak bisa dibatalkan');
  }
  const hasil = await Pemesanan.updateOne(
    { id_pemesanan: req.params.id, 'detail_transaksi.status_transaksi': { $in: BOLEH_DARI[status] } },
    { $set: { 'detail_transaksi.status_transaksi': status } },
  );
  if (!hasil.matchedCount) {
    throw new Galat(409, `Pesanan berstatus ${pesanan.detail_transaksi.status_transaksi}, tidak bisa diubah menjadi ${status}`);
  }
  if (status === 'Dibatalkan') await Tiket.updateOne({ id_tiket: pesanan.id_tiket }, { $set: { aktif: false } });
  res.json(await ambil(req.params.id));
});

module.exports = router;
