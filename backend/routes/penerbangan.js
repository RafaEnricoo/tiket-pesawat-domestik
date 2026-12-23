const router = require('express').Router();
const Penerbangan = require('../models/penerbangan');
const Maskapai = require('../models/maskapai');
const Tiket = require('../models/tiket');
const Pemesanan = require('../models/pemesanan');
const { KOTA, keUTC, keSetempat } = require('../kota');
const { denahKursi } = require('../kabin');
const { Galat } = require('../galat');
const { teks } = require('../util');

const tiba = (p) => new Date(p.tanggal_keberangkatan.getTime() + p.durasi_penerbangan_menit * 60000);

/** Tambahkan jam setempat di kota asal dan tujuan. */
const denganJadwal = ({ _id, __v, ...p }) => ({
  ...p,
  berangkat: keSetempat(p.tanggal_keberangkatan, p.kota_asal),
  tiba: keSetempat(tiba(p), p.kota_tujuan),
  sudah_berangkat: p.tanggal_keberangkatan <= new Date(),
});

function isi(body) {
  const { id_penerbangan, id_maskapai, kota_asal, kota_tujuan, durasi_penerbangan_menit, kapasitas_kursi, jenis_tiket } = body;
  return {
    id_penerbangan, id_maskapai, kota_asal, kota_tujuan, durasi_penerbangan_menit, kapasitas_kursi, jenis_tiket,
    tanggal_keberangkatan: keUTC(teks(body.berangkat), teks(kota_asal)),
  };
}

async function cekMaskapai(id) {
  if (!(await Maskapai.exists({ id_maskapai: teks(id) }))) throw new Galat(400, 'Maskapai tidak ditemukan');
}

/** Rentang satu hari menurut jam setempat di kota asal. */
function saringTanggal(tanggal, asal) {
  return Object.keys(KOTA).filter((k) => !asal || k === asal).map((kota) => {
    const awal = keUTC(`${tanggal}T00:00`, kota);
    if (!awal) throw new Galat(400, 'Tanggal tidak valid');
    return { kota_asal: kota, tanggal_keberangkatan: { $gte: awal, $lt: new Date(awal.getTime() + 86400000) } };
  });
}

router.get('/', async (req, res) => {
  const [asal, tujuan, tanggal] = ['asal', 'tujuan', 'tanggal'].map((k) => teks(req.query[k]));
  const saring = {};
  if (asal) saring.kota_asal = asal;
  if (tujuan) saring.kota_tujuan = tujuan;
  if (tanggal) saring.$or = saringTanggal(tanggal, KOTA[asal] ? asal : '');
  if (req.query.mendatang) saring.tanggal_keberangkatan = { $gt: new Date() };

  const daftar = await Penerbangan.aggregate([
    { $match: saring },
    { $sort: { tanggal_keberangkatan: 1 } },
    { $lookup: { from: 'maskapai', localField: 'id_maskapai', foreignField: 'id_maskapai', as: 'maskapai' } },
    {
      $lookup: {
        from: 'tiket', localField: 'id_penerbangan', foreignField: 'id_penerbangan',
        pipeline: [{ $match: { aktif: true } }, { $count: 'jumlah' }], as: 'terjual',
      },
    },
    {
      $addFields: {
        maskapai: { $first: '$maskapai.nama' },
        kursi_terjual: { $ifNull: [{ $first: '$terjual.jumlah' }, 0] },
      },
    },
    { $addFields: { sisa_kursi: { $subtract: ['$kapasitas_kursi', '$kursi_terjual'] } } },
    { $project: { terjual: 0 } },
  ]);
  res.json(daftar.map(denganJadwal));
});

router.get('/:id/kursi', async (req, res) => {
  const penerbangan = await Penerbangan.findOne({ id_penerbangan: req.params.id }).lean();
  if (!penerbangan) throw new Galat(404, 'Penerbangan tidak ditemukan');
  const terisi = new Set(await Tiket.distinct('nomor_kursi', { id_penerbangan: penerbangan.id_penerbangan, aktif: true }));
  res.json(denahKursi(penerbangan.kapasitas_kursi).map((k) => ({ ...k, terisi: terisi.has(k.nomor) })));
});

router.post('/', async (req, res) => {
  const body = req.body ?? {};
  const penerbangan = new Penerbangan(isi(body));
  await penerbangan.validate();
  await cekMaskapai(body.id_maskapai);
  await penerbangan.save();
  res.status(201).json(denganJadwal(penerbangan.toObject()));
});

router.put('/:id', async (req, res) => {
  const penerbangan = await Penerbangan.findOne({ id_penerbangan: req.params.id });
  if (!penerbangan) throw new Galat(404, 'Penerbangan tidak ditemukan');
  const body = req.body ?? {};
  await cekMaskapai(body.id_maskapai);
  penerbangan.set(isi(body));
  const terkunci = ['id_penerbangan', 'kota_asal', 'kota_tujuan', 'kapasitas_kursi'];
  if (terkunci.some((f) => penerbangan.isModified(f)) && (await Pemesanan.exists({ id_penerbangan: req.params.id }))) {
    throw new Galat(409, 'Penerbangan ini sudah punya pesanan. Nomor, rute, dan kapasitasnya tidak bisa diubah.');
  }
  await penerbangan.save();
  res.json(denganJadwal(penerbangan.toObject()));
});

router.delete('/:id', async (req, res) => {
  if (await Pemesanan.exists({ id_penerbangan: req.params.id })) {
    throw new Galat(409, 'Penerbangan ini sudah punya pesanan, jadi tidak bisa dihapus.');
  }
  const { deletedCount } = await Penerbangan.deleteOne({ id_penerbangan: req.params.id });
  if (!deletedCount) throw new Galat(404, 'Penerbangan tidak ditemukan');
  res.sendStatus(204);
});

module.exports = router;
module.exports.denganJadwal = denganJadwal;
