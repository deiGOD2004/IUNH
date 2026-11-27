// CU-01 Registrar paciente (con consentimiento expreso) e iniciar sesión.
// También registra al especialista, que es el inicio de CU-04.
// Las credenciales viven en Supabase Auth (AUTH_PROVIDER=supabase); la tabla
// usuario guarda el perfil, el rol y el vínculo auth_user_id. En pruebas/CI
// (AUTH_PROVIDER=local) se usa bcrypt + JWT propio.
const express = require('express');
const { query, tx, SQL_ROL } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarCorreo } = require('../services/correo');
const { crearUsuarioAuth, iniciarSesion, eliminarUsuarioAuth } = require('../services/authProvider');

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

// Crea la cuenta en Auth y luego el perfil en la BD. Si el perfil falla,
// se borra la cuenta de Auth para no dejarla huérfana.
async function registrar(datos, rol, crearPerfil) {
  // Validar duplicados antes de tocar Auth.
  const { rowCount } = await query('SELECT 1 FROM usuario WHERE correo = lower($1)', [datos.correo]);
  if (rowCount) throw new HttpError(409, 'Ya existe una cuenta con ese correo');
  const auth = await crearUsuarioAuth({ ...datos, rol });
  try {
    return await tx(async (c) => {
      const u = await insertarUsuario(c, { ...datos, ...auth }, rol);
      await crearPerfil(c, u);
      return u;
    });
  } catch (err) {
    if (auth.authId) await eliminarUsuarioAuth(auth.authId).catch(() => {});
    throw err;
  }
}

function respuestaSesion(sesion, usuario) {
  return {
    token: sesion.accessToken,
    refresh_token: sesion.refreshToken,
    expires_at: sesion.expiresAt,
    usuario,
  };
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
    const usuario = await registrar(req.body, 'PACIENTE', async (c, u) => {
      await c.query('INSERT INTO paciente (usuario_id, fecha_nacimiento) VALUES ($1, $2)', [u.id, fechaNacimiento]);
      await c.query(
        'INSERT INTO consentimiento_datos_salud (paciente_id, fecha_otorgado, version, vigente) VALUES ($1, now(), $2, true)',
        [u.id, VERSION_AVISO],
      );
    });
    // RF-01: confirmación de registro por correo (después del COMMIT).
    await enviarCorreo(usuario.correo, 'IUHN · Bienvenida', `Hola, ${usuario.nombre}. Tu cuenta de paciente quedó creada.`);
    const sesion = await iniciarSesion({ correo: req.body.correo, contrasena: req.body.contrasena });
    res.status(201).json(respuestaSesion(sesion, usuario));
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'usuario_correo_key') {
      return next(new HttpError(409, 'Ya existe una cuenta con ese correo'));
    }
    return next(err);
  }
});

router.post('/registro/especialista', async (req, res, next) => {
  try {
    validarCuenta(req.body);
    const {
      cedula_profesional: cedula, modalidad, tarifa, tarifa_social: tarifaSocial,
    } = req.body;
    if (!cedula || !/^\d{7,8}$/.test(String(cedula))) throw new HttpError(400, 'La cédula debe tener 7 u 8 dígitos');
    if (!['EN_LINEA', 'PRESENCIAL', 'AMBAS'].includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
    if (!(Number(tarifa) >= 0)) throw new HttpError(400, 'Tarifa inválida');

    const { rowCount: cedulaUsada } = await query('SELECT 1 FROM especialista WHERE cedula_profesional = $1', [String(cedula)]);
    if (cedulaUsada) throw new HttpError(409, 'Esa cédula ya está registrada');

    const usuario = await registrar(req.body, 'ESPECIALISTA', async (c, u) => {
      await c.query(
        `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, tarifa, tarifa_social, zona_horaria)
         VALUES ($1, $2, $3, $4, $5, 'America/Mexico_City')`,
        [u.id, String(cedula), modalidad, tarifa, Boolean(tarifaSocial)],
      );
    });
    await enviarCorreo(usuario.correo, 'IUHN · Bienvenida',
      `Hola, ${usuario.nombre}. Tu cuenta quedó creada. Envía tu solicitud de verificación de cédula desde tu panel.`);
    const sesion = await iniciarSesion({ correo: req.body.correo, contrasena: req.body.contrasena });
    res.status(201).json(respuestaSesion(sesion, usuario));
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'usuario_correo_key') {
      return next(new HttpError(409, 'Ya existe una cuenta con ese correo'));
    }
    if (err.code === '23505' && err.constraint === 'especialista_cedula_profesional_key') {
      return next(new HttpError(409, 'Esa cédula ya está registrada'));
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { correo, contrasena } = req.body;
    if (!correoValido(correo) || typeof contrasena !== 'string' || !contrasena) {
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }
    const sesion = await iniciarSesion({ correo, contrasena });
    const columna = sesion.authId ? 'u.auth_user_id' : 'u.id';
    const { rows } = await query(
      `SELECT u.id, u.nombre, u.correo, u.estado_cuenta, ${SQL_ROL} AS rol
       FROM usuario u WHERE ${columna} = $1`,
      [sesion.authId || sesion.usuarioId],
    );
    const u = rows[0];
    if (!u) throw new HttpError(401, 'Correo o contraseña incorrectos');
    if (u.estado_cuenta !== 'ACTIVA') throw new HttpError(403, 'Tu cuenta está suspendida o bloqueada');
    res.json(respuestaSesion(sesion, { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol }));
  } catch (err) { next(err); }
});

router.get('/yo', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT u.id, u.nombre, u.correo, ${SQL_ROL} AS rol FROM usuario u WHERE u.id = $1`, [req.usuario.id]);
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// Consentimiento de datos de salud: consultar, revocar y volver a otorgar (LFPDPPP).
router.get('/consentimiento', requireAuth, requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id, fecha_otorgado, version, vigente FROM consentimiento_datos_salud WHERE paciente_id = $1 ORDER BY fecha_otorgado DESC, id DESC',
      [req.usuario.id],
    );
    res.json({ vigente: rows.some((r) => r.vigente), historial: rows });
  } catch (err) { next(err); }
});

router.post('/consentimiento/revocar', requireAuth, requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const { rowCount } = await query(
      'UPDATE consentimiento_datos_salud SET vigente = false WHERE paciente_id = $1 AND vigente',
      [req.usuario.id],
    );
    if (!rowCount) throw new HttpError(409, 'No tienes un consentimiento vigente');
    res.json({ vigente: false });
  } catch (err) { next(err); }
});

router.post('/consentimiento', requireAuth, requireRol('PACIENTE'), async (req, res, next) => {
  try {
    if (req.body.acepta_consentimiento !== true) throw new HttpError(400, 'Debes aceptar el aviso de privacidad');
    await tx(async (c) => {
      await c.query('UPDATE consentimiento_datos_salud SET vigente = false WHERE paciente_id = $1', [req.usuario.id]);
      await c.query(
        'INSERT INTO consentimiento_datos_salud (paciente_id, fecha_otorgado, version, vigente) VALUES ($1, now(), $2, true)',
        [req.usuario.id, VERSION_AVISO],
      );
    });
    res.status(201).json({ vigente: true });
  } catch (err) { next(err); }
});

module.exports = router;
