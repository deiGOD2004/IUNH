// CU-05 Reservar una cita con bloqueo atómico del horario y aviso por correo.
// cita.especialista_id se toma siempre del horario bloqueado, nunca del cliente,
// para que no pueda contradecir a horario.especialista_id.
// Mejoras: estado POR_CONFIRMAR, notificaciones en la app (reservar, confirmar,
// cancelar), liga de Google Calendar y descarga .ics.
const express = require('express');
const { query, tx, sqlVerificado } = require('../db');
const { HttpError } = require('../errors');
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarCorreo } = require('../services/correo');
const { notificar } = require('../services/notificaciones');
const { ligaGoogleCalendar, generarICS } = require('../services/calendario');

const router = express.Router();
router.use(requireAuth);

const fmt = (d, tz) => new Date(d).toLocaleString('es-MX', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' });
const ACTIVAS = ['POR_CONFIRMAR', 'CONFIRMADA'];

const datosEvento = (c) => ({
  titulo: `Cita IUHN con ${c.especialista}`,
  inicio: c.inicio,
  fin: c.fin,
  detalles: `Modalidad: ${c.modalidad === 'PRESENCIAL' ? 'presencial' : c.modalidad === 'EN_LINEA' ? 'en línea' : 'en línea o presencial'}. `
    + 'IUHN orienta y conecta; no sustituye la atención de urgencia (Línea de la Vida 800 911 2000).',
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
         VALUES ($1, $2, $3, 'POR_CONFIRMAR', now()) RETURNING *`,
        [req.usuario.id, h.especialista_id, h.id],
      );
      const { rows: p } = await c.query('SELECT nombre FROM usuario WHERE id = $1', [req.usuario.id]);
      await notificar(c, {
        usuarioId: h.especialista_id,
        citaId: ct[0].id,
        tipo: 'CITA_RESERVADA',
        titulo: 'Nueva cita por confirmar',
        mensaje: `${p[0].nombre} reservó una cita el ${fmt(h.inicio, h.zona_horaria)}. Confírmala desde tu panel.`,
      });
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

// Paciente: sus citas con los datos del especialista (foto, enfoques, modalidad, tarifa).
// Especialista: sus citas con el nombre del paciente y su última evaluación (RNF-10).
router.get('/mias', requireRol('PACIENTE', 'ESPECIALISTA'), async (req, res, next) => {
  try {
    const campo = req.usuario.rol === 'PACIENTE' ? 'c.paciente_id' : 'c.especialista_id';
    const { rows } = await query(
      `SELECT c.id, c.estado, c.fecha_creacion, h.inicio, h.fin, s.zona_horaria,
              up.nombre AS paciente, ue.nombre AS especialista, c.paciente_id, c.especialista_id,
              s.foto_url, s.modalidad, s.tarifa, s.tarifa_social,
              COALESCE((SELECT array_agg(e.nombre ORDER BY e.nombre) FROM especialista_enfoque se
                        JOIN enfoque e ON e.id = se.enfoque_id WHERE se.especialista_id = s.usuario_id), '{}') AS enfoques,
              (SELECT ev.id FROM evaluacion_emocional ev WHERE ev.paciente_id = c.paciente_id
               ORDER BY ev.fecha DESC, ev.id DESC LIMIT 1) AS evaluacion_id
       FROM cita c JOIN horario h ON h.id = c.horario_id
       JOIN especialista s ON s.usuario_id = c.especialista_id
       JOIN usuario up ON up.id = c.paciente_id
       JOIN usuario ue ON ue.id = c.especialista_id
       WHERE ${campo} = $1 ORDER BY h.inicio`,
      [req.usuario.id],
    );
    const ahora = new Date();
    res.json(rows.map((c) => {
      const proxima = new Date(c.fin) > ahora && ACTIVAS.includes(c.estado);
      const fila = {
        ...c,
        proxima,
        puede_cancelar: proxima,
        google_calendar: c.estado === 'CONFIRMADA' ? ligaGoogleCalendar(datosEvento(c)) : null,
      };
      // El especialista solo ve la evaluación si la cita sigue activa (RNF-10).
      if (req.usuario.rol === 'PACIENTE' || c.estado === 'CANCELADA') delete fila.evaluacion_id;
      return fila;
    }));
  } catch (err) { next(err); }
});

async function cargarCita(c, citaId) {
  const { rows } = await c.query(
    `SELECT c.*, h.inicio, h.fin, s.zona_horaria, s.modalidad,
            up.correo AS correo_paciente, up.nombre AS paciente,
            ue.correo AS correo_especialista, ue.nombre AS especialista
     FROM cita c JOIN horario h ON h.id = c.horario_id
     JOIN especialista s ON s.usuario_id = c.especialista_id
     JOIN usuario up ON up.id = c.paciente_id
     JOIN usuario ue ON ue.id = c.especialista_id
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
      if (ct.estado !== 'POR_CONFIRMAR') throw new HttpError(409, 'Solo se confirman citas por confirmar');
      await c.query("UPDATE cita SET estado = 'CONFIRMADA' WHERE id = $1", [ct.id]);
      await notificar(c, {
        usuarioId: ct.paciente_id,
        citaId: ct.id,
        tipo: 'CITA_CONFIRMADA',
        titulo: 'Tu cita fue confirmada',
        mensaje: `${ct.especialista} confirmó tu cita del ${fmt(ct.inicio, ct.zona_horaria)}.`,
      });
      return { ...ct, estado: 'CONFIRMADA' };
    });
    await enviarCorreo(cita.correo_paciente, 'IUHN · Cita confirmada',
      `Tu cita del ${fmt(cita.inicio, cita.zona_horaria)} fue confirmada.\n`
      + `Agrégala a tu calendario: ${ligaGoogleCalendar(datosEvento(cita))}`);
    res.json({ id: cita.id, estado: cita.estado });
  } catch (err) { next(err); }
});

router.patch('/:id/cancelar', requireRol('PACIENTE', 'ESPECIALISTA'), async (req, res, next) => {
  try {
    const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo.trim().slice(0, 300) : '';
    const cita = await tx(async (c) => {
      const ct = await cargarCita(c, req.params.id);
      const esPaciente = req.usuario.rol === 'PACIENTE';
      const esDueno = esPaciente ? ct.paciente_id === req.usuario.id : ct.especialista_id === req.usuario.id;
      if (!esDueno) throw new HttpError(403, 'La cita no es tuya');
      if (!ACTIVAS.includes(ct.estado)) throw new HttpError(409, 'La cita ya no se puede cancelar');
      await c.query("UPDATE cita SET estado = 'CANCELADA' WHERE id = $1", [ct.id]);
      await c.query("UPDATE horario SET estado = 'LIBRE' WHERE id = $1", [ct.horario_id]);
      // Se avisa a la otra parte de la cita.
      const quien = esPaciente ? ct.paciente : ct.especialista;
      const mensaje = `${quien} canceló la cita del ${fmt(ct.inicio, ct.zona_horaria)}.${motivo ? ` Motivo: ${motivo}` : ''}`;
      await notificar(c, {
        usuarioId: esPaciente ? ct.especialista_id : ct.paciente_id,
        citaId: ct.id,
        tipo: 'CITA_CANCELADA',
        titulo: 'Cita cancelada',
        mensaje,
      });
      return { ...ct, estado: 'CANCELADA', mensaje, destino: esPaciente ? ct.correo_especialista : ct.correo_paciente };
    });
    await enviarCorreo(cita.destino, 'IUHN · Cita cancelada', cita.mensaje);
    res.json({ id: cita.id, estado: cita.estado });
  } catch (err) { next(err); }
});

// El especialista marca como completada una cita confirmada que ya ocurrió.
router.patch('/:id/completar', requireRol('ESPECIALISTA'), async (req, res, next) => {
  try {
    const cita = await tx(async (c) => {
      const ct = await cargarCita(c, req.params.id);
      if (ct.especialista_id !== req.usuario.id) throw new HttpError(403, 'La cita no es tuya');
      if (ct.estado !== 'CONFIRMADA') throw new HttpError(409, 'Solo se completan citas confirmadas');
      if (new Date(ct.inicio) > new Date()) throw new HttpError(409, 'La cita todavía no ocurre');
      await c.query("UPDATE cita SET estado = 'COMPLETADA' WHERE id = $1", [ct.id]);
      return { ...ct, estado: 'COMPLETADA' };
    });
    res.json({ id: cita.id, estado: cita.estado });
  } catch (err) { next(err); }
});

// Descarga .ics: solo el paciente o el especialista de la cita.
router.get('/:id/ics', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT c.*, h.inicio, h.fin, s.modalidad, ue.nombre AS especialista
       FROM cita c JOIN horario h ON h.id = c.horario_id
       JOIN especialista s ON s.usuario_id = c.especialista_id
       JOIN usuario ue ON ue.id = c.especialista_id WHERE c.id = $1`,
      [req.params.id],
    );
    const c = rows[0];
    if (!c) throw new HttpError(404, 'Cita no encontrada');
    if (![c.paciente_id, c.especialista_id].includes(req.usuario.id)) throw new HttpError(403, 'La cita no es tuya');
    res.set('Content-Type', 'text/calendar; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="cita-iuhn-${c.id}.ics"`);
    res.send(generarICS({ uid: `cita-${c.id}@iuhn.mx`, ...datosEvento(c) }));
  } catch (err) { next(err); }
});

module.exports = router;
