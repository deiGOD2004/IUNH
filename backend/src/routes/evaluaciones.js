// CU-02 Contestar la evaluación emocional (3 pasos + alerta de urgencia).
// CU-04 Recibir recomendaciones de especialistas.
const express = require('express');
const { query, tx } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const E = require('../services/escalas');
const { recomendar } = require('../services/motorRecomendacion');

const router = express.Router();
router.use(requireAuth);

router.get('/instrumento', (req, res) => {
  res.json({
    pasos: [
      { paso: 1, titulo: 'Preferencias', califica: false },
      { paso: 2, titulo: 'Estado de ánimo', escalas: [E.CESD7, E.PHQ9_I9] },
      { paso: 3, titulo: 'Ansiedad', escalas: [E.GAD7] },
    ],
    alerta: E.ALERTA_URGENCIA,
  });
});

async function consentimientoVigente(pacienteId) {
  const { rowCount } = await query(
    'SELECT 1 FROM consentimiento_datos_salud WHERE paciente_id = $1 AND fecha_revocado IS NULL',
    [pacienteId],
  );
  return rowCount > 0;
}

router.post('/', requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const pacienteId = req.usuario.id;
    if (!(await consentimientoVigente(pacienteId))) {
      throw new HttpError(403, 'Necesitas un consentimiento vigente para guardar datos de salud');
    }
    const { preferencias = {}, cesd7, riesgo, gad7 } = req.body;

    // Paso 1
    const modalidad = preferencias.modalidad || null;
    if (modalidad && !['EN_LINEA', 'PRESENCIAL', 'AMBAS'].includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
    const enfoques = Array.isArray(preferencias.enfoques) ? [...new Set(preferencias.enfoques.map(Number))] : [];
    const presupuesto = preferencias.presupuesto_max === undefined || preferencias.presupuesto_max === null
      || preferencias.presupuesto_max === '' ? null : Number(preferencias.presupuesto_max);
    if (presupuesto !== null && !(presupuesto >= 0)) throw new HttpError(400, 'Presupuesto inválido');

    // Paso 2
    const errC = E.validarRespuestas(cesd7, 7, 'CESD-7');
    if (errC) throw new HttpError(400, errC);
    if (!Number.isInteger(riesgo) || riesgo < 0 || riesgo > 3) throw new HttpError(400, 'Falta el ítem de riesgo');
    const hayRiesgo = E.riesgoPositivo(riesgo);

    // Paso 3: si hay riesgo, la evaluación se interrumpe y no se pide el GAD-7.
    let puntajeGad = null;
    if (!hayRiesgo) {
      const errG = E.validarRespuestas(gad7, 7, 'GAD-7');
      if (errG) throw new HttpError(400, errG);
      puntajeGad = E.puntajeGAD7(gad7);
    }
    const puntajeCesd = E.puntajeCESD7(cesd7);
    const nivel = E.nivelOrientativo({ cesd7: puntajeCesd, gad7: puntajeGad, riesgo: hayRiesgo });

    const evaluacion = await tx(async (c) => {
      const { rows: esc } = await c.query('SELECT id, codigo FROM escala');
      const idEscala = Object.fromEntries(esc.map((r) => [r.codigo, r.id]));
      const { rows } = await c.query(
        `INSERT INTO evaluacion_emocional (paciente_id, puntaje_cesd7, puntaje_gad7, riesgo_detectado, nivel_orientativo)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [pacienteId, puntajeCesd, puntajeGad, hayRiesgo, nivel],
      );
      const ev = rows[0];
      const { rows: pr } = await c.query(
        'INSERT INTO preferencias (evaluacion_id, modalidad, presupuesto_max) VALUES ($1, $2, $3) RETURNING id',
        [ev.id, modalidad, presupuesto],
      );
      for (const enfoqueId of enfoques) {
        await c.query('INSERT INTO preferencias_enfoque (preferencias_id, enfoque_id) VALUES ($1, $2)', [pr[0].id, enfoqueId]);
      }
      const respuestas = [
        ...cesd7.map((v, i) => [idEscala.CESD7, i + 1, v]),
        [idEscala.PHQ9_I9, 9, riesgo],
        ...(hayRiesgo ? [] : gad7.map((v, i) => [idEscala.GAD7, i + 1, v])),
      ];
      for (const [escalaId, item, valor] of respuestas) {
        await c.query(
          'INSERT INTO respuesta (evaluacion_id, escala_id, numero_item, valor) VALUES ($1, $2, $3, $4)',
          [ev.id, escalaId, item, valor],
        );
      }
      return ev;
    });

    res.status(201).json({
      evaluacion,
      alerta: hayRiesgo ? E.ALERTA_URGENCIA : null,
    });
  } catch (err) { next(err); }
});

router.get('/mias', requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM evaluacion_emocional WHERE paciente_id = $1 ORDER BY fecha DESC',
      [req.usuario.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// RNF-10: la evaluación solo la ven el paciente y el especialista que eligió (tiene cita con él).
async function cargarEvaluacionAutorizada(evaluacionId, usuario) {
  const { rows } = await query('SELECT * FROM evaluacion_emocional WHERE id = $1', [evaluacionId]);
  const ev = rows[0];
  if (!ev) throw new HttpError(404, 'Evaluación no encontrada');
  if (usuario.rol === 'PACIENTE' && ev.paciente_id === usuario.id) return ev;
  if (usuario.rol === 'ESPECIALISTA') {
    const { rowCount } = await query(
      `SELECT 1 FROM cita c JOIN horario h ON h.id = c.horario_id
       WHERE c.paciente_id = $1 AND h.especialista_id = $2 AND c.estado <> 'CANCELADA'`,
      [ev.paciente_id, usuario.id],
    );
    if (rowCount) return ev;
  }
  throw new HttpError(403, 'No tienes acceso a esta evaluación');
}

router.get('/:id', async (req, res, next) => {
  try {
    const ev = await cargarEvaluacionAutorizada(req.params.id, req.usuario);
    const { rows: respuestas } = await query(
      `SELECT e.codigo AS escala, r.numero_item, r.valor FROM respuesta r
       JOIN escala e ON e.id = r.escala_id WHERE r.evaluacion_id = $1 ORDER BY e.codigo, r.numero_item`,
      [ev.id],
    );
    res.json({ ...ev, respuestas });
  } catch (err) { next(err); }
});

// CU-04: genera las recomendaciones la primera vez y después las devuelve guardadas.
router.get('/:id/recomendaciones', requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const ev = await cargarEvaluacionAutorizada(req.params.id, req.usuario);
    const listar = () => query(
      `SELECT r.posicion, r.compatibilidad_pct, r.fecha, u.id AS especialista_id, u.nombre,
              s.modalidad, s.tarifa, s.tarifa_social, s.direccion, s.zona_horaria,
              COALESCE(array_agg(en.nombre ORDER BY en.nombre) FILTER (WHERE en.id IS NOT NULL), '{}') AS enfoques
       FROM recomendacion r
       JOIN especialista s ON s.usuario_id = r.especialista_id
       JOIN usuario u ON u.id = s.usuario_id
       LEFT JOIN especialista_enfoque se ON se.especialista_id = s.usuario_id
       LEFT JOIN enfoque en ON en.id = se.enfoque_id
       WHERE r.evaluacion_id = $1
       GROUP BY r.id, u.id, s.usuario_id ORDER BY r.posicion`,
      [ev.id],
    );

    let { rows } = await listar();
    if (rows.length === 0) {
      const { rows: pref } = await query(
        `SELECT p.modalidad, p.presupuesto_max,
                COALESCE(array_agg(pe.enfoque_id) FILTER (WHERE pe.enfoque_id IS NOT NULL), '{}') AS enfoques
         FROM preferencias p LEFT JOIN preferencias_enfoque pe ON pe.preferencias_id = p.id
         WHERE p.evaluacion_id = $1 GROUP BY p.id`,
        [ev.id],
      );
      const preferencias = pref[0] || { modalidad: null, presupuesto_max: null, enfoques: [] };
      // 100 % verificados: solo especialistas con cédula verificada y cuenta activa.
      const { rows: candidatos } = await query(
        `SELECT s.usuario_id, s.modalidad, s.tarifa, s.tarifa_social,
                COALESCE(array_agg(se.enfoque_id) FILTER (WHERE se.enfoque_id IS NOT NULL), '{}') AS enfoques
         FROM especialista s JOIN usuario u ON u.id = s.usuario_id
         LEFT JOIN especialista_enfoque se ON se.especialista_id = s.usuario_id
         WHERE s.estado_verificacion = 'VERIFICADO' AND u.estado_cuenta = 'ACTIVA'
         GROUP BY s.usuario_id`,
      );
      const lista = recomendar(preferencias, candidatos);
      await tx(async (c) => {
        for (const r of lista) {
          await c.query(
            `INSERT INTO recomendacion (evaluacion_id, especialista_id, compatibilidad_pct, posicion)
             VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
            [ev.id, r.usuario_id, r.compatibilidad_pct, r.posicion],
          );
        }
      });
      ({ rows } = await listar());
    }
    res.json(rows);
  } catch (err) { next(err); }
});

module.exports = router;
