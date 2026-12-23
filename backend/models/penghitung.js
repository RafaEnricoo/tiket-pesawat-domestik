const mongoose = require('mongoose');

const Penghitung = mongoose.model('Penghitung', new mongoose.Schema({ _id: String, nilai: Number }), 'penghitung');

/** ID berurutan yang tetap unik walau dua permintaan datang bersamaan. Contoh: P0007. */
async function idBerikutnya(nama, awalan, digit) {
  const { nilai } = await Penghitung.findByIdAndUpdate(nama, { $inc: { nilai: 1 } }, { returnDocument: 'after', upsert: true });
  return awalan + String(nilai).padStart(digit, '0');
}

module.exports = { Penghitung, idBerikutnya };
