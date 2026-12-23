const mongoose = require('mongoose');

const METODE = ['Tunai', 'Transfer Bank', 'Kartu Kredit', 'E-wallet'];
const STATUS = ['Menunggu', 'Lunas', 'Dibatalkan'];

const PemesananSchema = new mongoose.Schema({
  id_pemesanan: { type: String, required: true, unique: true },
  id_penumpang: { type: String, required: true, index: true },
  id_tiket: { type: String, required: true, unique: true },
  id_penerbangan: { type: String, required: true, index: true },
  tanggal_pemesanan: { type: Date, default: Date.now },
  detail_transaksi: {
    _id: false,
    metode_pembayaran: {
      type: String, required: [true, 'Metode pembayaran wajib dipilih'],
      enum: { values: METODE, message: 'Metode pembayaran tidak dikenal' },
    },
    status_transaksi: { type: String, enum: { values: STATUS, message: 'Status tidak dikenal' }, default: 'Menunggu' },
  },
});
PemesananSchema.index({ tanggal_pemesanan: -1 });

module.exports = mongoose.model('Pemesanan', PemesananSchema, 'pemesanan');
module.exports.METODE = METODE;
