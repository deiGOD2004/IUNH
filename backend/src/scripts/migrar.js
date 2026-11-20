// Aplica las migraciones pendientes sin borrar datos: npm run db:migrar
require('dotenv').config();
const { pool } = require('../db');
const { aplicar } = require('./migraciones');

(async () => {
  await aplicar(pool);
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
