// Publica los artículos del blog (src/scripts/articulosBlog.js) con el autor
// "Equipo editorial IUHN": un especialista institucional que no atiende pacientes
// (no aparece en la búsqueda ni en las recomendaciones) y no puede iniciar sesión
// (contraseña aleatoria que no se guarda en ningún lado).
// Idempotente: no duplica el autor ni los artículos (se buscan por título).
require('dotenv').config();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool, tx } = require('../db');
const { validarArticulo } = require('../services/articulos');
const ARTICULOS = require('./articulosBlog');

const EDITORIAL = { nombre: 'Equipo editorial IUHN', correo: 'editorial@iuhn.mx', cedula: 'EDITORIAL-IUHN' };

(async () => {
  const lineas = await tx(async (c) => {
    const out = [];
    let { rows } = await c.query('SELECT usuario_id FROM especialista WHERE cedula_profesional = $1', [EDITORIAL.cedula]);
    let autor = rows[0]?.usuario_id;
    if (!autor) {
      const hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
      ({ rows } = await c.query(
        `INSERT INTO usuario (nombre, correo, contrasena_hash, fecha_registro, estado_cuenta)
         VALUES ($1, $2, $3, now(), 'ACTIVA') RETURNING id`,
        [EDITORIAL.nombre, EDITORIAL.correo, hash],
      ));
      autor = rows[0].id;
      await c.query(
        `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, tarifa, tarifa_social, zona_horaria)
         VALUES ($1, $2, 'EN_LINEA', 0, false, 'America/Mexico_City')`,
        [autor, EDITORIAL.cedula],
      );
      // Verificado para poder publicar (CU-06); es una cuenta institucional, sin cédula.
      await c.query(
        `INSERT INTO solicitud_verificacion (especialista_id, administrador_id, metodo, estado, documento_url, fecha, observaciones)
         VALUES ($1, (SELECT min(usuario_id) FROM administrador), 'MANUAL', 'VERIFICADO', NULL, now(), 'Cuenta institucional del blog (no atiende pacientes)')`,
        [autor],
      );
      out.push(`Autor creado: ${EDITORIAL.nombre}`);
    }
    for (const a of ARTICULOS) {
      const datos = validarArticulo(a);
      const { rows: ya } = await c.query('SELECT id FROM articulo WHERE titulo = $1', [datos.titulo]);
      if (ya[0]) { out.push(`Ya existía: #${ya[0].id} · ${datos.titulo}`); continue; }
      const { rows: n } = await c.query(
        "INSERT INTO articulo (autor_id, titulo, contenido, fecha_publicacion, estado) VALUES ($1, $2, $3, current_date, 'PUBLICADO') RETURNING id",
        [autor, datos.titulo, datos.contenido],
      );
      out.push(`Publicado: #${n[0].id} · ${datos.titulo}`);
    }
    return out;
  });
  lineas.forEach((l) => console.log(l));
  await pool.end();
})().catch(async (e) => {
  console.error(e.message || e);
  await pool.end().catch(() => {});
  process.exit(1);
});
