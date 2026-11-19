// Foto de perfil del especialista (mejora 4): solo JPG o PNG de máximo 2 MB.
// Se guarda en la tabla foto_archivo (no en disco: en Render el disco es efímero)
// con nombre aleatorio y se sirve en /uploads/fotos/<nombre>.
const crypto = require('crypto');
const multer = require('multer');
const { HttpError } = require('../errors');
const { query } = require('../db');

const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png' };
const MAX_BYTES = 2 * 1024 * 1024;

const subirFoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => (TIPOS[file.mimetype]
    ? cb(null, true)
    : cb(new HttpError(400, 'La foto debe ser JPG o PNG'))),
}).single('foto');

// El tipo declarado por el navegador no basta: se revisa la firma del archivo.
function firmaValida(b) {
  if (!b || b.length < 8) return false;
  const png = b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  return png || jpg;
}

// Envuelve multer para devolver errores como HttpError.
const recibirFoto = (req, res, next) => subirFoto(req, res, (err) => {
  if (!err) return next();
  if (err instanceof HttpError) return next(err);
  if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, 'La foto no debe pasar de 2 MB'));
  return next(new HttpError(400, 'No se pudo recibir la foto'));
});

// Guarda el archivo y devuelve su ruta pública.
async function guardarFoto(db, file) {
  const nombre = crypto.randomBytes(16).toString('hex') + TIPOS[file.mimetype];
  await db.query('INSERT INTO foto_archivo (nombre, tipo, datos) VALUES ($1, $2, $3)', [nombre, file.mimetype, file.buffer]);
  return `/uploads/fotos/${nombre}`;
}

async function borrarFoto(db, url) {
  if (!url || !url.startsWith('/uploads/fotos/')) return;
  await db.query('DELETE FROM foto_archivo WHERE nombre = $1', [url.slice('/uploads/fotos/'.length)]);
}

// GET /uploads/fotos/:nombre (pública: el nombre es aleatorio).
async function servirFoto(req, res, next) {
  try {
    const { rows } = await query('SELECT tipo, datos FROM foto_archivo WHERE nombre = $1', [req.params.nombre]);
    if (!rows[0]) return res.status(404).json({ error: 'Foto no encontrada' });
    res.set('Content-Type', rows[0].tipo);
    res.set('Cache-Control', 'public, max-age=86400, immutable');
    return res.send(rows[0].datos);
  } catch (err) { return next(err); }
}

module.exports = {
  recibirFoto, firmaValida, guardarFoto, borrarFoto, servirFoto, MAX_BYTES,
};
