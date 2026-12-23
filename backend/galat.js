/** Kesalahan yang pesannya aman ditampilkan ke pengguna. */
class Galat extends Error {
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}

// Express mengenali penangan error dari jumlah parameternya, jadi `next` harus tetap ada.
function tanganiGalat(err, req, res, next) {
  if (err instanceof Galat) return res.status(err.status).json({ error: err.message });
  if (err.name === 'ValidationError') {
    const pesan = Object.values(err.errors).map((e) => (e.name === 'CastError' ? `Isi ${e.path} tidak sesuai` : e.message));
    return res.status(400).json({ error: pesan.join('. ') });
  }
  if (err.code === 11000) {
    const [field, nilai] = Object.entries(err.keyValue)[0];
    return res.status(409).json({ error: `${field} "${nilai}" sudah dipakai` });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Format JSON tidak valid' });
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan di server' });
}

module.exports = { Galat, tanganiGalat };
