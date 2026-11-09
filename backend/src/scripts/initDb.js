// Crea el esquema desde db/schema.sql (borra el esquema public si ya existe).
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../db');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../../db/schema.sql'), 'utf8');
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await pool.query(sql);
  console.log('Esquema creado');
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
