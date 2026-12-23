<div align="center">

<img src="frontend/ikon.svg" width="96" alt="">

# Loket Tiket Domestik

**Aplikasi loket tiket pesawat dengan kabin 3D, dibuat dengan MongoDB, Express, dan Three.js.**

[![Tes](https://github.com/RafaEnricoo/tiket-pesawat-domestik/actions/workflows/tes.yml/badge.svg)](https://github.com/RafaEnricoo/tiket-pesawat-domestik/actions/workflows/tes.yml)
![MongoDB](https://img.shields.io/badge/MongoDB-0b7060?logo=mongodb&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20.19%2B-10363d?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-10363d?logo=express&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D-10363d?logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-tanpa%20framework-d93d04?logo=javascript&logoColor=white)

![Pesawat 3D di halaman jual tiket](docs/images/jual.png)

</div>

> **English summary.** A ticket counter app for domestic flights. Staff pick a flight, choose a seat inside an animated 3D cabin, and issue a printable ticket. It is built with MongoDB, Express, Three.js, and plain JavaScript. A unique partial index prevents double-booked seats, departure and arrival times follow each city's time zone, and reports use MongoDB aggregation. It started as an individual project for the *Basis Data II* (Databases II) course at Politeknik Negeri Semarang.

## Daftar isi

- [Fitur](#fitur)
- [Tampilan](#tampilan)
- [Cara menjalankan](#cara-menjalankan)
- [Rancangan database](#rancangan-database)
- [Masalah yang diselesaikan](#masalah-yang-diselesaikan)
- [API](#api)
- [Pengujian](#pengujian)
- [Struktur repo](#struktur-repo)
- [Batasan](#batasan)
- [Pembuat](#pembuat)

## Fitur

- **Pilih kursi di kabin 3D.** Atap pesawat terbuka, kursi kosong berwarna sesuai kelasnya, dan kursi yang terjual sudah diduduki penumpang. Setelah kursi dan penumpang dipilih, tiket terbit dan bisa dicetak.
- **Denah 2D.** Seluruh kabin dalam satu layar, untuk memilih kursi dengan cepat.
- **Langit mengikuti jadwal.** Penerbangan pukul 05.20 berlatar fajar, pukul 17.00 senja, dan pukul 20.05 malam diterangi bulan. Awannya volumetrik dan bergerak ke belakang pesawat.
- **Peta rute 3D.** Jalur penerbangan digambar di atas peta Indonesia. Makin tebal jalurnya, makin banyak tiket yang terjual. Pesawat di setiap jalur memakai warna maskapainya.
- **Empat kelas kabin.** First Class, Bisnis, Premium, dan Ekonomi, masing-masing dengan harga dan fasilitas sendiri.
- **Pesanan.** Cari berdasarkan kode, nama, atau nomor penerbangan. Tandai lunas atau batalkan, dan kursi yang dibatalkan langsung bisa dijual lagi.
- **Data penerbangan, penumpang, dan maskapai.** Bisa ditambah, diubah, dan dihapus, selama data itu belum dipakai pesanan.
- **Laporan.** Pendapatan per penerbangan, kelas, dan maskapai, serta rute paling laris.

## Tampilan

| Kabin 3D | Peta rute |
|---|---|
| ![Memilih kursi di kabin 3D](docs/images/kabin.png) | ![Peta rute penerbangan](docs/images/laporan.png) |

| Senja | Malam |
|---|---|
| ![Penerbangan sore](docs/images/senja.png) | ![Penerbangan malam](docs/images/malam.png) |

| Denah 2D | Tiket |
|---|---|
| ![Denah kursi 2D](docs/images/denah.png) | ![Tiket yang sudah terbit](docs/images/tiket.png) |

| Grafik laporan | Jadwal penerbangan |
|---|---|
| ![Grafik pendapatan](docs/images/grafik.png) | ![Jadwal penerbangan](docs/images/penerbangan.png) |

## Cara menjalankan

Yang dibutuhkan: [Node.js](https://nodejs.org) 20.19 atau lebih baru, dan [MongoDB Community](https://www.mongodb.com/try/download/community) yang sedang berjalan.

```bash
git clone https://github.com/RafaEnricoo/tiket-pesawat-domestik.git
cd tiket-pesawat-domestik
npm install
npm run seed
npm start
```

Buka **http://localhost:3000**.

`npm run seed` mengisi 5 maskapai, 10 penerbangan, 240 penumpang, dan 685 pesanan. Jadwalnya dimulai dari besok, jadi selalu bisa dicoba. Semua nama, maskapai, dan kontaknya fiktif.

Untuk mengulang dari awal, jalankan `npm run seed -- --timpa`. Perintah ini menghapus semua data di database aplikasi.

Alamat MongoDB dan port bisa diubah lewat `MONGODB_URI` dan `PORT`. Contohnya ada di [`.env.example`](.env.example).

## Rancangan database

```mermaid
erDiagram
    maskapai ||--o{ penerbangan : mengoperasikan
    penerbangan ||--o{ tiket : memiliki
    penerbangan ||--o{ pemesanan : dipesan
    penumpang ||--o{ pemesanan : membuat
    tiket ||--|| pemesanan : untuk

    maskapai {
        string id_maskapai UK
        string nama
        string kode_icao UK
        object kontak_info
    }
    penerbangan {
        string id_penerbangan UK
        string id_maskapai
        string kota_asal
        string kota_tujuan
        date tanggal_keberangkatan
        number durasi_penerbangan_menit
        number kapasitas_kursi
        array jenis_tiket
    }
    penumpang {
        string id_penumpang UK
        string nama
        date tanggal_lahir
        string jenis_kelamin
        string nomor_ktp UK
        object kontak
    }
    tiket {
        string id_tiket UK
        string id_penerbangan
        string nomor_kursi
        string kelas_penerbangan
        number harga_tiket
        object fasilitas
        boolean aktif
    }
    pemesanan {
        string id_pemesanan UK
        string id_penumpang
        string id_tiket UK
        string id_penerbangan
        date tanggal_pemesanan
        object detail_transaksi
    }
```

| Cara menyimpan | Dipakai untuk | Alasannya |
|---|---|---|
| **Embedded** | Kontak, fasilitas, harga per kelas, detail pembayaran | Selalu dibaca bersama induknya |
| **Reference** | Penumpang, tiket, penerbangan, maskapai | Dipakai banyak dokumen, jadi cukup diubah di satu tempat |

Harga disimpan lagi di `tiket`, karena tiket yang sudah dibeli tidak boleh ikut berubah saat harga penerbangan naik.

## Masalah yang diselesaikan

### Satu kursi tidak bisa terjual dua kali

Dua loket bisa menjual kursi yang sama pada saat bersamaan. Mengecek kursi kosong sebelum menyimpan tidak cukup, karena keduanya bisa lolos pengecekan. Jadi penjaganya adalah index unik di MongoDB:

```js
TiketSchema.index(
  { id_penerbangan: 1, nomor_kursi: 1 },
  { unique: true, partialFilterExpression: { aktif: true } },
);
```

Index ini hanya berlaku untuk tiket aktif, sehingga kursi dari pesanan yang dibatalkan bisa dijual lagi. Pada pengujian, 20 permintaan bersamaan untuk satu kursi menghasilkan 1 tiket dan 19 penolakan.

### Jam mengikuti zona waktu kota

Penerbangan Jakarta ke Denpasar berangkat pukul 10.00 WIB, terbang 2 jam, dan tiba pukul 13.00 WITA. Waktu disimpan dalam UTC, lalu diubah ke jam setempat di setiap kota. Jam tiba dihitung dari durasi, jadi tidak perlu diisi manual.

### Adegan 3D tetap ringan

- Semua kursi digambar dalam satu perintah lewat `InstancedMesh`. Begitu juga penumpangnya.
- Awan digambar pada kanvas yang lebih kecil dan hanya setiap dua gambar sekali saat kamera hampir diam.
- Pesawat berikutnya dibangun bertahap saat berada di luar layar, supaya kedatangannya tidak tersendat.
- Gambar tajam sampai layar 4K. Kalau komputernya kewalahan, awan diperkecil lebih dulu, baru ketajaman pesawat.
- Denah 2D selalu tersedia, dan dipakai otomatis kalau browser tidak mendukung WebGL. Animasi dimatikan kalau pengaturan sistem meminta gerakan dikurangi.

Pesawat, kursi, dan penumpangnya dibuat dari kode, tanpa file model 3D.

### Harga tidak bisa diubah dari browser

Browser hanya mengirim nomor kursi. Kelas dan harganya ditentukan oleh server.

## API

| Metode | Alamat | Kegunaan |
|---|---|---|
| `GET` | `/api/penerbangan?asal=&tujuan=&tanggal=` | Cari penerbangan beserta sisa kursinya |
| `GET` | `/api/penerbangan/:id/kursi` | Denah kursi dan status terisi |
| `POST` `PUT` `DELETE` | `/api/penerbangan` | Kelola penerbangan |
| `GET` `POST` `PUT` `DELETE` | `/api/penumpang`, `/api/maskapai` | Kelola penumpang dan maskapai |
| `GET` | `/api/pemesanan?cari=&status=&halaman=` | Cari pesanan |
| `POST` | `/api/pemesanan` | Terbitkan tiket |
| `PATCH` | `/api/pemesanan/:id/status` | Tandai lunas atau batalkan |
| `GET` | `/api/laporan` | Ringkasan penjualan |

`PUT` dan `DELETE` memakai ID di akhir alamat, misalnya `/api/penumpang/P0001`.

Contoh menerbitkan tiket:

```bash
curl -X POST http://localhost:3000/api/pemesanan \
  -H "Content-Type: application/json" \
  -d '{"id_penerbangan":"KL400","id_penumpang":"P0001","nomor_kursi":"10A","metode_pembayaran":"Tunai","lunas":true}'
```

## Pengujian

```bash
npm test
```

Ada 11 tes yang dijalankan ke MongoDB asli, di database terpisah yang dihapus setelah selesai. Tes ini mencakup perebutan kursi, zona waktu, pembatalan, penolakan data yang salah, dan kecocokan angka laporan dengan daftar pesanan. GitHub Actions menjalankannya setiap kali ada perubahan di `main`.

## Struktur repo

```text
tiket-pesawat-domestik/
├── .github/workflows/   tes otomatis di GitHub
├── backend/
│   ├── models/       skema dan index setiap koleksi
│   ├── routes/       API
│   ├── test/         tes otomatis
│   ├── kabin.js      denah kursi dan kelas
│   ├── kota.js       kota, kode bandara, dan zona waktu
│   ├── seed.js       data contoh
│   └── server.js
├── frontend/
│   ├── js/
│   │   ├── panggung.js    kamera, cahaya, dan pemilihan kursi 3D
│   │   ├── pesawat3d.js   bentuk pesawat, kabin, dan penumpang
│   │   ├── langit.js      langit dan awan menurut jam
│   │   ├── peta3d.js      peta rute
│   │   ├── liveri.js      warna dan sirip ekor setiap maskapai
│   │   └── ...            satu file untuk setiap halaman
│   ├── vendor/       Three.js
│   ├── index.html
│   └── style.css
└── docs/images/
```

## Batasan

- Belum ada login, jadi server hanya bisa dibuka dari komputer yang menjalankannya.
- Pembayaran dicatat manual, belum terhubung ke layanan pembayaran.
- Denah kursinya dibuat dari kapasitas, bukan dari tipe pesawat tertentu.

## Pembuat

Tugas besar individu mata kuliah Basis Data II, yang kemudian dikembangkan lagi.

| | |
|---|---|
| **Nama** | Muhammad Rafa Enrico |
| **Program studi** | D4 Teknologi Rekayasa Komputer, Politeknik Negeri Semarang |
| **GitHub** | [@RafaEnricoo](https://github.com/RafaEnricoo) |
| **LinkedIn** | [muhammad-rafa-enrico](https://www.linkedin.com/in/muhammad-rafa-enrico) |

Font [Archivo](https://github.com/Omnibus-Type/Archivo) memakai lisensi SIL Open Font License. [Three.js](https://threejs.org) memakai lisensi MIT. Peta dibuat dari data [Natural Earth](https://www.naturalearthdata.com) (domain publik).
