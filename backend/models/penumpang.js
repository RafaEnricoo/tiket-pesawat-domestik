const mongoose = require('mongoose');

const PenumpangSchema = new mongoose.Schema({
  id_penumpang: { type: String, required: true, unique: true },
  nama: { type: String, required: [true, 'Nama penumpang wajib diisi'], trim: true, maxlength: [80, 'Nama penumpang terlalu panjang'] },
  tanggal_lahir: {
    type: Date, required: [true, 'Tanggal lahir wajib diisi'],
    validate: { validator: (t) => t <= new Date(), message: 'Tanggal lahir tidak boleh di masa depan' },
  },
  jenis_kelamin: {
    type: String, required: [true, 'Jenis kelamin wajib dipilih'],
    enum: { values: ['Pria', 'Wanita'], message: 'Jenis kelamin harus Pria atau Wanita' },
  },
  nomor_ktp: {
    type: String, required: [true, 'Nomor KTP wajib diisi'], unique: true, trim: true,
    match: [/^\d{16}$/, 'Nomor KTP harus 16 angka'],
  },
  kontak: {
    _id: false,
    email: { type: String, trim: true, required: [true, 'Email wajib diisi'], match: [/^\S+@\S+\.\S+$/, 'Email tidak valid'] },
    nomor_hp: { type: String, trim: true, required: [true, 'Nomor HP wajib diisi'], match: [/^[0-9+\- ]{8,20}$/, 'Nomor HP tidak valid'] },
  },
});
PenumpangSchema.index({ nama: 1 });
PenumpangSchema.index({ 'kontak.email': 1 });

module.exports = mongoose.model('Penumpang', PenumpangSchema, 'penumpang');
