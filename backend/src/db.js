const { Pool, types } = require('pg');

types.setTypeParser(1114, (v) => new Date(`${v.replace(' ', 'T')}Z`));

// Supabase exige SSL; el PostgreSQL de Docker/pruebas en local no lo ofrece.
// DATABASE_SSL=true/false fuerza el valor; si no está definido se detecta por host.
const urlBd = process.env.DATABASE_URL || '';
const esLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(urlBd);
const usarSsl = process.env.DATABASE_SSL
  ? process.env.DATABASE_SSL === 'true'
  : !esLocal;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  options: '-c timezone=UTC',
  ssl: usarSsl ? { rejectUnauthorized: false } : false,
});

// Ejecuta fn(client) dentro de una transacción.
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// El rol no es una columna: se deduce de la tabla de subtipo donde está el usuario.
const SQL_ROL = `CASE
  WHEN EXISTS (SELECT 1 FROM paciente p WHERE p.usuario_id = u.id) THEN 'PACIENTE'
  WHEN EXISTS (SELECT 1 FROM especialista e WHERE e.usuario_id = u.id) THEN 'ESPECIALISTA'
  WHEN EXISTS (SELECT 1 FROM administrador a WHERE a.usuario_id = u.id) THEN 'ADMINISTRADOR'
END`;

// Un especialista está verificado si alguna de sus solicitudes fue aprobada.
const sqlVerificado = (col) => `EXISTS (SELECT 1 FROM solicitud_verificacion sv
  WHERE sv.especialista_id = ${col} AND sv.estado = 'VERIFICADO')`;

module.exports = { pool, tx, query: (text, params) => pool.query(text, params), SQL_ROL, sqlVerificado };
