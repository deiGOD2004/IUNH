const { query, SQL_ROL } = require('../db');
const { HttpError } = require('../errors');
const { verificarToken } = require('../services/authProvider');

// Valida el access token de Supabase (o el JWT local en pruebas) y, sobre todo,
// vuelve a consultar la base de datos en cada petición: la cuenta debe existir,
// estar ACTIVA y su rol se deduce de las tablas de subtipo, no del token.
async function requireAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Sesión requerida'));
  try {
    const ident = await verificarToken(token);
    const columna = ident.authId ? 'u.auth_user_id' : 'u.id';
    const valor = ident.authId || ident.usuarioId;
    const { rows } = await query(
      `SELECT u.id, u.nombre, u.correo, u.estado_cuenta, ${SQL_ROL} AS rol
       FROM usuario u WHERE ${columna} = $1`,
      [valor],
    );
    const u = rows[0];
    if (!u) return next(new HttpError(401, 'La cuenta no existe en la base de datos'));
    if (u.estado_cuenta !== 'ACTIVA') {
      return next(new HttpError(403, 'Tu cuenta está suspendida o bloqueada'));
    }
    req.usuario = { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol };
    return next();
  } catch (err) {
    // Los errores de token ya vienen como HttpError. Cualquier otro es de
    // infraestructura (BD/Supabase) y debe llegar al manejador global.
    return next(err);
  }
}

// RNF-10: acceso restringido por roles.
const requireRol = (...roles) => (req, res, next) =>
  roles.includes(req.usuario?.rol) ? next() : next(new HttpError(403, 'No tienes permiso para esta acción'));

module.exports = { requireAuth, requireRol };
