// Scripts de cuentas de prueba (administrador único + especialista sin cédula)
// y del artículo de prueba. Arranca SIN seed.js.
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');

const api = request(app);
const script = (s) => path.join(__dirname, '../src/scripts', s);
const ENV = {
  ...process.env,
  ADMIN_NOMBRE: 'Administración IUHN',
  ADMIN_CORREO: 'Admin@Prueba.mx',
  ADMIN_CONTRASENA: 'admin-segura-1',
  ESPECIALISTA_PRUEBA_NOMBRE: 'Especialista de Prueba',
  ESPECIALISTA_PRUEBA_CORREO: 'esp.prueba@prueba.mx',
  ESPECIALISTA_PRUEBA_CONTRASENA: 'esp-segura-1',
};
const correr = (s, env = ENV) => spawnSync('node', [script(s)], { env, encoding: 'utf8' });

before(() => { execFileSync('node', [script('initDb.js')], { env: process.env, stdio: 'ignore' }); });
after(() => pool.end());

test('crea 1 administrador único y 1 especialista de prueba verificado; es idempotente', async () => {
  let r = correr('crearCuentasPrueba.js', { ...ENV, ADMIN_CONTRASENA: 'corta' });
  assert.notEqual(r.status, 0, 'contraseña corta');
  r = correr('crearCuentasPrueba.js');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!r.stdout.includes(ENV.ADMIN_CONTRASENA) && !r.stdout.includes(ENV.ESPECIALISTA_PRUEBA_CONTRASENA), 'no imprime contraseñas');
  r = correr('crearCuentasPrueba.js');
  assert.equal(r.status, 0, 'segunda corrida sin error');
  let { rows } = await pool.query('SELECT count(*)::int AS n FROM administrador');
  assert.equal(rows[0].n, 1);

  r = correr('crearCuentasPrueba.js', { ...ENV, ADMIN_CORREO: 'otro@prueba.mx' });
  assert.notEqual(r.status, 0, 'otro administrador: falla');
  assert.match(r.stderr, /admin@prueba\.mx/);
  ({ rows } = await pool.query('SELECT count(*)::int AS n FROM administrador'));
  assert.equal(rows[0].n, 1, 'sigue habiendo 1 administrador');

  let l = await api.post('/api/auth/login').send({ correo: 'admin@prueba.mx', contrasena: ENV.ADMIN_CONTRASENA });
  assert.equal(l.body.usuario.rol, 'ADMINISTRADOR');
  l = await api.post('/api/auth/login').send({ correo: ENV.ESPECIALISTA_PRUEBA_CORREO, contrasena: ENV.ESPECIALISTA_PRUEBA_CONTRASENA });
  assert.equal(l.body.usuario.rol, 'ESPECIALISTA');
  const espId = l.body.usuario.id;
  const tEsp = l.body.token;

  const dir = (await api.get('/api/especialistas')).body;
  const e = dir.find((x) => x.id === espId);
  assert.ok(e, 'aparece en el directorio');
  assert.equal(e.cuenta_prueba, true);
  const hs = (await api.get(`/api/especialistas/${espId}/horarios`).set({ Authorization: `Bearer ${tEsp}` })).body;
  assert.ok(hs.length > 0, 'tiene horarios');
});

test('artículo de prueba: 1 solo, PUBLICADO hoy, visible en el blog y ya no editable', async () => {
  let r = correr('crearArticuloPrueba.js');
  assert.equal(r.status, 0, r.stderr);
  r = correr('crearArticuloPrueba.js');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /ya existía/);
  const { rows } = await pool.query(
    "SELECT id, estado, fecha_publicacion = current_date AS hoy FROM articulo WHERE contenido LIKE '[Contenido de prueba]%'",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].estado, 'PUBLICADO');
  assert.equal(rows[0].hoy, true);
  const lista = (await api.get('/api/articulos')).body;
  assert.ok(lista.some((a) => a.id === rows[0].id && a.cuenta_prueba));
  assert.equal((await api.get(`/api/articulos/${rows[0].id}`)).status, 200);
  const l = await api.post('/api/auth/login').send({ correo: ENV.ESPECIALISTA_PRUEBA_CORREO, contrasena: ENV.ESPECIALISTA_PRUEBA_CONTRASENA });
  const put = await api.put(`/api/articulos/${rows[0].id}`).set({ Authorization: `Bearer ${l.body.token}` })
    .send({ titulo: 'Intento de edición', contenido: 'x'.repeat(80) });
  assert.equal(put.status, 409);
});
