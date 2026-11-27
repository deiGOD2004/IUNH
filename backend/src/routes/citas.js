// CU-05 Reservar una cita con bloqueo atómico del horario y aviso por correo.
// cita.especialista_id se toma siempre del horario bloqueado, nunca del cliente,
// para que no pueda contradecir a horario.especialista_id.
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarCorreo } = require('../services/correo');

const router = express.Router();
router.use(requireAuth);

const fmt = (d, tz) => new Date(d).toLocaleString('es-MX', { 
  timeZone: tz || 'America/Mexico_City', 
  dateStyle: 'full', 
  timeStyle: 'short' 
});
router.post('/', requireRol('PACIENTE'), async (req, res, next) => {
  try {
    const horarioId = Number(req.body.horario_id);
    if (!Number.isInteger(horarioId)) throw new HttpError(400, 'horario_id inválido');

    const { cita, horario } = await tx(async (c) => {
      // Bloqueo de la fila: dos pacientes no pueden tomar el mismo horario.
      const { rows } = await c.query(
        `SELECT h.*, ${sqlVerificado('s.usuario_id')} AS verificado, s.zona_horaria,
                u.correo AS correo_especialista, u.nombre AS nombre_especialista
         FROM horario h JOIN especialista s ON s.usuario_id = h.especialista_id
         JOIN usuario u ON u.id = s.usuario_id
         WHERE h.id = $1 FOR UPDATE OF h`,
        [horarioId],
      );
      const h = rows[0];
      if (!h) throw new HttpError(404, 'Horario no encontrado');
      if (!h.verificado) throw new HttpError(409, 'El especialista no está verificado');
      if (h.estado !== 'LIBRE') throw new HttpError(409, 'El horario ya no está disponible');
      if (new Date(h.inicio) <= new Date()) throw new HttpError(409, 'El horario ya pasó');
      await c.query("UPDATE horario SET estado = 'RESERVADO' WHERE id = $1", [h.id]);
      const { rows: ct } = await c.query(
        `INSERT INTO cita (paciente_id, especialista_id, horario_id, estado, fecha_creacion)
         VALUES ($1, $2, $3, 'PENDIENTE', now()) RETURNING *`,
        [req.usuario.id, h.especialista_id, h.id],
      );
      return { cita: ct[0], horario: h };
    });

    // El correo va después del COMMIT: si falla, la reserva se conserva.
    await enviarCorreo(
      horario.correo_especialista,
      'IUHN · Nueva cita por confirmar',
      `Tienes una nueva cita el ${fmt(horario.inicio, horario.zona_horaria)}. Entra a IUHN para confirmarla.`,
    );
    res.status(201).json({ ...cita, inicio: horario.inicio, fin: horario.fin, especialista: horario.nombre_especialista });
  } catch (err) { next(err); }
});

router.get('/mias', requireRol('PACIENTE', 'ESPECIALISTA'), async (req, res, next) => {
  try {
    const campo = req.usuario.rol === 'PACIENTE' ? 'c.paciente_id' : 'c.especialista_id';
    const { rows } = await query(
      `SELECT c.id, c.estado, c.fecha_creacion, h.inicio, h.fin, s.zona_horaria,
              up.nombre AS paciente, ue.nombre AS especialista, c.paciente_id, c.especialista_id
       FROM cita c JOIN horario h ON h.id = c.horario_id
       JOIN especialista s ON s.usuario_id = c.especialista_id
       JOIN usuario up ON up.id = c.paciente_id
       JOIN usuario ue ON ue.id = c.especialista_id
       WHERE ${campo} = $1 ORDER BY h.inicio`,
      [req.usuario.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

async function cargarCita(c, citaId) {
  const { rows } = await c.query(
    `SELECT c.*, h.inicio, s.zona_horaria, up.correo AS correo_paciente
     FROM cita c JOIN horario h ON h.id = c.horario_id
     JOIN especialista s ON s.usuario_id = c.especialista_id
     JOIN usuario up ON up.id = c.paciente_id
     WHERE c.id = $1 FOR UPDATE OF c`,
    [citaId],
  );
  if (!rows[0]) throw new HttpError(404, 'Cita no encontrada');
  return rows[0];
}

router.patch('/:id/confirmar', requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const cita = await tx(async (c) => {
      const ct = await cargarCita(c, req.params.id);
      if (ct.especialista_id !== req.usuario.id) throw new HttpError(403, 'La cita no es tuya');
      if (ct.estado !== 'PENDIENTE') throw new HttpError(409, 'Solo se confirman citas pendientes');
      await c.query("UPDATE cita SET estado = 'CONFIRMADA' WHERE id = $1", [ct.id]);
      return { ...ct, estado: 'CONFIRMADA' };
    });
    await enviarCorreo(cita.correo_paciente, 'IUHN · Cita confirmada',
      `Tu cita del ${fmt(cita.inicio, cita.zona_horaria)} fue confirmada.`);
    res.json({ id: cita.id, estado: cita.estado });
  } catch (err) { next(err); }
});

router.patch('/:id/cancelar', requireRol('PACIENTE', 'ESPECIALISTA'), async (req, res, next) => {
  try {
    const cita = await tx(async (c) => {
      const ct = await cargarCita(c, req.params.id);
      const esDueno = req.usuario.rol === 'PACIENTE' ? ct.paciente_id === req.usuario.id : ct.especialista_id === req.usuario.id;
      if (!esDueno) throw new HttpError(403, 'La cita no es tuya');
      if (!['PENDIENTE', 'CONFIRMADA'].includes(ct.estado)) throw new HttpError(409, 'La cita ya no se puede cancelar');
      await c.query("UPDATE cita SET estado = 'CANCELADA' WHERE id = $1", [ct.id]);
      await c.query("UPDATE horario SET estado = 'LIBRE' WHERE id = $1", [ct.horario_id]);
      return { ...ct, estado: 'CANCELADA' };
    });
    res.json({ id: cita.id, estado: cita.estado });
  } catch (err) { next(err); }
});

module.exports = router;
