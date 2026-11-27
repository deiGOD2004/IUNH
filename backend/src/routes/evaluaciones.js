// CU-02 Contestar la evaluación emocional (3 pasos + alerta de urgencia).
// CU-04 Recibir recomendaciones de especialistas.
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const E = require('../services/escalas');
const { recomendar } = require('../services/motorRecomendacion');

console.log('🔥🔥🔥 Archivo evaluaciones.js CARGADO correctamente 🔥🔥🔥');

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
    'SELECT 1 FROM consentimiento_datos_salud WHERE paciente_id = $1 AND vigente',
    [pacienteId],
  );
  return rowCount > 0;
}

function leerPreferencias(preferencias = {}) {
  const modalidad = preferencias.modalidad || null;
  if (modalidad && !['EN_LINEA', 'PRESENCIAL', 'AMBAS'].includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
  const enfoques = Array.isArray(preferencias.enfoques) ? [...new Set(preferencias.enfoques.map(Number))] : [];
  const p = preferencias.presupuesto_max;
  const presupuesto = p === undefined || p === null || p === '' ? null : Number(p);
  if (presupuesto !== null && !(presupuesto >= 0)) throw new HttpError(400, 'Presupuesto inválido');
  return { modalidad, enfoques, presupuesto_max: presupuesto };
}

router.post('/', requireRol('PACIENTE'), async (req, res, next) => {
  console.log('\n📥📥📥 PETICIÓN POST /evaluaciones RECIBIDA 📥📥📥');
  try {
    const pacienteId = req.usuario.id;
    console.log(`👤 Paciente ID: ${pacienteId}`);

    if (!(await consentimientoVigente(pacienteId))) {
      throw new HttpError(403, 'Necesitas un consentimiento vigente para guardar datos de salud');
    }
    console.log('✅ Consentimiento vigente');

    const { cesd7, riesgo, gad7 } = req.body;

    // Paso 1
    const preferencias = leerPreferencias(req.body.preferencias);
    console.log('=== PREFERENCIAS DEL PACIENTE ===');
    console.log(JSON.stringify(preferencias, null, 2));

    // Paso 2
    const errC = E.validarRespuestas(cesd7, 7, 'CESD-7');
    if (errC) throw new HttpError(400, errC);
    if (!Number.isInteger(riesgo) || riesgo < 0 || riesgo > 3) throw new HttpError(400, 'Falta el ítem de riesgo');
    const hayRiesgo = E.riesgoPositivo(riesgo);
    console.log(`✅ Validaciones CESD-7 y riesgo pasadas. Riesgo positivo: ${hayRiesgo}`);

    // Paso 3
    let puntajeGad = null;
    if (!hayRiesgo) {
      const errG = E.validarRespuestas(gad7, 7, 'GAD-7');
      if (errG) throw new HttpError(400, errG);
      puntajeGad = E.puntajeGAD7(gad7);
    }
    const puntajeCesd = E.puntajeCESD7(cesd7);
    const nivel = E.nivelOrientativo({ cesd7: puntajeCesd, gad7: puntajeGad, riesgo: hayRiesgo });
    console.log(`✅ Puntajes: CESD-7=${puntajeCesd}, GAD-7=${puntajeGad}, Nivel=${nivel}`);

    console.log('🔄 Entrando a la transacción...');
    const evaluacion = await tx(async (c) => {
      const { rows: esc } = await c.query('SELECT id, codigo FROM escala');
      const idEscala = Object.fromEntries(esc.map((r) => [r.codigo, r.id]));
      const { rows } = await c.query(
        `INSERT INTO evaluacion_emocional (paciente_id, fecha, puntaje_cesd7, puntaje_gad7, riesgo_detectado, nivel_orientativo)
         VALUES ($1, now(), $2, $3, $4, $5) RETURNING *`,
        [pacienteId, puntajeCesd, puntajeGad, hayRiesgo, nivel],
      );
      const ev = rows[0];
      console.log(`✅ Evaluación insertada con ID: ${ev.id}`);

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
      console.log(`✅ Respuestas insertadas: ${respuestas.length}`);

      console.log('🔍 Consultando candidatos (especialistas verificados)...');
      const { rows: candidatos } = await c.query(
        `SELECT s.usuario_id, s.modalidad, s.tarifa, s.tarifa_social,
                COALESCE(array_agg(se.enfoque_id) FILTER (WHERE se.enfoque_id IS NOT NULL), '{}') AS enfoques
         FROM especialista s JOIN usuario u ON u.id = s.usuario_id
         LEFT JOIN especialista_enfoque se ON se.especialista_id = s.usuario_id
         WHERE ${sqlVerificado('s.usuario_id')} AND u.estado_cuenta = 'ACTIVA'
         GROUP BY s.usuario_id`,
      );

      console.log('=== CANDIDATOS OBTENIDOS DE LA BD ===');
      console.log(candidatos.map(c => ({
        id: c.usuario_id,
        modalidad: c.modalidad,
        tarifa: c.tarifa,
        tarifa_social: c.tarifa_social,
        enfoques: c.enfoques
      })));

      const recomendados = recomendar(preferencias, candidatos);

      console.log('=== RECOMENDADOS POR EL MOTOR ===');
      console.log(recomendados.map(r => ({
        id: r.usuario_id,
        compatibilidad_pct: r.compatibilidad_pct,
        posicion: r.posicion
      })));

      for (const r of recomendados) {
        await c.query(
          `INSERT INTO recomendacion (evaluacion_id, especialista_id, compatibilidad_pct, posicion, fecha)
           VALUES ($1, $2, $3, $4, now())`,
          [ev.id, r.usuario_id, r.compatibilidad_pct, r.posicion],
        );
      }
      console.log(`✅ Recomendaciones insertadas: ${recomendados.length}`);
      return ev;
    });

    console.log('🎉🎉🎉 EVALUACIÓN COMPLETADA CON ÉXITO 🎉🎉🎉\n');
    res.status(201).json({ evaluacion, alerta: hayRiesgo ? E.ALERTA_URGENCIA : null });
  } catch (err) {
    console.error('❌❌❌ ERROR EN POST /evaluaciones ❌❌❌');
    console.error(err);
    next(err);
  }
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

async function cargarEvaluacionAutorizada(evaluacionId, usuario) {
  const { rows } = await query('SELECT * FROM evaluacion_emocional WHERE id = $1', [evaluacionId]);
  const ev = rows[0];
  if (!ev) throw new HttpError(404, 'Evaluación no encontrada');
  if (usuario.rol === 'PACIENTE' && ev.paciente_id === usuario.id) return ev;
  if (usuario.rol === 'ESPECIALISTA') {
    const { rowCount } = await query(
      "SELECT 1 FROM cita WHERE paciente_id = $1 AND especialista_id = $2 AND estado <> 'CANCELADA'",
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

router.get('/:id/recomendaciones', requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const ev = await cargarEvaluacionAutorizada(req.params.id, req.usuario);
    const { rows } = await query(
      `SELECT r.posicion, r.compatibilidad_pct, r.fecha, u.id AS especialista_id, u.nombre,
              s.modalidad, s.tarifa, s.tarifa_social, s.zona_horaria,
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
    res.json(rows);
  } catch (err) { next(err); }
});

module.exports = router;