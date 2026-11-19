// Apoyo compartido de CU-02 (recomendaciones al terminar la evaluación) y
// CU-03 Buscar especialistas (directorio con filtros).
const { sqlVerificado } = require('../db');
const { HttpError } = require('../errors');

const MODALIDADES = ['EN_LINEA', 'PRESENCIAL', 'AMBAS'];

// Preferencias del paciente (paso 1 de la evaluación) o filtros del directorio.
function leerPreferencias(preferencias = {}) {
  const modalidad = preferencias.modalidad || null;
  if (modalidad && !MODALIDADES.includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
  let crudos = preferencias.enfoques;
  if (crudos === undefined || crudos === null || crudos === '') crudos = [];
  if (!Array.isArray(crudos)) crudos = [crudos];
  const enfoques = [...new Set(crudos.map(Number))];
  if (enfoques.some((e) => !Number.isInteger(e) || e <= 0)) throw new HttpError(400, 'Enfoque inválido');
  const p = preferencias.presupuesto_max;
  const presupuesto = p === undefined || p === null || p === '' ? null : Number(p);
  if (presupuesto !== null && !(presupuesto >= 0)) throw new HttpError(400, 'Presupuesto inválido');
  return { modalidad, enfoques, presupuesto_max: presupuesto };
}

// Especialistas candidatos: solo verificados y con cuenta activa.
async function consultarCandidatos(db) {
  const { rows } = await db.query(
    `SELECT s.usuario_id, u.nombre, s.modalidad, s.tarifa, s.tarifa_social, s.zona_horaria, s.foto_url,
            s.cedula_profesional = 'PRUEBA-SIN-CEDULA' AS cuenta_prueba,
            COALESCE(array_agg(se.enfoque_id ORDER BY se.enfoque_id) FILTER (WHERE se.enfoque_id IS NOT NULL), '{}') AS enfoques,
            COALESCE(array_agg(en.nombre ORDER BY en.nombre) FILTER (WHERE en.id IS NOT NULL), '{}') AS nombres_enfoques
     FROM especialista s JOIN usuario u ON u.id = s.usuario_id
     LEFT JOIN especialista_enfoque se ON se.especialista_id = s.usuario_id
     LEFT JOIN enfoque en ON en.id = se.enfoque_id
     WHERE ${sqlVerificado('s.usuario_id')} AND u.estado_cuenta = 'ACTIVA'
     GROUP BY s.usuario_id, u.id`,
  );
  return rows;
}

module.exports = { leerPreferencias, consultarCandidatos, MODALIDADES };
