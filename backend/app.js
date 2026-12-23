const path = require('node:path');
const express = require('express');
const { KOTA } = require('./kota');
const { KELAS } = require('./kabin');
const { METODE } = require('./models/pemesanan');
const { Galat, tanganiGalat } = require('./galat');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

app.get('/api/referensi', (req, res) => res.json({ kota: KOTA, kelas: KELAS, metode: METODE }));
app.use('/api/maskapai', require('./routes/maskapai'));
app.use('/api/penerbangan', require('./routes/penerbangan'));
app.use('/api/penumpang', require('./routes/penumpang'));
app.use('/api/pemesanan', require('./routes/pemesanan'));
app.use('/api/laporan', require('./routes/laporan'));
app.use('/api', () => { throw new Galat(404, 'Alamat API tidak ditemukan'); });
app.use(tanganiGalat);

module.exports = app;
