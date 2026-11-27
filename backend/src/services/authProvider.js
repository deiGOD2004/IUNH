// Proveedor de autenticación.
//
// supabase (por defecto): las credenciales y los tokens los gestiona Supabase
//   Auth. El backend solo crea usuarios con la service role key y valida el
//   access token de cada petición.
// local: bcrypt + JWT propio. Se usa únicamente en pruebas/CI cuando no hay
//   credenciales de Supabase. No debe usarse en producción.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { HttpError } = require('../errors');
const { getAuthClient, getAdminClient } = require('./supabase');

const RONDAS_BCRYPT = 10;
const usarSupabase = () => (process.env.AUTH_PROVIDER || 'supabase').toLowerCase() !== 'local';
const secretoLocal = () => process.env.JWT_SECRET || 'cambiar-en-produccion';

function errorCreacion(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (error?.code === 'email_exists' || msg.includes('already registered') || msg.includes('already been registered')) {
    return new HttpError(409, 'Ya existe una cuenta con ese correo');
  }
  if (msg.includes('password')) {
    return new HttpError(400, 'La contraseña no cumple los requisitos de seguridad');
  }
  if (msg.includes('email')) return new HttpError(400, 'Correo inválido');
  return new HttpError(500, 'No se pudo crear la cuenta de autenticación');
}

async function crearUsuarioAuth({ correo, contrasena, nombre, rol }) {
  if (!usarSupabase()) {
    return { authId: null, hash: await bcrypt.hash(contrasena, RONDAS_BCRYPT) };
  }
  const { data, error } = await getAdminClient().auth.admin.createUser({
    email: String(correo).toLowerCase(),
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre, rol },
  });
  if (error) throw errorCreacion(error);
  return { authId: data.user.id };
}

async function iniciarSesion({ correo, contrasena }) {
  if (!usarSupabase()) {
    const { rows } = await query('SELECT id, contrasena_hash FROM usuario WHERE correo = lower($1)', [correo]);
    const u = rows[0];
    if (!u?.contrasena_hash || !(await bcrypt.compare(contrasena, u.contrasena_hash))) {
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }
    return {
      accessToken: jwt.sign({ id: u.id }, secretoLocal(), { expiresIn: '8h' }),
      refreshToken: null,
      expiresAt: null,
      usuarioId: u.id,
    };
  }

  const { data, error } = await getAuthClient().auth.signInWithPassword({
    email: String(correo).toLowerCase(),
    password: contrasena,
  });
  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('not confirmed')) {
      throw new HttpError(403, 'Confirma tu correo antes de iniciar sesión');
    }
    // No revelar si el correo existe o la contraseña es incorrecta.
    throw new HttpError(401, 'Correo o contraseña incorrectos');
  }
  return {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at,
    authId: data.user.id,
  };
}

async function verificarToken(token) {
  if (!usarSupabase()) {
    try {
      const payload = jwt.verify(token, secretoLocal());
      return { usuarioId: payload.id };
    } catch {
      throw new HttpError(401, 'Sesión inválida o expirada');
    }
  }
  const { data, error } = await getAuthClient().auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, 'Sesión inválida o expirada');
  return { authId: data.user.id };
}

async function eliminarUsuarioAuth(authId) {
  if (!usarSupabase() || !authId) return;
  await getAdminClient().auth.admin.deleteUser(authId);
}

module.exports = { crearUsuarioAuth, iniciarSesion, verificarToken, eliminarUsuarioAuth };
