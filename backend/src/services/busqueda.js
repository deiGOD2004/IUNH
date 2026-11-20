// Apoyo compartido de CU-02 (recomendaciones al terminar la evaluación) y
// CU-03 Buscar especialistas (directorio con filtros).
const { sqlVerificado } = require('../db');
const { HttpError } = require('../errors');

const MODALIDADES = ['EN_LINEA', 'PRESENCIAL', 'AMBAS'];

// Preferencias del paciente (paso 1 de la evaluación) o filtros del directorio.
function leerPreferencias(preferencias) {
  const p = preferencias || {};
  const modalidad = p.modalidad || null;
  if (modalidad && !MODALIDADES.includes(modalidad)) throw new HttpError(400, 'Modalidad inválida');
  const crudo = p.presupuesto_max;
  const presupuesto = crudo === undefined || crudo === null || crudo === '' ? null : Number(crudo);
  if (presupuesto !== null && !(presupuesto >= 0)) throw new HttpError(400, 'Presupuesto inválido');
  return { modalidad, presupuesto_max: presupuesto };
}

// Disponibilidad de cada especialista: próximo horario libre y cuántos tiene en 14 días.
const SQL_DISPONIBILIDAD = `
  (SELECT min(h.inicio) FROM horario h
    WHERE h.especialista_id = s.usuario_id AND h.estado = 'LIBRE' AND h.inicio > now()) AS proximo_horario,
  (SELECT count(*)::int FROM horario h
    WHERE h.especialista_id = s.usuario_id AND h.estado = 'LIBRE'
      AND h.inicio > now() AND h.inicio < now() + interval '14 days') AS horarios_libres`;

// Especialistas candidatos: solo verificados y con cuenta activa (sin la cuenta editorial del blog).
async function consultarCandidatos(db) {
  const { rows } = await db.query(
    `SELECT s.usuario_id, u.nombre, s.modalidad, s.tarifa, s.tarifa_social, s.zona_horaria, s.foto_url,
            s.cedula_profesional = 'PRUEBA-SIN-CEDULA' AS cuenta_prueba,
            ${SQL_DISPONIBILIDAD}
     FROM especialista s JOIN usuario u ON u.id = s.usuario_id
     WHERE ${sqlVerificado('s.usuario_id')} AND u.estado_cuenta = 'ACTIVA'
       AND s.cedula_profesional <> 'EDITORIAL-IUHN'`,
  );
  return rows;
}

module.exports = { leerPreferencias, consultarCandidatos, MODALIDADES, SQL_DISPONIBILIDAD };
