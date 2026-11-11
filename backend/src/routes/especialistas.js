// CU-03 Buscar especialistas (directorio con filtros + MotorRecomendacion)
// y agenda del especialista (apoyo a CU-05 Reservar cita).
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { recomendar } = require('../services/motorRecomendacion');
const { leerPreferencias, consultarCandidatos } = require('../services/busqueda');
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

// CU-03 Buscar especialistas, según el diagrama de secuencia:
// 1) especialistas verificados, 2) PEE (última evaluación) del paciente,
// 3) MotorRecomendacion.recomendar(evaluacion, filtros), que calcula la
// afinidad de cada candidato, 4) lista ordenada o lista vacía.
// Los filtros de modalidad y enfoque restringen; el motor ordena.
router.get('/buscar', requireAuth, requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const filtros = leerPreferencias({
      modalidad: req.query.modalidad,
      enfoques: req.query.enfoque,
      presupuesto_max: req.query.presupuesto_max,
    });
    const { rows: evs } = await query(
      'SELECT id, fecha, nivel_orientativo, riesgo_detectado FROM evaluacion_emocional WHERE paciente_id = $1 ORDER BY fecha DESC, id DESC LIMIT 1',
      [req.usuario.id],
    );
    const evaluacion = evs[0];
    if (!evaluacion) throw new HttpError(409, 'Contesta primero la evaluación para recibir especialistas compatibles');

    const candidatos = (await consultarCandidatos({ query }))
      .filter((e) => !filtros.modalidad || e.modalidad === 'AMBAS' || filtros.modalidad === 'AMBAS' || e.modalidad === filtros.modalidad)
      .filter((e) => !filtros.enfoques.length || e.enfoques.some((id) => filtros.enfoques.includes(id)));
    const resultados = recomendar(filtros, candidatos).map((r) => ({
      especialista_id: r.usuario_id,
      nombre: r.nombre,
      modalidad: r.modalidad,
      tarifa: r.tarifa,
      tarifa_social: r.tarifa_social,
      zona_horaria: r.zona_horaria,
      enfoques: r.nombres_enfoques,
      compatibilidad_pct: r.compatibilidad_pct,
      posicion: r.posicion,
    }));
    res.json({
      evaluacion,
      resultados,
      mensaje: resultados.length ? null : 'No se encontraron especialistas con esos filtros',
    });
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
    const inicio = new Date(req.body.inicio);
    const fin = new Date(req.body.fin);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) throw new HttpError(400, 'Indica inicio y fin');
    if (fin <= inicio) throw new HttpError(400, 'El fin debe ser posterior al inicio');
    if (inicio <= new Date()) throw new HttpError(400, 'El horario debe ser futuro');
    const horario = await tx(async (c) => {
      // Serializa las altas del mismo especialista para que dos peticiones no se encimen.
      await c.query('SELECT 1 FROM especialista WHERE usuario_id = $1 FOR UPDATE', [req.usuario.id]);
      const { rowCount } = await c.query(
        'SELECT 1 FROM horario WHERE especialista_id = $1 AND inicio < $3 AND fin > $2',
        [req.usuario.id, inicio, fin],
      );
      if (rowCount) throw new HttpError(409, 'El horario se traslapa con otro existente');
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
