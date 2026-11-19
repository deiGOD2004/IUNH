// Foto de perfil del especialista (mejora 4): solo JPG o PNG de máximo 2 MB,
// guardada con nombre aleatorio en backend/uploads/fotos y servida en /uploads/fotos.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { HttpError } = require('../errors');

const DIR_FOTOS = process.env.UPLOADS_DIR
  ? path.join(process.env.UPLOADS_DIR, 'fotos')
  : path.join(__dirname, '../../uploads/fotos');
fs.mkdirSync(DIR_FOTOS, { recursive: true });

const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png' };
const MAX_BYTES = 2 * 1024 * 1024;

const subirFoto = multer({
  storage: multer.diskStorage({
    destination: DIR_FOTOS,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + TIPOS[file.mimetype]),
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => (TIPOS[file.mimetype]
    ? cb(null, true)
    : cb(new HttpError(400, 'La foto debe ser JPG o PNG'))),
}).single('foto');

// El tipo declarado por el navegador no basta: se revisa la firma del archivo.
function firmaValida(ruta) {
  const b = Buffer.alloc(8);
  const fd = fs.openSync(ruta, 'r');
  fs.readSync(fd, b, 0, 8, 0);
  fs.closeSync(fd);
  const png = b.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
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

function borrarFoto(url) {
  if (!url || !url.startsWith('/uploads/fotos/')) return;
  const archivo = path.join(DIR_FOTOS, path.basename(url));
  fs.rm(archivo, { force: true }, () => {});
}

module.exports = {
  DIR_FOTOS, recibirFoto, firmaValida, borrarFoto, MAX_BYTES,
};
