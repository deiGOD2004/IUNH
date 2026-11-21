// Migra los usuarios existentes de public.usuario a Supabase Auth.
//
// 1. Agrega usuario.auth_user_id y permite contrasena_hash nula.
// 2. Por cada usuario sin vínculo, busca o crea su cuenta en auth.users.
// 3. Guarda el uuid de auth.users en usuario.auth_user_id.
//
// Uso:
//   node src/scripts/migrarAuth.js
//   MIGRAR_AUTH_PASSWORD='OtraClave123!' node src/scripts/migrarAuth.js
//
// La contraseña por defecto es la de las cuentas demo. Los usuarios reales
// deben restablecerla desde Supabase Auth.
require('dotenv').config();
const { pool } = require('../db');
const { getAdminClient } = require('../services/supabase');

const CLAVE = process.env.MIGRAR_AUTH_PASSWORD || 'Iuhn2026!';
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

(async () => {
  await pool.query('ALTER TABLE usuario ADD COLUMN IF NOT EXISTS auth_user_id uuid');
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS usuario_auth_user_id_key ON usuario(auth_user_id)');
  await pool.query('ALTER TABLE usuario ALTER COLUMN contrasena_hash DROP NOT NULL');

  const admin = getAdminClient();
  const authUsers = await listarUsuariosAuth(admin);
  const porCorreo = new Map(authUsers.map((u) => [String(u.email || '').toLowerCase(), u]));

  const { rows } = await pool.query(
    'SELECT id, nombre, correo, auth_user_id FROM usuario ORDER BY id',
  );

  let vinculados = 0;
  let creados = 0;
  let errores = 0;

  for (const u of rows) {
    if (u.auth_user_id) {
      console.log(`${u.correo}: ya vinculado`);
      continue;
    }
    let authUser = porCorreo.get(String(u.correo).toLowerCase());
    if (!authUser) {
      const { data, error } = await admin.auth.admin.createUser({
        email: String(u.correo).toLowerCase(),
        password: CLAVE,
        email_confirm: true,
        user_metadata: { nombre: u.nombre },
      });
      if (error) {
        console.error(`${u.correo}: no se pudo crear en Auth -> ${error.message}`);
        errores += 1;
        continue;
      }
      authUser = data.user;
      creados += 1;
    }
    const { rowCount } = await pool.query(
      'UPDATE usuario SET auth_user_id = $1 WHERE id = $2 AND auth_user_id IS NULL',
      [authUser.id, u.id],
    );
    if (rowCount) {
      vinculados += 1;
      console.log(`${u.correo}: vinculado con auth.users ${authUser.id}`);
    }
  }

  console.log(`\nResumen: ${vinculados} vinculados, ${creados} creados en Auth, ${errores} errores.`);
  console.log(`Contraseña aplicada a las cuentas nuevas: ${CLAVE}`);
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
