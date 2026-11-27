// CU-03 Buscar especialistas (directorio con filtros + MotorRecomendacion)
// y agenda del especialista (apoyo a CU-05 Reservar cita).
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { recomendar, coincideModalidad } = require('../services/motorRecomendacion');
const { leerPreferencias, consultarCandidatos, SQL_DISPONIBILIDAD } = require('../services/busqueda');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const {
  recibirFoto, firmaValida, guardarFoto, borrarFoto,
} = require('../services/fotos');

const router = express.Router();

// Solo se publican especialistas verificados.
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.nombre, s.modalidad, s.tarifa, s.tarifa_social, s.foto_url,
              s.cedula_profesional = 'PRUEBA-SIN-CEDULA' AS cuenta_prueba, ${SQL_DISPONIBILIDAD}
       FROM especialista s JOIN usuario u ON u.id = s.usuario_id
       WHERE ${sqlVerificado('s.usuario_id')} AND u.estado_cuenta = 'ACTIVA'
         AND s.cedula_profesional <> 'EDITORIAL-IUHN'
       ORDER BY u.nombre`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// CU-03 Buscar especialistas, según el diagrama de secuencia:
// 1) especialistas verificados, 2) PEE (última evaluación) del paciente,
// 3) MotorRecomendacion.recomendar(evaluacion, filtros), que ordena a los
// candidatos por disponibilidad, 4) lista ordenada o lista vacía.
// Los filtros de modalidad y presupuesto restringen; el motor ordena.
router.get('/buscar', requireAuth, requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const filtros = leerPreferencias({
      modalidad: req.query.modalidad,
      presupuesto_max: req.query.presupuesto_max,
    });
    const { rows: evs } = await query(
      'SELECT id, fecha, nivel_orientativo, riesgo_detectado FROM evaluacion_emocional WHERE paciente_id = $1 ORDER BY fecha DESC, id DESC LIMIT 1',
      [req.usuario.id],
    );
    const evaluacion = evs[0];
    if (!evaluacion) throw new HttpError(409, 'Contesta primero la evaluación para recibir especialistas recomendados');

    const candidatos = (await consultarCandidatos({ query }))
      .filter((e) => coincideModalidad(filtros.modalidad, e.modalidad));
    const resultados = recomendar(filtros, candidatos).map((r) => ({
      especialista_id: r.usuario_id,
      nombre: r.nombre,
      modalidad: r.modalidad,
      tarifa: r.tarifa,
      tarifa_social: r.tarifa_social,
      zona_horaria: r.zona_horaria,
      foto_url: r.foto_url,
      cuenta_prueba: r.cuenta_prueba,
      proximo_horario: r.proximo_horario,
      horarios_libres: r.horarios_libres,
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
       ORDER BY h.inicio LIMIT 200`,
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
      `SELECT s.*, u.nombre, u.correo, s.cedula_profesional = 'PRUEBA-SIN-CEDULA' AS cuenta_prueba,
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

// Perfil público de un especialista verificado (para la página de reserva).
router.get('/:id', async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) throw new HttpError(404, 'Especialista no encontrado');
    const { rows } = await query(
      `SELECT u.id, u.nombre, s.modalidad, s.tarifa, s.tarifa_social, s.foto_url, s.zona_horaria,
              s.cedula_profesional = 'PRUEBA-SIN-CEDULA' AS cuenta_prueba, ${SQL_DISPONIBILIDAD}
       FROM especialista s JOIN usuario u ON u.id = s.usuario_id
       WHERE s.usuario_id = $1 AND ${sqlVerificado('s.usuario_id')} AND u.estado_cuenta = 'ACTIVA'`,
      [req.params.id],
    );
    if (!rows[0]) throw new HttpError(404, 'Especialista no encontrado');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// RF-07: el especialista actualiza modalidad, tarifa y tarifa social.
router.put('/yo/perfil', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { modalidad, tarifa, tarifa_social: tarifaSocial } = req.body;
    if (!['EN_LINEA', 'PRESENCIAL', 'AMBAS'].includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
    if (!(Number(tarifa) >= 0)) throw new HttpError(400, 'Tarifa inválida');
    const { rows } = await query(
      `UPDATE especialista SET modalidad = $1, tarifa = $2, tarifa_social = $3 WHERE usuario_id = $4
       RETURNING modalidad, tarifa, tarifa_social`,
      [modalidad, tarifa, Boolean(tarifaSocial), req.usuario.id],
    );
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// Mejora 4: foto de perfil (multipart/form-data, campo "foto").
router.post('/yo/foto', requireAuth, requireRol('ESPECIALISTA'), recibirFoto, async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, 'Adjunta una foto JPG o PNG');
    if (!firmaValida(req.file.buffer)) throw new HttpError(400, 'El archivo no es una imagen JPG o PNG válida');
    const url = await tx(async (c) => {
      const { rows } = await c.query('SELECT foto_url FROM especialista WHERE usuario_id = $1 FOR UPDATE', [req.usuario.id]);
      const nueva = await guardarFoto(c, req.file);
      await c.query('UPDATE especialista SET foto_url = $1 WHERE usuario_id = $2', [nueva, req.usuario.id]);
      await borrarFoto(c, rows[0]?.foto_url);
      return nueva;
    });
    res.status(201).json({ foto_url: url });
  } catch (err) { next(err); }
});

// El especialista retira un horario libre.
router.delete('/yo/horarios/:id', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { rows } = await query('SELECT especialista_id, estado FROM horario WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'Horario no encontrado');
    if (rows[0].especialista_id !== req.usuario.id) throw new HttpError(403, 'El horario no es tuyo');
    if (rows[0].estado !== 'LIBRE') throw new HttpError(409, 'Solo se retiran horarios libres');
    await query('DELETE FROM horario WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
