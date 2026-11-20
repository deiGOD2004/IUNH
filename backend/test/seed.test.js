// db:seed: agenda semanal creíble, citas pasadas y futuras, evaluaciones de ejemplo
// y que correrlo varias veces no duplique nada.
// Requiere DATABASE_URL apuntando a una base de pruebas (se borra y se vuelve a crear).
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pool } = require('../src/db');
const D = require('../src/services/disponibilidad');

const run = (s) => execFileSync('node', [path.join(__dirname, '../src/scripts', s)], { env: process.env, encoding: 'utf8' });
const TABLAS = ['usuario', 'paciente', 'especialista', 'administrador', 'consentimiento_datos_salud', 'solicitud_verificacion',
  'horario', 'cita', 'evaluacion_emocional', 'respuesta', 'recomendacion', 'articulo'];

async function conteos() {
  const r = {};
  for (const t of TABLAS) r[t] = (await pool.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
  return r;
}

// Horarios en hora local de Ciudad de México.
const SQL_LOCAL = `SELECT u.correo, h.estado,
    extract(isodow FROM h.inicio AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::int AS dow,
    extract(hour FROM h.inicio AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::int AS hora,
    extract(minute FROM h.inicio AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::int AS minuto,
    extract(epoch FROM h.fin - h.inicio)::int / 60 AS duracion
  FROM horario h JOIN usuario u ON u.id = h.especialista_id`;

let primera;

before(async () => {
  run('initDb.js');
  run('seed.js');
  primera = await conteos();
});
after(() => pool.end());

test('correr el seed otra vez no duplica datos', async () => {
  assert.match(run('seed.js'), /0 horarios, 0 citas y 0 evaluaciones nuevas/);
  assert.deepEqual(await conteos(), primera);
});

test('sesiones de 50 min en punto, lunes a sábado, sin domingo ni hora de comida', async () => {
  const { rows } = await pool.query(`${SQL_LOCAL} WHERE h.inicio > now()`);
  assert.ok(rows.length > 200);
  assert.ok(rows.every((h) => h.duracion === 50 && h.minuto === 0), '50 min y 10 de descanso');
  assert.ok(rows.every((h) => h.dow !== 7), 'sin domingos');
  assert.ok(rows.every((h) => h.hora >= 9 && h.hora < 20 && h.hora !== 14 && h.hora !== 15), 'comida 14–16 libre');
  assert.ok(rows.filter((h) => h.dow === 6).every((h) => h.hora >= 9 && h.hora < 13), 'sábado de 9 a 13');
  const { rows: traslapes } = await pool.query(
    `SELECT count(*)::int AS n FROM horario a JOIN horario b
     ON a.especialista_id = b.especialista_id AND a.id < b.id AND a.inicio < b.fin AND a.fin > b.inicio`,
  );
  assert.equal(traslapes[0].n, 0, 'ningún horario se encima');
});

test('cada especialista tiene un turno distinto', async () => {
  const { rows } = await pool.query(`${SQL_LOCAL} WHERE h.inicio > now()`);
  const de = (correo) => rows.filter((h) => h.correo === correo);
  const horas = (correo) => new Set(de(correo).map((h) => h.hora));
  assert.ok(horas('andres@demo.iuhn.mx').has(9) && !horas('andres@demo.iuhn.mx').has(16), 'Andrés: matutino');
  assert.ok(horas('mariana@demo.iuhn.mx').has(16) && !horas('mariana@demo.iuhn.mx').has(9), 'Mariana: vespertino');
  assert.ok(horas('laura@demo.iuhn.mx').has(9) && horas('laura@demo.iuhn.mx').has(19), 'Laura: mixto');
  assert.ok(de('laura@demo.iuhn.mx').some((h) => h.dow === 6), 'Laura atiende sábados');
  assert.ok(!de('mariana@demo.iuhn.mx').some((h) => h.dow === 6), 'Mariana no');
  assert.ok(!de('jorge@demo.iuhn.mx').some((h) => h.dow === 3), 'Jorge descansa los miércoles');
  assert.equal(de('paola@demo.iuhn.mx').length, 0, 'sin verificar: sin agenda publicada');
});

test('citas pasadas y futuras con estados variados, coherentes con su horario', async () => {
  const { rows } = await pool.query(
    `SELECT c.estado, h.estado AS estado_horario, h.inicio > now() AS futura, c.fecha_creacion <= h.inicio AS creada_antes
     FROM cita c JOIN horario h ON h.id = c.horario_id`,
  );
  const estados = new Set(rows.map((c) => c.estado));
  for (const e of ['CONFIRMADA', 'COMPLETADA', 'CANCELADA', 'POR_CONFIRMAR']) assert.ok(estados.has(e), e);
  assert.ok(rows.some((c) => c.futura) && rows.some((c) => !c.futura));
  assert.ok(rows.filter((c) => c.estado === 'COMPLETADA').every((c) => !c.futura), 'completadas en el pasado');
  assert.ok(rows.filter((c) => ['CONFIRMADA', 'POR_CONFIRMAR'].includes(c.estado)).every((c) => c.futura));
  assert.ok(rows.every((c) => (c.estado === 'CANCELADA' ? c.estado_horario === 'LIBRE' : c.estado_horario === 'RESERVADO')));
  assert.ok(rows.every((c) => c.creada_antes), 'se agendó antes de la sesión');
});

test('evaluaciones de ejemplo con respuestas que suman su puntaje', async () => {
  const { rows } = await pool.query(
    `SELECT e.id, e.puntaje_cesd7, e.puntaje_gad7,
            sum(CASE WHEN s.codigo = 'CESD7' AND r.numero_item = 6 THEN 3 - r.valor WHEN s.codigo = 'CESD7' THEN r.valor END)::int AS cesd,
            sum(CASE WHEN s.codigo = 'GAD7' THEN r.valor END)::int AS gad,
            count(*)::int AS n
     FROM evaluacion_emocional e JOIN respuesta r ON r.evaluacion_id = e.id JOIN escala s ON s.id = r.escala_id
     GROUP BY e.id`,
  );
  assert.equal(rows.length, 8);
  assert.ok(rows.every((e) => e.n === 15 && e.cesd === e.puntaje_cesd7 && e.gad === e.puntaje_gad7));
  const { rows: rec } = await pool.query('SELECT count(DISTINCT evaluacion_id)::int AS n FROM recomendacion');
  assert.equal(rec[0].n, 8, 'cada evaluación tiene sus recomendaciones');
});

test('agenda: horas por turno y n-ésimo día con sesión (hacia adelante y atrás)', () => {
  // 18 nov 2026 es miércoles.
  const ahora = new Date('2026-11-18T18:00:00Z');
  const dia = (iso) => Date.UTC(...iso.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0))) / 86400000;
  assert.deepEqual(D.horasDelDia({ turno: 'MIXTO', sabado: true }, dia('2026-11-19')), [9, 10, 11, 12, 13, 16, 17, 18, 19]);
  assert.deepEqual(D.horasDelDia({ turno: 'MIXTO', sabado: true }, dia('2026-11-21')), [9, 10, 11, 12], 'sábado');
  assert.deepEqual(D.horasDelDia({ turno: 'MATUTINO', sabado: false }, dia('2026-11-21')), []);
  assert.deepEqual(D.horasDelDia({ turno: 'MATUTINO', sabado: true }, dia('2026-11-22')), [], 'domingo');
  assert.equal(D.diaConSesion({ turno: 'MIXTO', diasLibres: [3] }, 18, 6, 1, ahora), '2026-11-27');
  assert.equal(D.diaConSesion({ turno: 'VESPERTINO' }, 16, 1, -1, ahora), '2026-11-17');
});
