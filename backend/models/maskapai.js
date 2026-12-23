const mongoose = require('mongoose');

const MaskapaiSchema = new mongoose.Schema({
  id_maskapai: { type: String, required: true, unique: true },
  nama: { type: String, required: [true, 'Nama maskapai wajib diisi'], trim: true, maxlength: [60, 'Nama maskapai terlalu panjang'] },
  kode_icao: {
    type: String, required: [true, 'Kode ICAO wajib diisi'], unique: true, uppercase: true, trim: true,
    match: [/^[A-Z]{3}$/, 'Kode ICAO harus 3 huruf'],
  },
  kontak_info: {
    _id: false,
    nomor_telp: { type: String, trim: true },
    email: { type: String, trim: true, match: [/^\S+@\S+\.\S+$/, 'Email maskapai tidak valid'] },
    website: { type: String, trim: true },
  },
});
MaskapaiSchema.index({ nama: 1 });

module.exports = mongoose.model('Maskapai', MaskapaiSchema, 'maskapai');
