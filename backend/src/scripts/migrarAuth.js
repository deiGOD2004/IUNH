// Vincula los usuarios de public.usuario con Supabase Auth.
//
// Por cada usuario sin auth_user_id busca su cuenta en auth.users por correo;
// si no existe, la crea con la contraseña que corresponda y guarda el uuid en
// usuario.auth_user_id.
//
// Uso manual (todas las cuentas sin vínculo):
//   npm run db:migrar-auth
//   MIGRAR_AUTH_PASSWORD='OtraClave123!' npm run db:migrar-auth
// Sin MIGRAR_AUTH_PASSWORD se usa la contraseña de las cuentas demo del seed.
//
// db:preparar lo llama con --solo-cuentas-env: solo vincula las cuentas de
// ADMIN_* y ESPECIALISTA_PRUEBA_*, con la contraseña de sus variables de entorno.
require('dotenv').config();
const { getAdminClient } = require('../services/supabase');

const POR_PAGINA = 1000;

async function listarUsuariosAuth(admin) {
  const todos = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: POR_PAGINA });
    if (error) throw error;
    todos.push(...data.users);
    if (data.users.length < POR_PAGINA) break;
  }
  return todos;
}

// claveDe(correo) devuelve la contraseña para crear la cuenta en Auth, o null
// para dejar ese usuario sin vincular.
async function vincular(pool, claveDe, log = console.log) {
  const { rows } = await pool.query('SELECT id, nombre, correo FROM usuario WHERE auth_user_id IS NULL ORDER BY id');
  const candidatos = rows.filter((u) => claveDe(u.correo));
  const resumen = { vinculados: 0, creados: 0, errores: 0 };
  if (!candidatos.length) return resumen;

  const admin = getAdminClient();
  const porCorreo = new Map((await listarUsuariosAuth(admin)).map((u) => [String(u.email || '').toLowerCase(), u]));

  for (const u of candidatos) {
    const correo = String(u.correo).toLowerCase();
    let authUser = porCorreo.get(correo);
    if (!authUser) {
      const { data, error } = await admin.auth.admin.createUser({
        email: correo, password: claveDe(u.correo), email_confirm: true, user_metadata: { nombre: u.nombre },
      });
      if (error) {
        log(`${correo}: no se pudo crear en Auth -> ${error.message}`);
        resumen.errores += 1;
        continue;
      }
      authUser = data.user;
      resumen.creados += 1;
    }
    const { rowCount } = await pool.query(
      'UPDATE usuario SET auth_user_id = $1 WHERE id = $2 AND auth_user_id IS NULL',
      [authUser.id, u.id],
    );
    if (rowCount) {
      resumen.vinculados += 1;
      log(`${correo}: vinculado con Supabase Auth`);
    }
  }
  return resumen;
}

module.exports = { vincular };

if (require.main === module) {
  const { pool } = require('../db');
  let claveDe;
  if (process.argv.includes('--solo-cuentas-env')) {
    const env = process.env;
    const claves = new Map([
      [String(env.ADMIN_CORREO || '').trim().toLowerCase(), env.ADMIN_CONTRASENA],
      [String(env.ESPECIALISTA_PRUEBA_CORREO || '').trim().toLowerCase(), env.ESPECIALISTA_PRUEBA_CONTRASENA],
    ]);
    claveDe = (correo) => claves.get(String(correo).toLowerCase()) || null;
  } else {
    const clave = process.env.MIGRAR_AUTH_PASSWORD || 'Iuhn2026!';
    claveDe = () => clave;
  }
  vincular(pool, claveDe)
    .then((r) => console.log(`\nResumen: ${r.vinculados} vinculados, ${r.creados} creados en Auth, ${r.errores} errores.`))
    .then(() => pool.end())
    .catch((e) => { console.error(e.message || e); process.exit(1); });
}
