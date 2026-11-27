// Notificaciones del usuario en sesión (paciente, especialista o administrador).
const express = require('express');
const { query } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM notificacion WHERE usuario_id = $1 ORDER BY fecha DESC, id DESC LIMIT 50',
      [req.usuario.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/no-leidas', async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT count(*)::int AS total FROM notificacion WHERE usuario_id = $1 AND NOT leida',
      [req.usuario.id],
    );
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/leidas', async (req, res, next) => {
  try {
    const { rowCount } = await query(
      'UPDATE notificacion SET leida = true WHERE usuario_id = $1 AND NOT leida',
      [req.usuario.id],
    );
    res.json({ actualizadas: rowCount });
  } catch (err) { next(err); }
});

router.patch('/:id/leida', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT usuario_id FROM notificacion WHERE id = $1', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'Notificación no encontrada');
    if (rows[0].usuario_id !== req.usuario.id) throw new HttpError(403, 'La notificación no es tuya');
    const { rows: act } = await query('UPDATE notificacion SET leida = true WHERE id = $1 RETURNING *', [req.params.id]);
    res.json(act[0]);
  } catch (err) { next(err); }
});

module.exports = router;
