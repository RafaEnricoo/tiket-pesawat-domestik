const router = require('express').Router();
const Penumpang = require('../models/penumpang');
const Pemesanan = require('../models/pemesanan');
const { idBerikutnya } = require('../models/penghitung');
const { Galat } = require('../galat');
const { teks, cariRegex, nomorHalaman, PER_HALAMAN } = require('../util');

const isi = ({ nama, tanggal_lahir, jenis_kelamin, nomor_ktp, kontak }) => ({ nama, tanggal_lahir, jenis_kelamin, nomor_ktp, kontak });

router.get('/', async (req, res) => {
  const cari = teks(req.query.cari);
  const saring = cari ? { $or: ['nama', 'id_penumpang', 'kontak.email'].map((f) => ({ [f]: cariRegex(cari) })) } : {};
  const halaman = nomorHalaman(req.query.halaman);
  const [data, total] = await Promise.all([
    Penumpang.find(saring, { _id: 0, __v: 0 }).sort({ nama: 1, id_penumpang: 1 }).skip((halaman - 1) * PER_HALAMAN).limit(PER_HALAMAN).lean(),
    Penumpang.countDocuments(saring),
  ]);
  res.json({ data, total, halaman, jumlah_halaman: Math.max(1, Math.ceil(total / PER_HALAMAN)) });
});

router.post('/', async (req, res) => {
  const penumpang = new Penumpang({ ...isi(req.body ?? {}), id_penumpang: 'sementara' });
  await penumpang.validate();
  penumpang.id_penumpang = await idBerikutnya('penumpang', 'P', 4);
  res.status(201).json(await penumpang.save());
});

router.put('/:id', async (req, res) => {
  const penumpang = await Penumpang.findOne({ id_penumpang: req.params.id });
  if (!penumpang) throw new Galat(404, 'Penumpang tidak ditemukan');
  res.json(await penumpang.set(isi(req.body ?? {})).save());
});

router.delete('/:id', async (req, res) => {
  if (await Pemesanan.exists({ id_penumpang: req.params.id })) {
    throw new Galat(409, 'Penumpang ini punya riwayat pesanan, jadi tidak bisa dihapus.');
  }
  const { deletedCount } = await Penumpang.deleteOne({ id_penumpang: req.params.id });
  if (!deletedCount) throw new Galat(404, 'Penumpang tidak ditemukan');
  res.sendStatus(204);
});

module.exports = router;
