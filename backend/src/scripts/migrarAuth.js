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
// db:preparar lo llama con --solo-cuentas-env: crea o actualiza en Auth solo las
// cuentas de ADMIN_* y ESPECIALISTA_PRUEBA_*, con la contraseña de sus variables.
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

// Cuentas de las variables ADMIN_* y ESPECIALISTA_PRUEBA_*: la contraseña de la
// variable manda. Si la cuenta ya existe en Auth, se le actualiza la contraseña.
async function sincronizarCuentasEnv(pool, cuentas, log = console.log) {
  const conCorreo = cuentas.filter((c) => c.correo && c.clave);
  if (!conCorreo.length) return;
  const admin = getAdminClient();
  const porCorreo = new Map((await listarUsuariosAuth(admin)).map((u) => [String(u.email || '').toLowerCase(), u]));
  for (const { correo, clave } of conCorreo) {
    const { rows } = await pool.query('SELECT id, nombre, auth_user_id FROM usuario WHERE correo = $1', [correo]);
    if (!rows[0]) { log(`${correo}: no existe en la BD; se omite`); continue; }
    let authUser = porCorreo.get(correo);
    if (authUser) {
      const { error } = await admin.auth.admin.updateUserById(authUser.id, { password: clave, email_confirm: true });
      if (error) { log(`${correo}: no se pudo actualizar en Auth -> ${error.message}`); continue; }
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email: correo, password: clave, email_confirm: true, user_metadata: { nombre: rows[0].nombre },
      });
      if (error) { log(`${correo}: no se pudo crear en Auth -> ${error.message}`); continue; }
      authUser = data.user;
    }
    if (rows[0].auth_user_id !== authUser.id) {
      await pool.query('UPDATE usuario SET auth_user_id = $1 WHERE id = $2', [authUser.id, rows[0].id]);
    }
    log(`${correo}: lista en Supabase Auth`);
  }
}

module.exports = { vincular, sincronizarCuentasEnv };

if (require.main === module) {
  const { pool } = require('../db');
  let tarea;
  if (process.argv.includes('--solo-cuentas-env')) {
    const env = process.env;
    const norm = (v) => String(v || '').trim().toLowerCase();
    tarea = sincronizarCuentasEnv(pool, [
      { correo: norm(env.ADMIN_CORREO), clave: env.ADMIN_CONTRASENA },
      { correo: norm(env.ESPECIALISTA_PRUEBA_CORREO), clave: env.ESPECIALISTA_PRUEBA_CONTRASENA },
    ]);
  } else {
    const clave = process.env.MIGRAR_AUTH_PASSWORD || 'Iuhn2026!';
    tarea = vincular(pool, () => clave)
      .then((r) => console.log(`\nResumen: ${r.vinculados} vinculados, ${r.creados} creados en Auth, ${r.errores} errores.`));
  }
  tarea
    .then(() => pool.end())
    .catch((e) => { console.error(e.message || e); process.exit(1); });
}
