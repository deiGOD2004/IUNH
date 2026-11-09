// Directorio público y agenda del especialista (apoyo a CU-04 y CU-05).
const express = require('express');
const { query } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');

const router = express.Router();

router.get('/enfoques', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT id, nombre FROM enfoque ORDER BY nombre');
    res.json(rows);
  } catch (err) { next(err); }
});

// Solo se publican especialistas verificados.
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.nombre, s.modalidad, s.tarifa, s.tarifa_social,
              COALESCE(array_agg(e.nombre ORDER BY e.nombre) FILTER (WHERE e.id IS NOT NULL), '{}') AS enfoques
       FROM especialista s JOIN usuario u ON u.id = s.usuario_id
       LEFT JOIN especialista_enfoque se ON se.especialista_id = s.usuario_id
       LEFT JOIN enfoque e ON e.id = se.enfoque_id
       WHERE s.estado_verificacion = 'VERIFICADO' AND u.estado_cuenta = 'ACTIVA'
       GROUP BY u.id, s.usuario_id ORDER BY u.nombre`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/:id/horarios', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT h.id, h.inicio, h.fin, s.zona_horaria
       FROM horario h JOIN especialista s ON s.usuario_id = h.especialista_id
       WHERE h.especialista_id = $1 AND h.estado = 'LIBRE' AND h.inicio > now()
         AND s.estado_verificacion = 'VERIFICADO'
       ORDER BY h.inicio LIMIT 50`,
      [req.params.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// El especialista publica su disponibilidad.
router.post('/yo/horarios', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { inicio, fin } = req.body;
    if (!inicio || !fin) throw new HttpError(400, 'Indica inicio y fin');
    if (new Date(inicio) <= new Date()) throw new HttpError(400, 'El horario debe ser futuro');
    const { rows } = await query(
      'INSERT INTO horario (especialista_id, inicio, fin) VALUES ($1, $2, $3) RETURNING *',
      [req.usuario.id, inicio, fin],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/yo/perfil', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT s.*, u.nombre, u.correo FROM especialista s JOIN usuario u ON u.id = s.usuario_id
       WHERE s.usuario_id = $1`,
      [req.usuario.id],
    );
    const { rows: horarios } = await query(
      'SELECT * FROM horario WHERE especialista_id = $1 AND fin > now() ORDER BY inicio',
      [req.usuario.id],
    );
    res.json({ ...rows[0], horarios });
  } catch (err) { next(err); }
});

module.exports = router;
