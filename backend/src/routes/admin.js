// Indicadores del piloto (protocolo, sección 3.2) para el panel del administrador.
const express = require('express');
const { query, sqlVerificado } = require('../db');
const { requireAuth, requireRol } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRol('ADMINISTRADOR'));

router.get('/metricas', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
         (SELECT count(*)::int FROM paciente) AS pacientes,
         (SELECT count(*)::int FROM especialista) AS especialistas,
         (SELECT count(*)::int FROM especialista s WHERE ${sqlVerificado('s.usuario_id')}) AS especialistas_verificados,
         (SELECT count(*)::int FROM solicitud_verificacion WHERE estado = 'PENDIENTE') AS solicitudes_pendientes,
         (SELECT count(DISTINCT paciente_id)::int FROM evaluacion_emocional) AS pacientes_evaluados,
         (SELECT count(DISTINCT e.paciente_id)::int FROM evaluacion_emocional e
            WHERE EXISTS (SELECT 1 FROM cita c WHERE c.paciente_id = e.paciente_id AND c.fecha_creacion >= e.fecha)) AS pacientes_que_reservaron,
         (SELECT count(*)::int FROM cita) AS citas,
         (SELECT count(*)::int FROM articulo WHERE estado = 'PUBLICADO') AS articulos_publicados,
         (SELECT count(*)::int FROM reporte WHERE estado <> 'CERRADO') AS reportes_abiertos`,
    );
    const m = rows[0];
    // Meta: ≥ 60 % de los pacientes evaluados reserva una cita (intención de reserva).
    m.pct_reserva_tras_evaluacion = m.pacientes_evaluados
      ? Math.round((1000 * m.pacientes_que_reservaron) / m.pacientes_evaluados) / 10 : 0;
    res.json(m);
  } catch (err) { next(err); }
});

module.exports = router;
