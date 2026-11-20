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

test('db:migrar aplica 002-009 sobre la BD v1 con datos, una sola vez y sin perder filas', async () => {
  const v1 = fs.readFileSync(path.join(__dirname, '../../db/version1/schema_v1.sql'), 'utf8');
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await pool.query(v1);
  // Seed anterior (con enfoques): el seed actual ya no corre sobre la BD v1.
  execFileSync('node', [path.join(__dirname, 'fixtures/seed-v1.js')], { env: process.env, stdio: 'ignore' });
  // Una evaluación con su recomendación (con porcentaje de compatibilidad) de la BD v1.
  await pool.query(`WITH ev AS (
      INSERT INTO evaluacion_emocional (paciente_id, fecha, puntaje_cesd7, puntaje_gad7, riesgo_detectado, nivel_orientativo)
      SELECT usuario_id, now(), 5, 4, false, 'SIN_SINTOMAS_RELEVANTES' FROM paciente LIMIT 1 RETURNING id)
    INSERT INTO recomendacion (evaluacion_id, especialista_id, compatibilidad_pct, posicion, fecha)
    SELECT ev.id, s.usuario_id, 85, 1, now() FROM ev, especialista s ORDER BY s.usuario_id LIMIT 1`);
  // Una cita PENDIENTE en la BD v1.
  await pool.query(`INSERT INTO cita (paciente_id, especialista_id, horario_id, estado, fecha_creacion)
    SELECT (SELECT usuario_id FROM paciente LIMIT 1), h.especialista_id, h.id, 'PENDIENTE', now() FROM horario h LIMIT 1`);
  const contar = async () => (await pool.query(
    `SELECT (SELECT count(*) FROM usuario) u, (SELECT count(*) FROM horario) h, (SELECT count(*) FROM cita) c,
            (SELECT count(*) FROM articulo) a, (SELECT count(*) FROM solicitud_verificacion) s,
            (SELECT count(*) FROM recomendacion) r`,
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
  for (const t of ['enfoque', 'especialista_enfoque']) {
    assert.equal((await pool.query('SELECT to_regclass($1) AS t', [t])).rows[0].t, null, `008 quita ${t}`);
  }
  const { rows: cols } = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'recomendacion'");
  assert.ok(!cols.some((c) => c.column_name === 'compatibilidad_pct'), '007 quita el porcentaje');
  assert.equal((await pool.query('SELECT posicion FROM recomendacion')).rows[0].posicion, 1, 'la recomendación conserva su posición');

  const { rows: pa } = await pool.query("SELECT to_regclass('preferencia_accesibilidad') AS t");
  assert.equal(pa[0].t, 'preferencia_accesibilidad', '009 crea la tabla de preferencias de accesibilidad');

  const otra = execFileSync('node', [path.join(__dirname, '../src/scripts/migrar.js')], { env: process.env, encoding: 'utf8' });
  assert.match(otra, /No hay migraciones pendientes/);
});
