// CU-01 Registrarse e iniciar sesión (paciente con consentimiento expreso).
// También registra al especialista, que es el inicio de CU-03.
const express = require('express');
const bcrypt = require('bcryptjs');
const { query, tx } = require('../db');
const { HttpError } = require('../errors');
const { firmar, requireAuth } = require('../middleware/auth');

const router = express.Router();
const VERSION_AVISO = '1.0';
const RONDAS_BCRYPT = 10; // RNF-03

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

async function crearUsuario(client, { nombre, correo, contrasena }, rol) {
  const hash = await bcrypt.hash(contrasena, RONDAS_BCRYPT);
  const { rows } = await client.query(
    `INSERT INTO usuario (nombre, correo, contrasena_hash, rol)
     VALUES ($1, lower($2), $3, $4) RETURNING id, nombre, correo, rol`,
    [nombre.trim(), correo, hash, rol],
  );
  return rows[0];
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
    const usuario = await tx(async (c) => {
      const u = await crearUsuario(c, req.body, 'PACIENTE');
      await c.query('INSERT INTO paciente (usuario_id, fecha_nacimiento) VALUES ($1, $2)', [u.id, fechaNacimiento]);
      await c.query(
        'INSERT INTO consentimiento_datos_salud (paciente_id, version) VALUES ($1, $2)',
        [u.id, VERSION_AVISO],
      );
      return u;
    });
    res.status(201).json({ token: firmar(usuario), usuario });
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
      cedula_profesional: cedula, modalidad, direccion, tarifa, tarifa_social: tarifaSocial, enfoques,
    } = req.body;
    if (!cedula || !/^\d{7,8}$/.test(String(cedula))) throw new HttpError(400, 'La cédula debe tener 7 u 8 dígitos');
    if (!['EN_LINEA', 'PRESENCIAL', 'AMBAS'].includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
    if (modalidad !== 'EN_LINEA' && !direccion) throw new HttpError(400, 'La dirección es obligatoria para atención presencial');
    if (!(Number(tarifa) >= 0)) throw new HttpError(400, 'Tarifa inválida');
    if (!Array.isArray(enfoques) || enfoques.length === 0) throw new HttpError(400, 'Selecciona al menos un enfoque');

    const usuario = await tx(async (c) => {
      const u = await crearUsuario(c, req.body, 'ESPECIALISTA');
      await c.query(
        `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, direccion, tarifa, tarifa_social)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [u.id, String(cedula), modalidad, direccion || null, tarifa, Boolean(tarifaSocial)],
      );
      for (const enfoqueId of enfoques) {
        await c.query('INSERT INTO especialista_enfoque (especialista_id, enfoque_id) VALUES ($1, $2)', [u.id, enfoqueId]);
      }
      return u;
    });
    res.status(201).json({ token: firmar(usuario), usuario });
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
    const { rows } = await query(
      'SELECT id, nombre, correo, rol, contrasena_hash, estado_cuenta FROM usuario WHERE correo = lower($1)',
      [correo || ''],
    );
    const u = rows[0];
    if (!u || !(await bcrypt.compare(contrasena || '', u.contrasena_hash))) {
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }
    if (u.estado_cuenta !== 'ACTIVA') throw new HttpError(403, 'Tu cuenta está suspendida o bloqueada');
    const usuario = { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol };
    res.json({ token: firmar(usuario), usuario });
  } catch (err) { next(err); }
});

router.get('/yo', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query('SELECT id, nombre, correo, rol FROM usuario WHERE id = $1', [req.usuario.id]);
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
