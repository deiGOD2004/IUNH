// Preferencias de accesibilidad guardadas en el perfil (migración 009).
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');

const api = request(app);
const run = (s) => execFileSync('node', [path.join(__dirname, '../src/scripts', s)], { env: process.env, stdio: 'ignore' });
let token;

before(async () => {
  run('initDb.js'); run('seed.js');
  token = (await api.post('/api/auth/login').send({ correo: 'paciente@demo.iuhn.mx', contrasena: 'Iuhn2026!' })).body.token;
});
after(() => pool.end());

test('sin sesión no se pueden leer ni guardar preferencias', async () => {
  assert.equal((await api.get('/api/accesibilidad')).status, 401);
  assert.equal((await api.put('/api/accesibilidad').send({ tema: 'oscuro' })).status, 401);
});

test('guarda, lee y actualiza las preferencias del usuario', async () => {
  const auth = { Authorization: `Bearer ${token}` };
  assert.equal((await api.get('/api/accesibilidad').set(auth)).body, null);
  const r = await api.put('/api/accesibilidad').set(auth).send({ tema: 'oscuro', tamano: 130, otra: 'x' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { tema: 'oscuro', tamano: 130 });
  await api.put('/api/accesibilidad').set(auth).send({ tema: 'auto', tamano: 100 });
  assert.deepEqual((await api.get('/api/accesibilidad').set(auth)).body, { tema: 'auto', tamano: 100 });
});

test('rechaza valores fuera de lo permitido', async () => {
  const auth = { Authorization: `Bearer ${token}` };
  assert.equal((await api.put('/api/accesibilidad').set(auth).send({ tamano: 210 })).status, 400);
  assert.equal((await api.put('/api/accesibilidad').set(auth).send({ tamano: 115 })).status, 400);
  assert.equal((await api.put('/api/accesibilidad').set(auth).send({ tema: 'rosa' })).status, 400);
});
