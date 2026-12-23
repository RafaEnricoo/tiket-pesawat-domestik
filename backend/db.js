const mongoose = require('mongoose');

const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tiket_pesawat_domestik';

async function sambungkan(uri = URI) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Tunggu index unik selesai dibuat, karena index itu yang mencegah kursi terjual dua kali.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

module.exports = { sambungkan, URI };
