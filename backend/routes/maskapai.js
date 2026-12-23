const router = require('express').Router();
const Maskapai = require('../models/maskapai');
const Penerbangan = require('../models/penerbangan');
const { idBerikutnya } = require('../models/penghitung');
const { Galat } = require('../galat');

const isi = ({ nama, kode_icao, kontak_info }) => ({ nama, kode_icao, kontak_info });

router.get('/', async (req, res) => {
  res.json(await Maskapai.aggregate([
    { $lookup: { from: 'penerbangan', localField: 'id_maskapai', foreignField: 'id_maskapai', as: 'p' } },
    { $addFields: { jumlah_penerbangan: { $size: '$p' } } },
    { $project: { _id: 0, __v: 0, p: 0 } },
    { $sort: { nama: 1 } },
  ]));
});

router.post('/', async (req, res) => {
  const maskapai = new Maskapai({ ...isi(req.body ?? {}), id_maskapai: 'sementara' });
  await maskapai.validate();
  maskapai.id_maskapai = await idBerikutnya('maskapai', 'M', 3);
  res.status(201).json(await maskapai.save());
});

router.put('/:id', async (req, res) => {
  const maskapai = await Maskapai.findOne({ id_maskapai: req.params.id });
  if (!maskapai) throw new Galat(404, 'Maskapai tidak ditemukan');
  res.json(await maskapai.set(isi(req.body ?? {})).save());
});

router.delete('/:id', async (req, res) => {
  if (await Penerbangan.exists({ id_maskapai: req.params.id })) {
    throw new Galat(409, 'Maskapai ini masih punya penerbangan. Hapus penerbangannya dulu.');
  }
  const { deletedCount } = await Maskapai.deleteOne({ id_maskapai: req.params.id });
  if (!deletedCount) throw new Galat(404, 'Maskapai tidak ditemukan');
  res.sendStatus(204);
});

module.exports = router;
