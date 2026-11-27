// CU-06 Publicar artículo (blog con revisión del administrador). RF-10 y RF-11.
// Estados (estado_articulo_t): BORRADOR → EN_REVISION → PUBLICADO, o de regreso a BORRADOR.
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarCorreo } = require('../services/correo');
const { notificar } = require('../services/notificaciones');
const { validarArticulo } = require('../services/articulos');

const router = express.Router();

const PRUEBA = "s.cedula_profesional = 'PRUEBA-SIN-CEDULA' AS cuenta_prueba";

// RF-11: blog público, solo PUBLICADO, del más reciente al más antiguo.
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id, a.titulo, left(a.contenido, 200) AS extracto, a.fecha_publicacion,
              u.nombre AS autor, ${PRUEBA}
       FROM articulo a JOIN especialista s ON s.usuario_id = a.autor_id
       JOIN usuario u ON u.id = a.autor_id
       WHERE a.estado = 'PUBLICADO'
       ORDER BY a.fecha_publicacion DESC, a.id DESC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Especialista: todos sus artículos con su estado.
router.get('/yo/mios', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM articulo WHERE autor_id = $1 ORDER BY id DESC',
      [req.usuario.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Administrador: artículos en revisión.
router.get('/admin/pendientes', requireAuth, requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.*, u.nombre AS autor, u.correo, ${PRUEBA}
       FROM articulo a JOIN especialista s ON s.usuario_id = a.autor_id
       JOIN usuario u ON u.id = a.autor_id
       WHERE a.estado = 'EN_REVISION' ORDER BY a.id`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.patch('/admin/:id', requireAuth, requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { aprobar } = req.body;
    const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
    if (typeof aprobar !== 'boolean') throw new HttpError(400, 'Indica si publicas o regresas el artículo');
    if (!aprobar && !motivo) throw new HttpError(400, 'Explica el motivo para regresar el artículo');
    const art = await tx(async (c) => {
      const { rows } = await c.query('SELECT * FROM articulo WHERE id = $1 FOR UPDATE', [req.params.id]);
      const a = rows[0];
      if (!a) throw new HttpError(404, 'Artículo no encontrado');
      if (a.estado !== 'EN_REVISION') throw new HttpError(409, 'El artículo no está en revisión');
      const { rows: act } = await c.query(
        aprobar
          ? "UPDATE articulo SET estado = 'PUBLICADO', fecha_publicacion = current_date WHERE id = $1 RETURNING *"
          : "UPDATE articulo SET estado = 'BORRADOR' WHERE id = $1 RETURNING *",
        [a.id],
      );
      await notificar(c, {
        usuarioId: a.autor_id,
        tipo: aprobar ? 'ARTICULO_PUBLICADO' : 'ARTICULO_REGRESADO',
        titulo: aprobar ? 'Tu artículo fue publicado' : 'Tu artículo regresó a borrador',
        mensaje: aprobar ? `"${a.titulo}" ya está en el blog.` : `"${a.titulo}": ${motivo}`,
      });
      const { rows: u } = await c.query('SELECT correo FROM usuario WHERE id = $1', [a.autor_id]);
      return { ...act[0], correo: u[0].correo };
    });
    const { correo, ...respuesta } = art;
    await enviarCorreo(
      correo,
      aprobar ? 'IUHN · Tu artículo fue publicado' : 'IUHN · Tu artículo necesita cambios',
      aprobar ? `"${art.titulo}" ya es visible en el blog.` : `"${art.titulo}" regresó a borrador. Motivo: ${motivo}`,
    );
    res.json(respuesta);
  } catch (err) { next(err); }
});

// RF-11: un artículo publicado completo.
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id, a.titulo, a.contenido, a.fecha_publicacion, u.nombre AS autor, ${PRUEBA}
       FROM articulo a JOIN especialista s ON s.usuario_id = a.autor_id
       JOIN usuario u ON u.id = a.autor_id
       WHERE a.id = $1 AND a.estado = 'PUBLICADO'`,
      [req.params.id],
    );
    if (!rows[0]) throw new HttpError(404, 'Artículo no encontrado');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// RF-10: solo un especialista verificado escribe.
async function exigirVerificado(usuarioId) {
  const { rows } = await query(
    `SELECT ${sqlVerificado('s.usuario_id')} AS verificado FROM especialista s WHERE s.usuario_id = $1`,
    [usuarioId],
  );
  if (!rows[0]?.verificado) throw new HttpError(403, 'Solo un especialista verificado puede escribir en el blog');
}

// Carga un artículo propio en BORRADOR (404 / 403 / 409 según el caso).
async function propioEnBorrador(c, id, usuarioId) {
  const { rows } = await c.query('SELECT * FROM articulo WHERE id = $1 FOR UPDATE', [id]);
  const a = rows[0];
  if (!a) throw new HttpError(404, 'Artículo no encontrado');
  if (a.autor_id !== usuarioId) throw new HttpError(403, 'El artículo no es tuyo');
  if (a.estado !== 'BORRADOR') throw new HttpError(409, 'Solo se modifica un artículo en borrador');
  return a;
}

router.post('/', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    await exigirVerificado(req.usuario.id);
    const { titulo, contenido } = validarArticulo(req.body);
    const { rows } = await query(
      `INSERT INTO articulo (autor_id, titulo, contenido, fecha_publicacion, estado)
       VALUES ($1, $2, $3, NULL, 'BORRADOR') RETURNING *`,
      [req.usuario.id, titulo, contenido],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.put('/:id', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const datos = validarArticulo(req.body);
    const art = await tx(async (c) => {
      const a = await propioEnBorrador(c, req.params.id, req.usuario.id);
      const { rows } = await c.query(
        'UPDATE articulo SET titulo = $1, contenido = $2 WHERE id = $3 RETURNING *',
        [datos.titulo, datos.contenido, a.id],
      );
      return rows[0];
    });
    res.json(art);
  } catch (err) { next(err); }
});

router.delete('/:id', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    await tx(async (c) => {
      const a = await propioEnBorrador(c, req.params.id, req.usuario.id);
      await c.query('DELETE FROM articulo WHERE id = $1', [a.id]);
    });
    res.status(204).end();
  } catch (err) { next(err); }
});

router.post('/:id/enviar', requireAuth, requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    await exigirVerificado(req.usuario.id);
    const art = await tx(async (c) => {
      const a = await propioEnBorrador(c, req.params.id, req.usuario.id);
      const { rows } = await c.query("UPDATE articulo SET estado = 'EN_REVISION' WHERE id = $1 RETURNING *", [a.id]);
      return rows[0];
    });
    res.json(art);
  } catch (err) { next(err); }
});

module.exports = router;
