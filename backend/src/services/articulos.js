// Reglas del blog (CU-06 Publicar artículo), compartidas por la API y los scripts.
const { HttpError } = require('../errors');

const TITULO_MIN = 5;
const TITULO_MAX = 200; // articulo.titulo varchar(200)
const CONTENIDO_MIN = 50;

function validarArticulo({ titulo, contenido } = {}) {
  const t = typeof titulo === 'string' ? titulo.trim() : '';
  const c = typeof contenido === 'string' ? contenido.trim() : '';
  if (t.length < TITULO_MIN || t.length > TITULO_MAX) {
    throw new HttpError(400, `El título debe tener de ${TITULO_MIN} a ${TITULO_MAX} caracteres`);
  }
  if (c.length < CONTENIDO_MIN) throw new HttpError(400, `El contenido debe tener al menos ${CONTENIDO_MIN} caracteres`);
  return { titulo: t, contenido: c };
}

module.exports = { validarArticulo, TITULO_MIN, TITULO_MAX, CONTENIDO_MIN };
