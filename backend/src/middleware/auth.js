const jwt = require('jsonwebtoken');
const { HttpError } = require('../errors');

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
    return next();
  } catch {
    return next(new HttpError(401, 'Sesión inválida o expirada'));
  }
}

// RNF-10: acceso restringido por roles.
const requireRol = (...roles) => (req, res, next) =>
  roles.includes(req.usuario?.rol) ? next() : next(new HttpError(403, 'No tienes permiso para esta acción'));

module.exports = { firmar, requireAuth, requireRol };
