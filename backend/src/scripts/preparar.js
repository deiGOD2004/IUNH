// Prepara la BD al desplegar (npm run db:preparar), sin borrar datos:
// - BD vacía: crea el esquema de db/schema.sql y marca las migraciones como aplicadas.
// - BD existente: aplica solo las migraciones pendientes.
// - Si están las variables ADMIN_* y ESPECIALISTA_PRUEBA_*, corre db:cuentas-prueba
//   (idempotente). Si falla, avisa pero no detiene el despliegue.
// - Con AUTH_PROVIDER=supabase, vincula esas cuentas con Supabase Auth (db:migrar-auth).
// - Publica los artículos del blog del Equipo editorial (db:articulos-blog, idempotente).
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pool } = require('../db');
const { aplicar, marcarTodas } = require('./migraciones');

(async () => {
  const { rows } = await pool.query("SELECT to_regclass('public.usuario') AS t");
  if (!rows[0].t) {
    await pool.query(fs.readFileSync(path.join(__dirname, '../../../db/schema.sql'), 'utf8'));
    await marcarTodas(pool);
    console.log('BD vacía: esquema creado');
  } else {
    await aplicar(pool);
  }
  await pool.end();
  if (process.env.ADMIN_CORREO) {
    try {
      execFileSync(process.execPath, [path.join(__dirname, 'crearCuentasPrueba.js')], { stdio: 'inherit' });
    } catch {
      console.warn('Aviso: no se crearon las cuentas de prueba (revisa las variables ADMIN_* y ESPECIALISTA_PRUEBA_*).');
    }
    // Con Supabase Auth, esas cuentas necesitan su usuario en auth.users para poder entrar.
    if ((process.env.AUTH_PROVIDER || 'supabase').toLowerCase() !== 'local') {
      try {
        execFileSync(process.execPath, [path.join(__dirname, 'migrarAuth.js'), '--solo-cuentas-env'], { stdio: 'inherit' });
      } catch {
        console.warn('Aviso: no se vincularon las cuentas de prueba con Supabase Auth (revisa SUPABASE_*).');
      }
    }
  }
  // Artículos del blog del Equipo editorial (idempotente).
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'crearArticulosBlog.js')], { stdio: 'inherit' });
  } catch {
    console.warn('Aviso: no se publicaron los artículos del blog.');
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
