// Crea 2 cuentas: el administrador ÚNICO del sistema y 1 especialista de prueba
// que no usa cédula real (marcador PRUEBA-SIN-CEDULA). Se puede correr varias veces.
// Los datos salen de variables de entorno; nunca se imprimen contraseñas.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, tx } = require('../db');
const { generarDisponibilidad } = require('../services/disponibilidad');

// Sesiones de 50 min, turno matutino de lunes a viernes, las próximas dos semanas.
const AGENDA_PRUEBA = { turno: 'MATUTINO', sabado: false };

const CEDULA_PRUEBA = 'PRUEBA-SIN-CEDULA';
const VARS = ['ADMIN_NOMBRE', 'ADMIN_CORREO', 'ADMIN_CONTRASENA',
  'ESPECIALISTA_PRUEBA_NOMBRE', 'ESPECIALISTA_PRUEBA_CORREO', 'ESPECIALISTA_PRUEBA_CONTRASENA'];

function fallar(msg) { throw Object.assign(new Error(msg), { claro: true }); }

(async () => {
  const faltan = VARS.filter((v) => !process.env[v] || !process.env[v].trim());
  if (faltan.length) fallar(`Faltan variables de entorno: ${faltan.join(', ')}`);
  for (const v of ['ADMIN_CONTRASENA', 'ESPECIALISTA_PRUEBA_CONTRASENA']) {
    if (process.env[v].length < 8) fallar(`${v} debe tener al menos 8 caracteres`);
  }
  const admin = { nombre: process.env.ADMIN_NOMBRE.trim(), correo: process.env.ADMIN_CORREO.trim().toLowerCase(), clave: process.env.ADMIN_CONTRASENA };
  const esp = { nombre: process.env.ESPECIALISTA_PRUEBA_NOMBRE.trim(), correo: process.env.ESPECIALISTA_PRUEBA_CORREO.trim().toLowerCase(), clave: process.env.ESPECIALISTA_PRUEBA_CONTRASENA };

  const resumen = await tx(async (c) => {
    const nuevo = async ({ nombre, correo, clave }) => (await c.query(
      "INSERT INTO usuario (nombre, correo, contrasena_hash, fecha_registro, estado_cuenta) VALUES ($1, $2, $3, now(), 'ACTIVA') RETURNING id",
      [nombre, correo, await bcrypt.hash(clave, 10)],
    )).rows[0].id;

    // Administrador único.
    const { rows: admins } = await c.query(
      'SELECT u.id, u.correo FROM administrador a JOIN usuario u ON u.id = a.usuario_id ORDER BY u.id',
    );
    let adminId;
    let adminMsg;
    if (admins.length) {
      const mismo = admins.find((a) => a.correo === admin.correo);
      if (!mismo) fallar(`Ya existe un administrador (${admins[0].correo}). IUHN admite un solo administrador; no se creó otro.`);
      adminId = mismo.id;
      adminMsg = `Administrador existente: ${mismo.correo}`;
    } else {
      const { rowCount } = await c.query('SELECT 1 FROM usuario WHERE correo = $1', [admin.correo]);
      if (rowCount) fallar(`El correo ${admin.correo} ya pertenece a otra cuenta`);
      adminId = await nuevo(admin);
      await c.query('INSERT INTO administrador (usuario_id) VALUES ($1)', [adminId]);
      adminMsg = `Administrador creado: ${admin.correo}`;
    }

    // Especialista de prueba.
    // Si ya existe, solo se extiende su agenda (cada despliegue corre este script).
    const { rows: ex } = await c.query('SELECT id FROM usuario WHERE correo = $1', [esp.correo]);
    if (ex.length) {
      const n = await generarDisponibilidad(c, ex[0].id, AGENDA_PRUEBA, { dias: 14 });
      return [adminMsg, `Especialista de prueba existente: ${esp.correo} (${n} horarios nuevos)`];
    }

    const id = await nuevo(esp);
    await c.query(
      `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, tarifa, tarifa_social, zona_horaria)
       VALUES ($1, $2, 'AMBAS', 0, true, 'America/Mexico_City')`,
      [id, CEDULA_PRUEBA],
    );
    await c.query(
      `INSERT INTO solicitud_verificacion (especialista_id, administrador_id, metodo, estado, documento_url, fecha, observaciones)
       VALUES ($1, $2, 'MANUAL', 'VERIFICADO', NULL, now(), 'Cuenta de prueba sin cédula profesional')`,
      [id, adminId],
    );
    await generarDisponibilidad(c, id, AGENDA_PRUEBA, { dias: 14 });
    return [adminMsg, `Especialista de prueba creado: ${esp.correo}`];
  });
  resumen.forEach((l) => console.log(l));
  await pool.end();
})().catch(async (e) => {
  console.error(e.claro ? e.message : e);
  await pool.end().catch(() => {});
  process.exit(1);
});
