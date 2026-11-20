// CU-04 Verificar especialista: el especialista envía su solicitud, el sistema
// ejecuta verificar(servicio) automáticamente y el administrador da el último paso
// (confirma, aprueba o rechaza). Ninguna solicitud se aprueba sola (RNF-05).
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const { verificar, resumenCriterios, METODOS } = require('../services/verificacion');
const { notificar } = require('../services/notificaciones');
const { enviarCorreo } = require('../services/correo');

const router = express.Router();
router.use(requireAuth);

// Especialista: crea su solicitud.
router.post('/solicitudes', requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { metodo, documento_url: documentoUrl } = req.body;
    if (!METODOS.includes(metodo)) throw new HttpError(400, 'Método de verificación inválido');
    if (metodo !== 'CONSULTA_SEP' && !documentoUrl) {
      throw new HttpError(400, 'Adjunta la liga al documento o a la imagen del código QR de la cédula');
    }
    const { rows: esp } = await query(
      `SELECT s.cedula_profesional, u.nombre, ${sqlVerificado('s.usuario_id')} AS verificado
       FROM especialista s JOIN usuario u ON u.id = s.usuario_id WHERE s.usuario_id = $1`,
      [req.usuario.id],
    );
    if (esp[0].verificado) throw new HttpError(409, 'Tu cédula ya está verificada');
    const { rowCount: abiertas } = await query(
      "SELECT 1 FROM solicitud_verificacion WHERE especialista_id = $1 AND estado = 'PENDIENTE'",
      [req.usuario.id],
    );
    if (abiertas) throw new HttpError(409, 'Ya tienes una solicitud pendiente');

    // Verificación automática al crear la solicitud; el resultado queda en observaciones.
    let observaciones = null;
    if (metodo !== 'MANUAL') {
      const r = await verificar({ metodo, documento_url: documentoUrl }, esp[0].cedula_profesional, esp[0].nombre);
      observaciones = `${r.observacion}. ${r.detalle}`;
      if (r.criterios.length) observaciones += `. Criterios: ${resumenCriterios(r.criterios)}`;
      if (r.coincide === null && metodo === 'CONSULTA_SEP') observaciones += '. Pasa a revisión manual.';
    }
    const { rows } = await query(
      `INSERT INTO solicitud_verificacion (especialista_id, metodo, estado, documento_url, fecha, observaciones)
       VALUES ($1, $2, 'PENDIENTE', $3, now(), $4) RETURNING *`,
      [req.usuario.id, metodo, documentoUrl || null, observaciones],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/solicitudes/mias', requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM solicitud_verificacion WHERE especialista_id = $1 ORDER BY fecha DESC',
      [req.usuario.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Administrador: lista y resuelve solicitudes.
router.get('/admin/solicitudes', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const estado = req.query.estado || 'PENDIENTE';
    const { rows } = await query(
      `SELECT sv.*, u.nombre, u.correo, s.cedula_profesional
       FROM solicitud_verificacion sv
       JOIN especialista s ON s.usuario_id = sv.especialista_id
       JOIN usuario u ON u.id = s.usuario_id
       WHERE sv.estado = $1
       -- Primero las que el sistema ya comprobó (coincide), luego las demás.
       ORDER BY COALESCE(sv.observaciones LIKE '[AUTO] Coincide%', false) DESC, sv.fecha`,
      [estado],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Paso "verificar(servicio)" del diagrama: consulta el servicio según el método.
// No cambia el estado; solo informa al administrador para que decida.
router.post('/admin/solicitudes/:id/verificar', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT sv.*, s.cedula_profesional, u.nombre FROM solicitud_verificacion sv
       JOIN especialista s ON s.usuario_id = sv.especialista_id
       JOIN usuario u ON u.id = s.usuario_id WHERE sv.id = $1`,
      [req.params.id],
    );
    const s = rows[0];
    if (!s) throw new HttpError(404, 'Solicitud no encontrada');
    res.json({ solicitud_id: s.id, cedula: s.cedula_profesional, ...(await verificar(s, s.cedula_profesional, s.nombre)) });
  } catch (err) { next(err); }
});

router.patch('/admin/solicitudes/:id', requireRol('ADMINISTRADOR'), async (req, res, next) => {
  try {
    const { aprobar, observaciones } = req.body;
    if (typeof aprobar !== 'boolean') throw new HttpError(400, 'Indica si apruebas o rechazas');
    if (!aprobar && !observaciones) throw new HttpError(400, 'Explica el motivo del rechazo');
    const nuevo = aprobar ? 'VERIFICADO' : 'RECHAZADO';
    // El estado del especialista se deduce de sus solicitudes: basta con actualizar esta.
    const solicitud = await tx(async (c) => {
      const { rows } = await c.query('SELECT * FROM solicitud_verificacion WHERE id = $1 FOR UPDATE', [req.params.id]);
      const s = rows[0];
      if (!s) throw new HttpError(404, 'Solicitud no encontrada');
      if (s.estado !== 'PENDIENTE') throw new HttpError(409, 'La solicitud ya fue resuelta');
      const { rows: act } = await c.query(
        `UPDATE solicitud_verificacion SET estado = $1, administrador_id = $2,
                observaciones = CASE WHEN $3::text IS NULL THEN observaciones
                                     WHEN observaciones IS NULL THEN $3
                                     ELSE observaciones || E'\n' || $3 END
         WHERE id = $4 RETURNING *`,
        [nuevo, req.usuario.id, observaciones || null, s.id],
      );
      await notificar(c, {
        usuarioId: s.especialista_id,
        tipo: aprobar ? 'VERIFICACION_APROBADA' : 'VERIFICACION_RECHAZADA',
        titulo: aprobar ? 'Tu cédula fue verificada' : 'Tu solicitud de verificación fue rechazada',
        mensaje: aprobar ? 'Tu perfil ya es visible para los pacientes.' : `Motivo: ${observaciones}`,
      });
      const { rows: u } = await c.query('SELECT correo FROM usuario WHERE id = $1', [s.especialista_id]);
      return { ...act[0], correo: u[0].correo };
    });
    // El aviso va después del COMMIT: si el correo falla, la decisión se conserva.
    const { correo, ...respuesta } = solicitud;
    await enviarCorreo(
      correo,
      aprobar ? 'IUHN · Tu cédula fue verificada' : 'IUHN · Tu solicitud de verificación fue rechazada',
      aprobar ? 'Tu perfil ya es visible para los pacientes.' : `Motivo: ${observaciones}. Puedes enviar una nueva solicitud.`,
    );
    res.json(respuesta);
  } catch (err) { next(err); }
});

module.exports = router;
