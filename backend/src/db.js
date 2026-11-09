const { Pool, types } = require('pg');

// La BD usa "timestamp" (sin zona horaria). Todas las fechas se guardan en UTC:
// la sesión trabaja en UTC y los valores se leen como UTC.
types.setTypeParser(1114, (v) => new Date(`${v.replace(' ', 'T')}Z`));

const pool = new Pool({ connectionString: process.env.DATABASE_URL, options: '-c timezone=UTC' });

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
