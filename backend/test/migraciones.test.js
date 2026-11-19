// npm run db:migrar convierte una BD versión 1 con datos en la versión actual sin perderlos.
process.env.NODE_ENV = 'test';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pool } = require('../src/db');
const { archivos } = require('../src/scripts/migraciones');

after(() => pool.end());

test('db:migrar aplica 002-005 sobre la BD v1 con datos, una sola vez y sin perder filas', async () => {
  const v1 = fs.readFileSync(path.join(__dirname, '../../db/version1/schema_v1.sql'), 'utf8');
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await pool.query(v1);
  execFileSync('node', [path.join(__dirname, '../src/scripts/seed.js')], { env: process.env, stdio: 'ignore' });
  // Una cita PENDIENTE en la BD v1.
  await pool.query(`INSERT INTO cita (paciente_id, especialista_id, horario_id, estado, fecha_creacion)
    SELECT (SELECT usuario_id FROM paciente LIMIT 1), h.especialista_id, h.id, 'PENDIENTE', now() FROM horario h LIMIT 1`);
  const contar = async () => (await pool.query(
    `SELECT (SELECT count(*) FROM usuario) u, (SELECT count(*) FROM horario) h, (SELECT count(*) FROM cita) c,
            (SELECT count(*) FROM articulo) a, (SELECT count(*) FROM solicitud_verificacion) s`,
  )).rows[0];
  const antes = await contar();

  const salida = execFileSync('node', [path.join(__dirname, '../src/scripts/migrar.js')], { env: process.env, encoding: 'utf8' });
  for (const f of archivos()) assert.ok(salida.includes(f), `aplica ${f}`);
  assert.deepEqual(await contar(), antes, 'no se pierden datos');
  const { rows } = await pool.query('SELECT estado::text FROM cita');
  assert.equal(rows[0].estado, 'POR_CONFIRMAR');
  const { rows: v } = await pool.query("SELECT count(*)::int n FROM solicitud_verificacion WHERE estado = 'PENDIENTE'");
  assert.equal(v[0].n, 1, 'estado_verificacion_t conserva PENDIENTE');
  await pool.query("INSERT INTO notificacion (usuario_id, tipo, titulo, mensaje, fecha) VALUES ((SELECT min(id) FROM usuario), 'X', 't', 'm', now())");
  await pool.query('UPDATE especialista SET foto_url = NULL');
  await pool.query('SELECT resolucion, sancion FROM reporte');

  const otra = execFileSync('node', [path.join(__dirname, '../src/scripts/migrar.js')], { env: process.env, encoding: 'utf8' });
  assert.match(otra, /No hay migraciones pendientes/);
});
