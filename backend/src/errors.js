class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// Traduce errores de PostgreSQL a respuestas HTTP claras.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }
  if (err.code === '23505') return res.status(409).json({ error: 'El registro ya existe', detalle: err.constraint });
  if (err.code === '23P01') return res.status(409).json({ error: 'El horario se traslapa con otro existente' });
  if (err.code === '23514') return res.status(400).json({ error: 'Dato fuera de rango', detalle: err.constraint });
  if (err.code === '23503') return res.status(400).json({ error: 'Referencia inválida', detalle: err.constraint });
  if (err.code === '22P02' || err.code === '22007' || err.code === '22008') return res.status(400).json({ error: 'Formato de dato inválido' });
  console.error(err);
  return res.status(500).json({ error: 'Error interno' });
}

module.exports = { HttpError, errorHandler };
