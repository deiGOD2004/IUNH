// Directorio público y agenda del especialista (apoyo a CU-04 y CU-05).
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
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
       WHERE ${sqlVerificado('s.usuario_id')} AND u.estado_cuenta = 'ACTIVA'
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
         AND ${sqlVerificado('s.usuario_id')}
       ORDER BY h.inicio LIMIT 50`,
      [req.params.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// El especialista publica su disponibilidad. La API valida rango y traslapes.
router.post('/yo/horarios', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    // Recibimos strings ISO con offset: "2026-12-02T08:00:00-06:00"
    const inicio = req.body.inicio;
    const fin = req.body.fin;
    
    if (!inicio || !fin) throw new HttpError(400, 'Indica inicio y fin');
    
    // Validar que sea futuro
    if (new Date(inicio) <= new Date()) throw new HttpError(400, 'El horario debe ser futuro');
    if (new Date(fin) <= new Date(inicio)) throw new HttpError(400, 'El fin debe ser posterior al inicio');

    const horario = await tx(async (c) => {
      await c.query('SELECT 1 FROM especialista WHERE usuario_id = $1 FOR UPDATE', [req.usuario.id]);
      
      const { rowCount } = await c.query(
        'SELECT 1 FROM horario WHERE especialista_id = $1 AND inicio < $3 AND fin > $2',
        [req.usuario.id, inicio, fin],
      );
      if (rowCount) throw new HttpError(409, 'El horario se traslapa con otro existente');
      
      // Insertar directamente. PostgreSQL (con TIMESTAMPTZ) convertirá a UTC automáticamente.
      const { rows } = await c.query(
        "INSERT INTO horario (especialista_id, inicio, fin, estado) VALUES ($1, $2, $3, 'LIBRE') RETURNING *",
        [req.usuario.id, inicio, fin],
      );
      return rows[0];
    });
    res.status(201).json(horario);
  } catch (err) { next(err); }
});

router.get('/yo/perfil', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    // Estado de verificación = el de la solicitud más reciente (PENDIENTE si no hay).
    const { rows } = await query(
      `SELECT s.*, u.nombre, u.correo,
              CASE WHEN ${sqlVerificado('s.usuario_id')} THEN 'VERIFICADO'
                   ELSE COALESCE((SELECT sv.estado::text FROM solicitud_verificacion sv
                                  WHERE sv.especialista_id = s.usuario_id ORDER BY sv.fecha DESC, sv.id DESC LIMIT 1), 'PENDIENTE')
              END AS estado_verificacion
       FROM especialista s JOIN usuario u ON u.id = s.usuario_id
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
