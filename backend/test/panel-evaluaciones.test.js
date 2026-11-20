// Panel de evaluaciones del inicio del paciente: cálculo (unitarias) y endpoint (BD real).
// Requiere DATABASE_URL apuntando a una base de pruebas (se borra y se vuelve a crear).
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');
const P = require('../src/services/panelEvaluaciones');

const api = request(app);
const run = (s) => execFileSync('node', [path.join(__dirname, '../src/scripts', s)], { env: process.env, stdio: 'ignore' });
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const login = async (correo) => (await api.post('/api/auth/login').send({ correo, contrasena: 'Iuhn2026!' })).body.token;

const ev = (id, fecha, cesd7, gad7, extra = {}) => ({
  id, fecha, puntaje_cesd7: cesd7, puntaje_gad7: gad7, riesgo_detectado: false,
  nivel_orientativo: cesd7 >= 9 || gad7 >= 10 ? 'SE_RECOMIENDA_APOYO' : 'SIN_SINTOMAS_RELEVANTES', ...extra,
});

before(() => { run('initDb.js'); run('seed.js'); });
after(() => pool.end());

test('bandas: GAD-7 con las publicadas (Spitzer 2006) y CESD-7 solo con su punto de corte', () => {
  assert.deepEqual([0, 4, 5, 9, 10, 14, 15, 21].map(P.bandaGAD7),
    ['MINIMA', 'MINIMA', 'LEVE', 'LEVE', 'MODERADA', 'MODERADA', 'SEVERA', 'SEVERA']);
  assert.deepEqual([0, 8, 9, 21].map(P.bandaCESD7), ['BAJO_CORTE', 'BAJO_CORTE', 'SOBRE_CORTE', 'SOBRE_CORTE']);
  assert.equal(P.bandaGAD7(null), null, 'GAD-7 no aplicado (riesgo)');
});

test('sin evaluaciones: total 0 y sin KPI ni recomendación', () => {
  const r = P.resumir([]);
  assert.equal(r.total, 0);
  assert.equal(r.ultima, null);
  assert.equal(r.recomendacion, null);
  assert.deepEqual(r.serie, []);
});

test('KPI: total, última, cambio contra la anterior y días en hora de Ciudad de México', () => {
  // 23:30 del 17 nov en CDMX = 05:30 UTC del 18 nov: sigue siendo 17 en México.
  const r = P.resumir([
    ev(2, '2026-11-01T18:00:00Z', 12, 11),
    ev(1, '2026-10-01T18:00:00Z', 14, 13),
    ev(3, '2026-11-11T05:30:00Z', 8, 6),
  ], new Date('2026-11-18T05:30:00Z'));
  assert.equal(r.total, 3);
  assert.deepEqual(r.serie.map((s) => s.id), [1, 2, 3], 'serie en orden cronológico');
  assert.equal(r.ultima.id, 3);
  assert.deepEqual(r.cambio, { cesd7: -4, gad7: -5 });
  assert.equal(r.tendencia, 'MEJORA');
  assert.equal(r.dias_desde_ultima, 7, '10 nov → 17 nov en CDMX');
  assert.deepEqual(r.distribucion.cesd7, { BAJO_CORTE: 1, SOBRE_CORTE: 2 });
  assert.deepEqual(r.distribucion.gad7, { MINIMA: 0, LEVE: 1, MODERADA: 2, SEVERA: 0 });
  assert.deepEqual(r.cortes, { cesd7: 9, gad7: 10, maximo: 21 });
});

test('tendencia: cambios menores a 3 puntos cuentan como estable; una subida pesa más', () => {
  assert.equal(P.tendencia({ cesd7: 2, gad7: -2 }), 'ESTABLE');
  assert.equal(P.tendencia({ cesd7: -3, gad7: 0 }), 'MEJORA');
  assert.equal(P.tendencia({ cesd7: -5, gad7: 3 }), 'EMPEORA');
  assert.equal(P.tendencia({ cesd7: 1, gad7: null }), 'ESTABLE', 'GAD-7 no aplicado');
});

test('recomendación según la última evaluación y la tendencia', () => {
  const ahora = new Date('2026-11-18T18:00:00Z');
  const tipo = (lista) => P.resumir(lista, ahora).recomendacion;
  let r = tipo([ev(1, '2026-11-10T18:00:00Z', 3, null, { riesgo_detectado: true, nivel_orientativo: 'SE_RECOMIENDA_APOYO' })]);
  assert.equal(r.tipo, 'URGENTE');
  assert.match(r.texto, /800 911 2000/);
  r = tipo([ev(1, '2026-11-10T18:00:00Z', 10, 4)]);
  assert.equal(r.tipo, 'APOYO');
  assert.equal(r.acciones[0].ruta, '/buscar');
  r = tipo([ev(1, '2026-11-01T18:00:00Z', 2, 2), ev(2, '2026-11-10T18:00:00Z', 6, 7)]);
  assert.equal(r.tipo, 'ATENCION');
  r = tipo([ev(1, '2026-11-10T18:00:00Z', 3, 2)]);
  assert.equal(r.tipo, 'SEGUIMIENTO');
  r = tipo([ev(1, '2026-10-01T18:00:00Z', 4, 4), ev(2, '2026-10-20T18:00:00Z', 3, 3)]);
  assert.equal(r.tipo, 'BIEN');
  assert.match(r.texto, /29 días/, 'sugiere volver a evaluarse tras 14 días o más');
  assert.ok([r].every((x) => x.acciones.some((a) => a.ruta === '/evaluacion')), 'siempre ofrece nueva evaluación');
});

test('GET /api/evaluaciones/mias/panel: datos del seed, solo del paciente y solo para pacientes', async () => {
  const t = await login('paciente@demo.iuhn.mx');
  let r = await api.get('/api/evaluaciones/mias/panel').set(auth(t));
  assert.equal(r.status, 200);
  assert.equal(r.body.total, 6);
  assert.deepEqual(r.body.serie.map((s) => s.cesd7), [14, 12, 11, 9, 6, 5]);
  assert.deepEqual(r.body.serie.map((s) => s.gad7), [13, 15, 11, 8, 9, 4]);
  assert.deepEqual(r.body.cambio, { cesd7: -1, gad7: -5 });
  assert.equal(r.body.tendencia, 'MEJORA');
  assert.equal(r.body.dias_desde_ultima, 9);
  assert.equal(r.body.distribucion.gad7.SEVERA, 1);

  const otra = await api.post('/api/auth/registro/paciente').send({
    nombre: 'Sin Historial', correo: 'panel.vacio@prueba.mx', contrasena: 'segura123', fecha_nacimiento: '1990-01-01', acepta_consentimiento: true,
  });
  r = await api.get('/api/evaluaciones/mias/panel').set(auth(otra.body.token));
  assert.equal(r.body.total, 0, 'no ve evaluaciones ajenas');

  r = await api.get('/api/evaluaciones/mias/panel').set(auth(await login('laura@demo.iuhn.mx')));
  assert.equal(r.status, 403);
  r = await api.get('/api/evaluaciones/mias/panel');
  assert.equal(r.status, 401);
});
