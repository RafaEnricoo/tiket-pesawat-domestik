// Memakai database terpisah yang dihapus setelah tes selesai.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { sambungkan } = require('../db');
const { isiData } = require('../seed');
const app = require('../app');
const Penerbangan = require('../models/penerbangan');

const URI_TES = process.env.MONGODB_URI_TES || `mongodb://127.0.0.1:27017/tiket_pesawat_tes_${process.pid}`;
let server;
let alamat;

async function api(metode, jalur, body) {
  const res = await fetch(`${alamat}/api${jalur}`, {
    method: metode, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });
  return { status: res.status, isi: res.status === 204 ? null : await res.json() };
}
const kursiKosong = async (id, kelas = 'Ekonomi') =>
  (await api('GET', `/penerbangan/${id}/kursi`)).isi.filter((k) => !k.terisi && k.kelas === kelas).map((k) => k.nomor);
const pesan = (nomor_kursi, lain = {}) =>
  api('POST', '/pemesanan', { id_penerbangan: 'KL400', id_penumpang: 'P0001', metode_pembayaran: 'Tunai', nomor_kursi, ...lain });

before(async () => {
  await sambungkan(URI_TES);
  await isiData();
  await new Promise((selesai) => { server = app.listen(0, '127.0.0.1', selesai); });
  alamat = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('jam tiba mengikuti zona waktu kota tujuan', async () => {
  const { isi } = await api('GET', '/penerbangan');
  const p = isi.find((x) => x.id_penerbangan === 'KL400');
  assert.deepEqual([p.berangkat.jam, p.berangkat.zona, p.tiba.jam, p.tiba.zona], ['10:00', 'WIB', '13:00', 'WITA']);
});

test('menyimpan penerbangan berulang kali tidak menggeser jamnya', async () => {
  for (let i = 0; i < 3; i++) {
    const p = (await api('GET', '/penerbangan')).isi.find((x) => x.id_penerbangan === 'SM118');
    const { status } = await api('PUT', '/penerbangan/SM118', { ...p, berangkat: `${p.berangkat.tanggal}T${p.berangkat.jam}` });
    assert.equal(status, 200);
  }
  const p = (await api('GET', '/penerbangan')).isi.find((x) => x.id_penerbangan === 'SM118');
  assert.equal(p.berangkat.jam, '05:20');
});

test('pencarian tanggal memakai hari setempat di kota asal', async () => {
  const semua = (await api('GET', '/penerbangan')).isi;
  // 05:20 WITA masih tanggal sebelumnya menurut UTC.
  const p = semua.find((x) => x.id_penerbangan === 'SM118');
  const cocok = (await api('GET', `/penerbangan?tanggal=${p.berangkat.tanggal}`)).isi.map((x) => x.id_penerbangan);
  assert.deepEqual(cocok, semua.filter((x) => x.berangkat.tanggal === p.berangkat.tanggal).map((x) => x.id_penerbangan));
  assert.ok(cocok.includes('SM118'));
  assert.equal((await api('GET', '/penerbangan?tanggal=2025-02-31')).status, 400);
});

test('dua puluh permintaan bersamaan untuk satu kursi: hanya satu yang berhasil', async () => {
  const [kursi] = await kursiKosong('KL400');
  const hasil = await Promise.all(Array.from({ length: 20 }, () => pesan(kursi)));
  assert.equal(hasil.filter((h) => h.status === 201).length, 1);
  assert.equal(hasil.filter((h) => h.status === 409).length, 19);
});

test('harga dan kelas ditentukan server', async () => {
  const [kursi] = await kursiKosong('KL400', 'Bisnis');
  const { status, isi } = await pesan(kursi, { harga_tiket: 1, kelas_penerbangan: 'Ekonomi' });
  assert.equal(status, 201);
  assert.deepEqual([isi.tiket.kelas_penerbangan, isi.tiket.harga_tiket], ['Bisnis', 2500000]);
});

test('kursi dari pesanan yang dibatalkan bisa dijual lagi', async () => {
  const [kursi] = await kursiKosong('KL400');
  const { isi } = await pesan(kursi, { lunas: true });
  assert.equal(isi.detail_transaksi.status_transaksi, 'Lunas');
  assert.equal((await api('PATCH', `/pemesanan/${isi.id_pemesanan}/status`, { status: 'Dibatalkan' })).status, 200);
  assert.equal((await api('PATCH', `/pemesanan/${isi.id_pemesanan}/status`, { status: 'Lunas' })).status, 409);
  assert.equal((await pesan(kursi)).status, 201);
});

test('pesanan yang tidak masuk akal ditolak', async () => {
  const [kursi] = await kursiKosong('KL400');
  assert.equal((await pesan('99Z')).status, 400);
  assert.equal((await pesan(kursi, { id_penumpang: 'P9999' })).status, 400);
  assert.equal((await pesan(kursi, { id_penumpang: { $ne: null } })).status, 400);
  assert.equal((await pesan(kursi, { metode_pembayaran: 'Utang' })).status, 400);
  assert.ok((await kursiKosong('KL400')).includes(kursi), 'kursi tidak boleh ikut terkunci');

  await Penerbangan.updateOne({ id_penerbangan: 'AR540' }, { tanggal_keberangkatan: new Date(Date.now() - 1000) });
  const [lain] = await kursiKosong('AR540');
  assert.equal((await pesan(lain, { id_penerbangan: 'AR540' })).status, 409);
});

test('data yang masih dipakai tidak bisa dihapus atau diubah sembarangan', async () => {
  assert.equal((await api('DELETE', '/maskapai/M001')).status, 409);
  assert.equal((await api('DELETE', '/penerbangan/KL400')).status, 409);
  const p = (await api('GET', '/penerbangan')).isi.find((x) => x.id_penerbangan === 'KL400');
  const ubah = { ...p, berangkat: `${p.berangkat.tanggal}T${p.berangkat.jam}` };
  assert.equal((await api('PUT', '/penerbangan/KL400', { ...ubah, kapasitas_kursi: 60 })).status, 409);
  assert.equal((await api('PUT', '/penerbangan/KL400', { ...ubah, kota_tujuan: 'Jakarta' })).status, 409);
});

test('harga tiket lama tidak berubah saat harga penerbangan dinaikkan', async () => {
  const [kursi] = await kursiKosong('BT315');
  const { isi } = await pesan(kursi, { id_penerbangan: 'BT315' });
  const p = (await api('GET', '/penerbangan')).isi.find((x) => x.id_penerbangan === 'BT315');
  await api('PUT', '/penerbangan/BT315', {
    ...p, berangkat: `${p.berangkat.tanggal}T${p.berangkat.jam}`, jenis_tiket: p.jenis_tiket.map((j) => ({ ...j, harga: j.harga * 2 })),
  });
  assert.equal((await api('GET', `/pemesanan/${isi.id_pemesanan}`)).isi.tiket.harga_tiket, 700000);
});

test('CRUD penumpang, maskapai, dan penerbangan', async () => {
  const orang = {
    nama: "Siti Nur'aini", tanggal_lahir: '1999-05-20', jenis_kelamin: 'Wanita', nomor_ktp: '9999999999999999',
    kontak: { email: 'siti@example.com', nomor_hp: '0800-0000-9999' },
  };
  const p = await api('POST', '/penumpang', orang);
  assert.equal(p.status, 201);
  assert.equal((await api('POST', '/penumpang', orang)).status, 409, 'KTP ganda');
  assert.equal((await api('POST', '/penumpang', { ...orang, nomor_ktp: '123' })).status, 400);
  assert.equal((await api('PUT', `/penumpang/${p.isi.id_penumpang}`, { ...orang, nama: 'Siti N.' })).isi.nama, 'Siti N.');
  assert.equal((await api('GET', '/penumpang?cari=siti n.')).isi.total, 1);
  assert.equal((await api('DELETE', `/penumpang/${p.isi.id_penumpang}`)).status, 204);

  const m = await api('POST', '/maskapai', { nama: 'Uji Air', kode_icao: 'uji' });
  assert.deepEqual([m.status, m.isi.kode_icao, m.isi.id_maskapai], [201, 'UJI', 'M006']);
  const baru = {
    id_penerbangan: 'UJ100', id_maskapai: 'M006', kota_asal: 'Jayapura', kota_tujuan: 'Jakarta', berangkat: '2030-01-01T06:00',
    durasi_penerbangan_menit: 325, kapasitas_kursi: 100, jenis_tiket: (await api('GET', '/penerbangan')).isi[0].jenis_tiket,
  };
  const f = await api('POST', '/penerbangan', baru);
  assert.deepEqual([f.status, f.isi.tiba.jam], [201, '09:25']);
  assert.equal((await api('POST', '/penerbangan', { ...baru, id_penerbangan: 'UJ101', kota_tujuan: 'Jayapura' })).status, 400);
  assert.equal((await api('DELETE', '/penerbangan/UJ100')).status, 204);
  assert.equal((await api('DELETE', '/maskapai/M006')).status, 204);
});

test('angka laporan cocok dengan daftar pesanan', async () => {
  const semua = [];
  for (let h = 1, akhir = 1; h <= akhir; h++) {
    const { isi } = await api('GET', `/pemesanan?halaman=${h}`);
    akhir = isi.jumlah_halaman;
    semua.push(...isi.data);
  }
  const { isi: l } = await api('GET', '/laporan');
  const lunas = semua.filter((p) => p.detail_transaksi.status_transaksi === 'Lunas');
  const total = lunas.reduce((a, p) => a + p.tiket.harga_tiket, 0);
  const jumlah = (daftar) => daftar.reduce((a, x) => a + x.pendapatan, 0);
  assert.equal(l.status.Lunas.jumlah, lunas.length);
  assert.deepEqual([l.status.Lunas.nilai, jumlah(l.kelas), jumlah(l.penerbangan), jumlah(l.rute), jumlah(l.maskapai)], Array(5).fill(total));
  assert.equal(l.kursi.terjual, semua.filter((p) => p.tiket.aktif).length);
});
