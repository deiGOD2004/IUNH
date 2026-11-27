// CU-07 Gestionar reportes (RF-12): un paciente o especialista reporta a otro
// usuario con quien tuvo una cita; el administrador revisa, resuelve y, si
// procede, sanciona (suspende o bloquea la cuenta). También lista anomalías.
const express = require('express');
const { query, tx, SQL_ROL } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarCorreo } = require('../services/correo');
const { notificar } = require('../services/notificaciones');

const router = express.Router();
router.use(requireAuth);

const SANCIONES = { NINGUNA: null, SUSPENDIDA: 'SUSPENDIDA', BLOQUEADA: 'BLOQUEADA' };

router.post('/', requireRol('PACIENTE', 'ESPECIALISTA'), async (req, res, next) => {
  try {
    const reportadoId = Number(req.body.reportado_id);
    const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
    if (!Number.isInteger(reportadoId)) throw new HttpError(400, 'reportado_id inválido');
    if (reportadoId === req.usuario.id) throw new HttpError(400, 'No puedes reportarte a ti mismo');
    if (motivo.length < 10 || motivo.length > 1000) throw new HttpError(400, 'Describe el motivo en 10 a 1000 caracteres');
    const { rowCount: existe } = await query('SELECT 1 FROM usuario WHERE id = $1', [reportadoId]);
    if (!existe) throw new HttpError(404, 'Usuario no encontrado');
    // Solo se reporta a alguien con quien se compartió una cita (evita reportes masivos).
    const { rowCount: relacion } = await query(
      `SELECT 1 FROM cita WHERE (paciente_id = $1 AND especialista_id = $2)
                            OR (paciente_id = $2 AND especialista_id = $1)`,
      [req.usuario.id, reportadoId],
    );
    if (!relacion) throw new HttpError(403, 'Solo puedes reportar a alguien con quien tuviste una cita');
    const { rowCount: abierto } = await query(
      "SELECT 1 FROM reporte WHERE reportante_id = $1 AND reportado_id = $2 AND estado <> 'CERRADO'",
      [req.usuario.id, reportadoId],
    );
    if (abierto) throw new HttpError(409, 'Ya tienes un reporte abierto sobre esta persona');
    const { rows } = await query(
      `INSERT INTO reporte (reportante_id, reportado_id, motivo, estado, fecha)
       VALUES ($1, $2, $3, 'ABIERTO', now()) RETURNING *`,
      [req.usuario.id, reportadoId, motivo],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/mios', requireRol('PACIENTE', 'ESPECIALISTA'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.id, r.motivo, r.estado, r.fecha, r.resolucion, u.nombre AS reportado
       FROM reporte r JOIN usuario u ON u.id = r.reportado_id
       WHERE r.reportante_id = $1 ORDER BY r.fecha DESC`,
      [req.usuario.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/admin', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const estado = req.query.estado || null;
    const { rows } = await query(
      `SELECT r.*, ur.nombre AS reportante, ud.nombre AS reportado, ud.correo AS correo_reportado,
              ud.estado_cuenta AS estado_cuenta_reportado,
              (SELECT ${SQL_ROL} FROM usuario u WHERE u.id = ud.id) AS rol_reportado,
              (SELECT count(*)::int FROM reporte r2 WHERE r2.reportado_id = r.reportado_id) AS total_reportes
       FROM reporte r JOIN usuario ur ON ur.id = r.reportante_id JOIN usuario ud ON ud.id = r.reportado_id
       WHERE ($1::estado_reporte_t IS NULL OR r.estado = $1)
       ORDER BY (r.estado = 'CERRADO'), r.fecha`,
      [estado],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Anomalías: usuarios con 3 o más cancelaciones en los últimos 30 días.
router.get('/admin/anomalias', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.nombre, u.estado_cuenta, x.cancelaciones
       FROM (SELECT uid, count(*)::int AS cancelaciones FROM (
               SELECT c.paciente_id AS uid FROM cita c JOIN horario h ON h.id = c.horario_id
               WHERE c.estado = 'CANCELADA' AND c.fecha_creacion > now() - interval '30 days'
               UNION ALL
               SELECT c.especialista_id FROM cita c JOIN horario h ON h.id = c.horario_id
               WHERE c.estado = 'CANCELADA' AND c.fecha_creacion > now() - interval '30 days') t
             GROUP BY uid HAVING count(*) >= 3) x
       JOIN usuario u ON u.id = x.uid ORDER BY x.cancelaciones DESC`,
    );
    res.json(rows.map((r) => ({ ...r, tipo: 'CANCELACIONES_FRECUENTES' })));
  } catch (err) { next(err); }
});

router.patch('/admin/:id', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { estado } = req.body;
    const resolucion = typeof req.body.resolucion === 'string' ? req.body.resolucion.trim() : '';
    const sancion = req.body.sancion || 'NINGUNA';
    if (!['EN_REVISION', 'CERRADO'].includes(estado)) throw new HttpError(400, 'Estado inválido');
    if (!(sancion in SANCIONES)) throw new HttpError(400, 'Sanción inválida');
    if (estado === 'CERRADO' && !resolucion) throw new HttpError(400, 'Escribe la resolución para cerrar el reporte');
    if (estado === 'EN_REVISION' && sancion !== 'NINGUNA') throw new HttpError(400, 'La sanción se aplica al cerrar el reporte');

    const r = await tx(async (c) => {
      const { rows } = await c.query('SELECT * FROM reporte WHERE id = $1 FOR UPDATE', [req.params.id]);
      const rep = rows[0];
      if (!rep) throw new HttpError(404, 'Reporte no encontrado');
      if (rep.estado === 'CERRADO') throw new HttpError(409, 'El reporte ya está cerrado');
      if (SANCIONES[sancion]) {
        const { rowCount: esAdmin } = await c.query('SELECT 1 FROM administrador WHERE usuario_id = $1', [rep.reportado_id]);
        if (esAdmin) throw new HttpError(409, 'No se puede sancionar a un administrador');
        await c.query('UPDATE usuario SET estado_cuenta = $1 WHERE id = $2', [SANCIONES[sancion], rep.reportado_id]);
      }
      const { rows: act } = await c.query(
        `UPDATE reporte SET estado = $1::estado_reporte_t, administrador_id = $2,
                resolucion = COALESCE($3, resolucion), sancion = CASE WHEN $1::text = 'CERRADO' THEN $4 ELSE sancion END
         WHERE id = $5 RETURNING *`,
        [estado, req.usuario.id, resolucion || null, sancion, rep.id],
      );
      if (estado === 'CERRADO') {
        await notificar(c, {
          usuarioId: rep.reportante_id,
          tipo: 'REPORTE_CERRADO',
          titulo: 'Tu reporte fue atendido',
          mensaje: `Resolución del administrador: ${resolucion}`,
        });
      }
      const { rows: u } = await c.query('SELECT correo FROM usuario WHERE id = $1', [rep.reportado_id]);
      return { ...act[0], correo_reportado: u[0].correo };
    });
    if (SANCIONES[sancion]) {
      await enviarCorreo(r.correo_reportado, 'IUHN · Tu cuenta fue restringida',
        `Tras revisar un reporte, tu cuenta quedó ${sancion === 'SUSPENDIDA' ? 'suspendida' : 'bloqueada'}. Motivo: ${resolucion}`);
    }
    const { correo_reportado: _c, ...respuesta } = r;
    res.json(respuesta);
  } catch (err) { next(err); }
});

// Levantar una sanción.
router.patch('/admin/usuarios/:id/reactivar', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { rows } = await query(
      "UPDATE usuario SET estado_cuenta = 'ACTIVA' WHERE id = $1 RETURNING id, nombre, estado_cuenta",
      [req.params.id],
    );
    if (!rows[0]) throw new HttpError(404, 'Usuario no encontrado');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
