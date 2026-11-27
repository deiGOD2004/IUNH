// Migraciones numeradas de db/migraciones (002_…sql, 003_…sql, …).
// Cada una se aplica una sola vez, en orden, dentro de una transacción, y se
// registra en la tabla "migracion". La BD versión 1 (db:init anterior) es la base.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '../../../db/migraciones');
const archivos = () => fs.readdirSync(DIR).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();

const CREAR_TABLA = `CREATE TABLE IF NOT EXISTS migracion (
  nombre varchar(120) PRIMARY KEY,
  fecha_aplicada timestamp NOT NULL DEFAULT now()
)`;

async function pendientes(db) {
  await db.query(CREAR_TABLA);
  const { rows } = await db.query('SELECT nombre FROM migracion');
  const hechas = new Set(rows.map((r) => r.nombre));
  return archivos().filter((f) => !hechas.has(f));
}

async function aplicar(pool, log = console.log) {
  const lista = await pendientes(pool);
  for (const f of lista) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(fs.readFileSync(path.join(DIR, f), 'utf8'));
      await client.query('INSERT INTO migracion (nombre) VALUES ($1)', [f]);
      await client.query('COMMIT');
      log(`Migración aplicada: ${f}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Falló la migración ${f}: ${err.message}`);
    } finally {
      client.release();
    }
  }
  if (!lista.length) log('No hay migraciones pendientes');
  return lista;
}

// db/schema.sql ya incluye todas las migraciones: al crear una BD nueva se marcan como aplicadas.
async function marcarTodas(db) {
  await db.query(CREAR_TABLA);
  for (const f of archivos()) {
    await db.query('INSERT INTO migracion (nombre) VALUES ($1) ON CONFLICT DO NOTHING', [f]);
  }
}

module.exports = { aplicar, marcarTodas, archivos };
