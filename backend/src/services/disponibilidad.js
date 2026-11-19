// Disponibilidad semanal de prueba (seed.js y crearCuentasPrueba.js).
// Sesiones de 50 minutos con 10 de descanso: una sesión empieza cada hora en punto.
// Bloques en hora de Ciudad de México; la hora de comida (14:00–16:00) queda libre.
// Las columnas timestamp guardan UTC, así que la conversión se hace en PostgreSQL.

const ZONA = 'America/Mexico_City';
const SESION_MIN = 50;
const DESCANSO_MIN = 10;

const BLOQUES = {
  MATUTINO: [[9, 14]],
  VESPERTINO: [[16, 20]],
  MIXTO: [[9, 14], [16, 20]],
};
const SABADO = [[9, 13]];

// Días como número (días desde 1970 en el calendario de Ciudad de México).
const hoyLocal = (ahora = new Date()) => {
  const [a, m, d] = ahora.toLocaleDateString('en-CA', { timeZone: ZONA }).split('-').map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};
const isoDia = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const diaSemana = (n) => ((new Date(n * 86400000).getUTCDay() + 6) % 7) + 1; // 1 = lunes … 7 = domingo

// Horas de inicio de sesión en un día según el turno del especialista.
function horasDelDia(agenda, n) {
  const dow = diaSemana(n);
  if (dow === 7 || (agenda.diasLibres || []).includes(dow)) return [];
  const bloques = dow === 6 ? (agenda.sabado ? SABADO : []) : BLOQUES[agenda.turno];
  const paso = (SESION_MIN + DESCANSO_MIN) / 60;
  return bloques.flatMap(([ini, fin]) => {
    const horas = [];
    for (let h = ini; h + SESION_MIN / 60 <= fin; h += paso) horas.push(h);
    return horas;
  });
}

const trabaja = (agenda, n, hora) => horasDelDia(agenda, n).includes(hora);

// El n-ésimo día (hacia adelante si paso = 1, hacia atrás si paso = -1) en que el
// especialista tiene sesión a esa hora, contando desde hoy (sin incluirlo).
function diaConSesion(agenda, hora, n, paso = 1, ahora = new Date()) {
  let dia = hoyLocal(ahora);
  let encontrados = 0;
  for (let i = 0; i < 400; i += 1) {
    dia += paso;
    if (trabaja(agenda, dia, hora) && ++encontrados === n) return isoDia(dia);
  }
  throw new Error('No se encontró un día con sesión');
}

// Inicio en UTC (para PostgreSQL) de una fecha y hora locales de Ciudad de México.
const SQL_INICIO = `((($2::date + make_interval(hours => $3))::timestamp AT TIME ZONE '${ZONA}') AT TIME ZONE 'UTC')`;

// Crea los horarios LIBRES de los próximos `dias` días (desde mañana). No duplica:
// omite cualquier sesión que se encime con un horario existente del especialista.
async function generarDisponibilidad(db, especialistaId, agenda, { dias = 21, ahora = new Date() } = {}) {
  const fechas = []; const horas = [];
  const hoy = hoyLocal(ahora);
  for (let n = hoy + 1; n <= hoy + dias; n += 1) {
    for (const h of horasDelDia(agenda, n)) { fechas.push(isoDia(n)); horas.push(h); }
  }
  const { rowCount } = await db.query(
    `INSERT INTO horario (especialista_id, inicio, fin, estado)
     SELECT $1, x.i, x.i + make_interval(mins => ${SESION_MIN}), 'LIBRE'
     FROM (SELECT ((f::date + make_interval(hours => h))::timestamp AT TIME ZONE '${ZONA}') AT TIME ZONE 'UTC' AS i
           FROM unnest($2::text[], $3::int[]) AS t(f, h)) x
     WHERE NOT EXISTS (SELECT 1 FROM horario o WHERE o.especialista_id = $1
                       AND o.inicio < x.i + make_interval(mins => ${SESION_MIN}) AND o.fin > x.i)`,
    [especialistaId, fechas, horas],
  );
  return rowCount;
}

// Horario de una sesión concreta (fecha local + hora). Reutiliza el que ya exista
// a esa hora o lo crea (p. ej. sesiones pasadas para citas completadas).
async function horarioEn(db, especialistaId, fecha, hora, estado) {
  const { rows } = await db.query(
    `SELECT id, estado FROM horario WHERE especialista_id = $1 AND inicio = ${SQL_INICIO}`,
    [especialistaId, fecha, hora],
  );
  if (rows[0]) {
    await db.query('UPDATE horario SET estado = $2 WHERE id = $1', [rows[0].id, estado]);
    return rows[0].id;
  }
  const { rows: nuevo } = await db.query(
    `INSERT INTO horario (especialista_id, inicio, fin, estado)
     SELECT $1, i, i + make_interval(mins => ${SESION_MIN}), $4::estado_horario_t FROM (SELECT ${SQL_INICIO} AS i) x
     RETURNING id`,
    [especialistaId, fecha, hora, estado],
  );
  return nuevo[0].id;
}

module.exports = {
  ZONA, SESION_MIN, DESCANSO_MIN, BLOQUES, SABADO,
  horasDelDia, diaConSesion, generarDisponibilidad, horarioEn, hoyLocal, isoDia, diaSemana,
};
