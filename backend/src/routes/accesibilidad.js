// Preferencias de accesibilidad del usuario con sesión (migración 009).
// El frontend también las guarda en localStorage; aquí se sincronizan entre dispositivos.
const express = require('express');
const { query } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Valores permitidos por opción. Solo se guardan estas claves.
const OPCIONES = {
  tema: ['claro', 'oscuro', 'auto'],
  tamano: [100, 115, 130, 150],
  altoContraste: [true, false],
  dislexia: [true, false],
  reducirMovimiento: [true, false],
  resaltarEnlaces: [true, false],
  cursorGrande: [true, false],
  guiaLectura: [true, false],
  modoCalma: [true, false],
};

function validar(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Preferencias inválidas');
  const limpio = {};
  for (const [clave, valores] of Object.entries(OPCIONES)) {
    if (body[clave] === undefined) continue;
    if (!valores.includes(body[clave])) throw new HttpError(400, `Valor inválido para ${clave}`);
    limpio[clave] = body[clave];
  }
  return limpio;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query('SELECT preferencias FROM preferencia_accesibilidad WHERE usuario_id = $1', [req.usuario.id]);
    res.json(rows[0]?.preferencias || null);
  } catch (err) { next(err); }
});

router.put('/', requireAuth, async (req, res, next) => {
  try {
    const prefs = validar(req.body);
    const { rows } = await query(
      `INSERT INTO preferencia_accesibilidad (usuario_id, preferencias, fecha_actualizacion)
       VALUES ($1, $2, now())
       ON CONFLICT (usuario_id) DO UPDATE SET preferencias = EXCLUDED.preferencias, fecha_actualizacion = now()
       RETURNING preferencias`,
      [req.usuario.id, JSON.stringify(prefs)],
    );
    res.json(rows[0].preferencias);
  } catch (err) { next(err); }
});

module.exports = router;
module.exports.validar = validar;
