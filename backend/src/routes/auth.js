// CU-01 Registrarse e iniciar sesión.
// Las credenciales viven en Supabase Auth; la tabla usuario guarda el perfil,
// el rol y el vínculo auth_user_id. El registro crea ambos lados y el login
// devuelve el access token de Supabase más el perfil de la base de datos.
const express = require('express');
const { query, tx, SQL_ROL } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth } = require('../middleware/auth');
const {
  crearUsuarioAuth, iniciarSesion, eliminarUsuarioAuth,
} = require('../services/authProvider');

const router = express.Router();
const VERSION_AVISO = '1.0';

const correoValido = (c) => typeof c === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

function validarCuenta({ nombre, correo, contrasena }) {
  if (!nombre || !String(nombre).trim()) throw new HttpError(400, 'El nombre es obligatorio');
  if (!correoValido(correo)) throw new HttpError(400, 'Correo inválido');
  if (typeof contrasena !== 'string' || contrasena.length < 8) {
    throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres');
  }
}

function edad(fechaNacimiento) {
  const f = new Date(fechaNacimiento);
  if (Number.isNaN(f.getTime())) return null;
  const hoy = new Date();
  let e = hoy.getFullYear() - f.getFullYear();
  const m = hoy.getMonth() - f.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < f.getDate())) e -= 1;
  return e;
}

async function insertarUsuario(client, { nombre, correo, authId, hash }, rol) {
  const { rows } = await client.query(
    `INSERT INTO usuario (nombre, correo, contrasena_hash, auth_user_id, fecha_registro, estado_cuenta)
     VALUES ($1, lower($2), $3, $4, now(), 'ACTIVA') RETURNING id, nombre, correo`,
    [String(nombre).trim(), correo, hash || null, authId || null],
  );
  return { ...rows[0], rol };
}

function respuestaSesion(sesion, usuario) {
  return {
    token: sesion.accessToken,
    refresh_token: sesion.refreshToken,
    expires_at: sesion.expiresAt,
    usuario,
  };
}

function traducirError(err) {
  if (err.code === '23505' && err.constraint === 'usuario_correo_key') {
    return new HttpError(409, 'Ya existe una cuenta con ese correo');
  }
  if (err.code === '23505' && err.constraint === 'especialista_cedula_profesional_key') {
    return new HttpError(409, 'Esa cédula ya está registrada');
  }
  return err;
}

router.get('/aviso-privacidad', (req, res) => {
  res.json({
    version: VERSION_AVISO,
    texto: 'IUHN trata tus respuestas de evaluación como datos personales sensibles de salud. '
      + 'Solo tú y el especialista verificado que elijas pueden consultarlas. '
      + 'Puedes revocar tu consentimiento en cualquier momento.',
  });
});

router.post('/registro/paciente', async (req, res, next) => {
  try {
    const { fecha_nacimiento: fechaNacimiento, acepta_consentimiento: acepta } = req.body;
    validarCuenta(req.body);
    const e = edad(fechaNacimiento);
    if (e === null) throw new HttpError(400, 'Fecha de nacimiento inválida');
    if (e < 18) throw new HttpError(400, 'IUHN es para personas mayores de edad');
    if (acepta !== true) {
      throw new HttpError(400, 'Debes aceptar el aviso de privacidad para tratar tus datos de salud');
    }

    const auth = await crearUsuarioAuth({ ...req.body, rol: 'PACIENTE' });
    let usuario;
    try {
      usuario = await tx(async (c) => {
        const u = await insertarUsuario(c, { ...req.body, ...auth }, 'PACIENTE');
        await c.query('INSERT INTO paciente (usuario_id, fecha_nacimiento) VALUES ($1, $2)', [u.id, fechaNacimiento]);
        await c.query(
          'INSERT INTO consentimiento_datos_salud (paciente_id, fecha_otorgado, version, vigente) VALUES ($1, now(), $2, true)',
          [u.id, VERSION_AVISO],
        );
        return u;
      });
    } catch (err) {
      // Si el perfil no se pudo guardar, no dejamos una cuenta huérfana en Auth.
      if (auth.authId) await eliminarUsuarioAuth(auth.authId).catch(() => {});
      throw err;
    }

    const sesion = await iniciarSesion({ correo: req.body.correo, contrasena: req.body.contrasena });
    res.status(201).json(respuestaSesion(sesion, usuario));
  } catch (err) {
    return next(traducirError(err));
  }
});

router.post('/registro/especialista', async (req, res, next) => {
  try {
    validarCuenta(req.body);
    const {
      cedula_profesional: cedula, modalidad, tarifa, tarifa_social: tarifaSocial, enfoques,
    } = req.body;
    if (!cedula || !/^\d{7,8}$/.test(String(cedula))) throw new HttpError(400, 'La cédula debe tener 7 u 8 dígitos');
    if (!['EN_LINEA', 'PRESENCIAL', 'AMBAS'].includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
    if (!(Number(tarifa) >= 0)) throw new HttpError(400, 'Tarifa inválida');
    if (!Array.isArray(enfoques) || enfoques.length === 0) throw new HttpError(400, 'Selecciona al menos un enfoque');
    const idsEnfoque = [...new Set(enfoques.map(Number))];
    if (idsEnfoque.some((n) => !Number.isInteger(n))) throw new HttpError(400, 'Enfoque inválido');

    const auth = await crearUsuarioAuth({ ...req.body, rol: 'ESPECIALISTA' });
    let usuario;
    try {
      usuario = await tx(async (c) => {
        const u = await insertarUsuario(c, { ...req.body, ...auth }, 'ESPECIALISTA');
        await c.query(
          `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, tarifa, tarifa_social, zona_horaria)
           VALUES ($1, $2, $3, $4, $5, 'America/Mexico_City')`,
          [u.id, String(cedula), modalidad, tarifa, Boolean(tarifaSocial)],
        );
        for (const enfoqueId of idsEnfoque) {
          await c.query('INSERT INTO especialista_enfoque (especialista_id, enfoque_id) VALUES ($1, $2)', [u.id, enfoqueId]);
        }
        return u;
      });
    } catch (err) {
      if (auth.authId) await eliminarUsuarioAuth(auth.authId).catch(() => {});
      throw err;
    }

    const sesion = await iniciarSesion({ correo: req.body.correo, contrasena: req.body.contrasena });
    res.status(201).json(respuestaSesion(sesion, usuario));
  } catch (err) {
    return next(traducirError(err));
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { correo, contrasena } = req.body;
    if (!correoValido(correo)) throw new HttpError(400, 'Correo inválido');
    if (typeof contrasena !== 'string' || !contrasena) throw new HttpError(400, 'La contraseña es obligatoria');

    const sesion = await iniciarSesion({ correo, contrasena });
    const columna = sesion.authId ? 'u.auth_user_id' : 'u.id';
    const valor = sesion.authId || sesion.usuarioId;
    const { rows } = await query(
      `SELECT u.id, u.nombre, u.correo, u.estado_cuenta, ${SQL_ROL} AS rol
       FROM usuario u WHERE ${columna} = $1`,
      [valor],
    );
    const u = rows[0];
    if (!u) throw new HttpError(401, 'Correo o contraseña incorrectos');
    if (u.estado_cuenta !== 'ACTIVA') throw new HttpError(403, 'Tu cuenta está suspendida o bloqueada');

    res.json(respuestaSesion(sesion, {
      id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol,
    }));
  } catch (err) {
    return next(err);
  }
});

router.get('/yo', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.nombre, u.correo, ${SQL_ROL} AS rol FROM usuario u WHERE u.id = $1`,
      [req.usuario.id],
    );
    if (!rows[0]) throw new HttpError(404, 'Usuario no encontrado');
    res.json(rows[0]);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
