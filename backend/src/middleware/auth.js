const jwt = require('jsonwebtoken');
const { HttpError } = require('../errors');
const { query } = require('../db');

const SECRET = () => process.env.JWT_SECRET || 'cambiar-en-produccion';

function firmar(usuario) {
  return jwt.sign({ id: usuario.id, rol: usuario.rol }, SECRET(), { expiresIn: '8h' });
}

function requireAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Sesión requerida'));
  try {
    req.usuario = jwt.verify(token, SECRET());
  } catch {
    return next(new HttpError(401, 'Sesión inválida o expirada'));
  }
  // CU-07: una cuenta suspendida o bloqueada pierde el acceso aunque su token siga vigente.
  return query('SELECT estado_cuenta FROM usuario WHERE id = $1', [req.usuario.id])
    .then(({ rows }) => {
      if (!rows[0]) return next(new HttpError(401, 'Sesión inválida o expirada'));
      if (rows[0].estado_cuenta !== 'ACTIVA') return next(new HttpError(403, 'Tu cuenta está suspendida o bloqueada'));
      return next();
    })
    .catch(next);
}

// RNF-10: acceso restringido por roles.
const requireRol = (...roles) => (req, res, next) =>
  roles.includes(req.usuario?.rol) ? next() : next(new HttpError(403, 'No tienes permiso para esta acción'));

module.exports = { firmar, requireAuth, requireRol };
