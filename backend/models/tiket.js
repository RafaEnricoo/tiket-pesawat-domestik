const mongoose = require('mongoose');
const { KELAS } = require('../kabin');

const TiketSchema = new mongoose.Schema({
  id_tiket: { type: String, required: true, unique: true },
  id_penerbangan: { type: String, required: true },
  nomor_kursi: { type: String, required: true },
  kelas_penerbangan: { type: String, enum: KELAS, required: true },
  // Harga saat tiket dibeli. Tidak ikut berubah kalau harga penerbangan diubah.
  harga_tiket: { type: Number, required: true },
  fasilitas: { _id: false, bagasi: String, makanan: String },
  aktif: { type: Boolean, default: true },
});
// Satu kursi hanya boleh punya satu tiket aktif. Tiket yang dibatalkan tidak dihitung,
// jadi kursinya bisa dijual lagi.
TiketSchema.index({ id_penerbangan: 1, nomor_kursi: 1 }, { unique: true, partialFilterExpression: { aktif: true } });

module.exports = mongoose.model('Tiket', TiketSchema, 'tiket');
