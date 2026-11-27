// Artículos del blog del Equipo editorial (npm run db:articulos-blog).
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');
const ARTICULOS = require('../src/scripts/articulosBlog');

const api = request(app);
const run = (s) => execFileSync('node', [path.join(__dirname, '../src/scripts', s)], { env: process.env, encoding: 'utf8' });

before(() => { run('initDb.js'); run('seed.js'); });
after(() => pool.end());

test('publica los 3 artículos una sola vez con el autor editorial', async () => {
  run('crearArticulosBlog.js');
  const segunda = run('crearArticulosBlog.js');
  assert.match(segunda, /Ya existía/);
  const { body } = await api.get('/api/articulos');
  for (const a of ARTICULOS) {
    const encontrados = body.filter((x) => x.titulo === a.titulo);
    assert.equal(encontrados.length, 1, `un solo "${a.titulo}"`);
    assert.equal(encontrados[0].autor, 'Equipo editorial IUHN');
  }
});

test('el autor editorial no aparece en el directorio ni puede iniciar sesión', async () => {
  const { body } = await api.get('/api/especialistas');
  assert.ok(!body.some((e) => e.nombre === 'Equipo editorial IUHN'));
  const r = await api.post('/api/auth/login').send({ correo: 'editorial@iuhn.mx', contrasena: 'Iuhn2026!' });
  assert.equal(r.status, 401);
});
