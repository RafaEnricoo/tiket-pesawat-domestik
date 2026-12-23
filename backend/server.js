const app = require('./app');
const { sambungkan, URI } = require('./db');

const PORT = process.env.PORT || 3000;

sambungkan()
  .then(() => {
    // Aplikasi belum punya login, jadi hanya bisa dibuka dari komputer ini.
    app.listen(PORT, '127.0.0.1', (err) => {
      if (err) throw err;
      console.log(`Aplikasi berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error(`Tidak bisa terhubung ke MongoDB di ${URI.replace(/\/\/[^@/]*@/, '//')}\n${err.message}`);
    process.exit(1);
  });
