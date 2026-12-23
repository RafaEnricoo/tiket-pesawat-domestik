const router = require('express').Router();
const Pemesanan = require('../models/pemesanan');
const Penerbangan = require('../models/penerbangan');
const { KELAS } = require('../kabin');

const jikaLunas = { $cond: [{ $eq: ['$detail_transaksi.status_transaksi', 'Lunas'] }, '$tiket.harga_tiket', 0] };

router.get('/', async (req, res) => {
  const [[pesanan], penerbangan] = await Promise.all([
    Pemesanan.aggregate([
      { $lookup: { from: 'tiket', localField: 'id_tiket', foreignField: 'id_tiket', as: 'tiket' } },
      { $unwind: '$tiket' },
      {
        $facet: {
          status: [
            { $group: { _id: '$detail_transaksi.status_transaksi', jumlah: { $sum: 1 }, nilai: { $sum: '$tiket.harga_tiket' } } },
          ],
          kelas: [
            { $match: { 'tiket.aktif': true } },
            { $group: { _id: '$tiket.kelas_penerbangan', tiket: { $sum: 1 }, pendapatan: { $sum: jikaLunas } } },
          ],
          penerbangan: [
            { $match: { 'tiket.aktif': true } },
            { $group: { _id: '$id_penerbangan', tiket: { $sum: 1 }, pendapatan: { $sum: jikaLunas } } },
          ],
        },
      },
    ]),
    Penerbangan.aggregate([
      { $lookup: { from: 'maskapai', localField: 'id_maskapai', foreignField: 'id_maskapai', as: 'm' } },
      { $project: { _id: 0, id_penerbangan: 1, id_maskapai: 1, kota_asal: 1, kota_tujuan: 1, kapasitas_kursi: 1, maskapai: { $first: '$m.nama' } } },
    ]),
  ]);

  const terjual = new Map(pesanan.penerbangan.map((p) => [p._id, p]));
  const perPenerbangan = penerbangan.map((p) => {
    const { tiket = 0, pendapatan = 0 } = terjual.get(p.id_penerbangan) ?? {};
    return { ...p, tiket, pendapatan, sisa_kursi: p.kapasitas_kursi - tiket };
  }).sort((a, b) => b.pendapatan - a.pendapatan);

  /** Jumlahkan baris penerbangan menurut sebuah kunci. */
  const kelompokkan = (kunci) => {
    const hasil = new Map();
    for (const p of perPenerbangan) {
      const nama = kunci(p);
      const baris = hasil.get(nama) ?? { nama, id_maskapai: p.id_maskapai, penerbangan: 0, kapasitas: 0, tiket: 0, pendapatan: 0 };
      baris.penerbangan += 1;
      baris.kapasitas += p.kapasitas_kursi;
      baris.tiket += p.tiket;
      baris.pendapatan += p.pendapatan;
      hasil.set(nama, baris);
    }
    return [...hasil.values()];
  };

  res.json({
    status: Object.fromEntries(pesanan.status.map(({ _id, jumlah, nilai }) => [_id, { jumlah, nilai }])),
    kursi: { kapasitas: perPenerbangan.reduce((a, p) => a + p.kapasitas_kursi, 0), terjual: perPenerbangan.reduce((a, p) => a + p.tiket, 0) },
    kelas: KELAS.map((kelas) => {
      const { tiket = 0, pendapatan = 0 } = pesanan.kelas.find((k) => k._id === kelas) ?? {};
      return { kelas, tiket, pendapatan };
    }),
    penerbangan: perPenerbangan,
    rute: kelompokkan((p) => `${p.kota_asal} ke ${p.kota_tujuan}`).sort((a, b) => b.tiket - a.tiket),
    maskapai: kelompokkan((p) => p.maskapai).sort((a, b) => b.pendapatan - a.pendapatan),
  });
});

module.exports = router;
