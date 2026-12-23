const mongoose = require('mongoose');
const { KOTA } = require('../kota');
const { KELAS, KAPASITAS_MIN, KAPASITAS_MAKS } = require('../kabin');

const kota = (label) => ({
  type: String, required: [true, `${label} wajib dipilih`],
  enum: { values: Object.keys(KOTA), message: `${label} tidak dikenal` },
});

const PenerbanganSchema = new mongoose.Schema({
  id_penerbangan: {
    type: String, required: [true, 'Nomor penerbangan wajib diisi'], unique: true, uppercase: true, trim: true,
    match: [/^[A-Z0-9]{2}\d{2,4}$/, 'Nomor penerbangan harus seperti KL400'],
  },
  id_maskapai: { type: String, required: [true, 'Maskapai wajib dipilih'], index: true },
  kota_asal: kota('Kota asal'),
  kota_tujuan: {
    ...kota('Kota tujuan'),
    validate: { validator(tujuan) { return tujuan !== this.kota_asal; }, message: 'Kota tujuan harus berbeda dari kota asal' },
  },
  tanggal_keberangkatan: { type: Date, required: [true, 'Waktu keberangkatan tidak valid'] },
  durasi_penerbangan_menit: {
    type: Number, required: [true, 'Durasi wajib diisi'],
    min: [20, 'Durasi minimal 20 menit'], max: [600, 'Durasi maksimal 600 menit'],
  },
  kapasitas_kursi: {
    type: Number, required: [true, 'Kapasitas wajib diisi'],
    min: [KAPASITAS_MIN, `Kapasitas minimal ${KAPASITAS_MIN} kursi`], max: [KAPASITAS_MAKS, `Kapasitas maksimal ${KAPASITAS_MAKS} kursi`],
    validate: { validator: Number.isInteger, message: 'Kapasitas harus bilangan bulat' },
  },
  jenis_tiket: {
    type: [{ _id: false, kelas: { type: String, enum: KELAS }, harga: { type: Number, min: [1, 'Harga harus lebih dari nol'], required: [true, 'Harga wajib diisi'] } }],
    validate: {
      validator: (daftar) => daftar.length === KELAS.length && KELAS.every((k) => daftar.some((j) => j.kelas === k)),
      message: 'Harga keempat kelas wajib diisi',
    },
  },
});
PenerbanganSchema.index({ kota_asal: 1, kota_tujuan: 1, tanggal_keberangkatan: 1 });

module.exports = mongoose.model('Penerbangan', PenerbanganSchema, 'penerbangan');
