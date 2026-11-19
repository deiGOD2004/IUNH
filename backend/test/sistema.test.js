// Pruebas de aceptación de los casos de uso agregados en la versión 3:
// CU-06 Publicar artículo (RF-10, RF-11), CU-07 Gestionar reportes (RF-12),
// notificaciones, calendario (.ics y Google Calendar), foto de perfil,
// verificación automática de la cédula y consentimiento.
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

process.env.UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'iuhn-up-'));
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');
const { enviados } = require('../src/services/correo');
const { consultaSEP } = require('../src/services/verificacion');
const { ligaGoogleCalendar, generarICS } = require('../src/services/calendario');

const api = request(app);
const run = (s) => execFileSync('node', [path.join(__dirname, '../src/scripts', s)], { env: process.env, stdio: 'ignore' });
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const login = async (correo) => (await api.post('/api/auth/login').send({ correo, contrasena: 'Iuhn2026!' })).body.token;

let tAdmin; let tLaura; let tPac; let tPaola;

before(async () => {
  run('initDb.js'); run('seed.js');
  tAdmin = await login('admin@demo.iuhn.mx');
  tLaura = await login('laura@demo.iuhn.mx');
  tPac = await login('paciente@demo.iuhn.mx');
  tPaola = await login('paola@demo.iuhn.mx');
});
after(() => pool.end());

async function primerHorario(espId) {
  const { body } = await api.get(`/api/especialistas/${espId}/horarios`).set(auth(tPac));
  return body[0];
}
const idDe = async (correo) => (await pool.query('SELECT id FROM usuario WHERE correo = $1', [correo])).rows[0].id;

test('CU-06 blog: borrador → revisión → publicación con reglas de acceso y validación', async () => {
  let r = await api.get('/api/articulos');
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 2, 'dos artículos de demostración');
  assert.ok(new Date(r.body[0].fecha_publicacion) >= new Date(r.body[1].fecha_publicacion), 'recientes primero');

  r = await api.post('/api/articulos').set(auth(tPaola)).send({ titulo: 'Un título válido', contenido: 'x'.repeat(60) });
  assert.equal(r.status, 403, 'especialista no verificado');
  r = await api.post('/api/articulos').set(auth(tPac)).send({ titulo: 'Un título válido', contenido: 'x'.repeat(60) });
  assert.equal(r.status, 403, 'un paciente no escribe');
  r = await api.post('/api/articulos').set(auth(tLaura)).send({ titulo: 'Hola', contenido: 'x'.repeat(60) });
  assert.equal(r.status, 400, 'título corto');
  r = await api.post('/api/articulos').set(auth(tLaura)).send({ titulo: 'Título correcto', contenido: 'corto' });
  assert.equal(r.status, 400, 'contenido corto');

  r = await api.post('/api/articulos').set(auth(tLaura)).send({ titulo: '  Dormir bien y estado de ánimo  ', contenido: 'Contenido informativo de prueba. '.repeat(3) });
  assert.equal(r.status, 201);
  assert.equal(r.body.estado, 'BORRADOR');
  assert.equal(r.body.titulo, 'Dormir bien y estado de ánimo', 'se recorta con trim');
  const id = r.body.id;

  r = await api.put(`/api/articulos/${id}`).set(auth(await login('jorge@demo.iuhn.mx'))).send({ titulo: 'Otro título', contenido: 'y'.repeat(60) });
  assert.equal(r.status, 403, 'artículo ajeno');
  r = await api.put('/api/articulos/99999').set(auth(tLaura)).send({ titulo: 'Otro título', contenido: 'y'.repeat(60) });
  assert.equal(r.status, 404);

  r = await api.post(`/api/articulos/${id}/enviar`).set(auth(tLaura));
  assert.equal(r.body.estado, 'EN_REVISION');
  assert.ok(!(await api.get('/api/articulos')).body.some((a) => a.id === id), 'no es público en revisión');
  r = await api.get(`/api/articulos/${id}`);
  assert.equal(r.status, 404);

  r = await api.patch(`/api/articulos/admin/${id}`).set(auth(tPac)).send({ aprobar: true });
  assert.equal(r.status, 403, 'un paciente no aprueba');
  r = await api.patch(`/api/articulos/admin/${id}`).set(auth(tAdmin)).send({ aprobar: false });
  assert.equal(r.status, 400, 'regresar sin motivo');
  r = await api.get('/api/articulos/admin/pendientes').set(auth(tAdmin));
  assert.ok(r.body.some((a) => a.id === id));

  enviados.length = 0;
  r = await api.patch(`/api/articulos/admin/${id}`).set(auth(tAdmin)).send({ aprobar: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.estado, 'PUBLICADO');
  assert.ok(r.body.fecha_publicacion);
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].destino, 'laura@demo.iuhn.mx');
  r = await api.get(`/api/articulos/${id}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.autor, 'Laura Méndez Ruiz');
  assert.equal((await api.get('/api/articulos')).body[0].id, id, 'el más reciente primero');

  r = await api.put(`/api/articulos/${id}`).set(auth(tLaura)).send({ titulo: 'Cambio tardío', contenido: 'z'.repeat(60) });
  assert.equal(r.status, 409, 'publicado ya no se edita');
  r = await api.delete(`/api/articulos/${id}`).set(auth(tLaura));
  assert.equal(r.status, 409);

  // Regresar a borrador con motivo y borrarlo.
  r = await api.post('/api/articulos').set(auth(tLaura)).send({ titulo: 'Para regresar', contenido: 'w'.repeat(60) });
  const id2 = r.body.id;
  await api.post(`/api/articulos/${id2}/enviar`).set(auth(tLaura));
  r = await api.patch(`/api/articulos/admin/${id2}`).set(auth(tAdmin)).send({ aprobar: false, motivo: 'Agrega fuentes' });
  assert.equal(r.body.estado, 'BORRADOR');
  r = await api.delete(`/api/articulos/${id2}`).set(auth(tLaura));
  assert.equal(r.status, 204);
});

test('Notificaciones: reservar → confirmar → cancelar avisan a la persona correcta', async () => {
  const lauraId = await idDe('laura@demo.iuhn.mx');
  const pacId = await idDe('paciente@demo.iuhn.mx');
  const h = await primerHorario(lauraId);
  enviados.length = 0;
  let r = await api.post('/api/citas').set(auth(tPac)).send({ horario_id: h.id });
  assert.equal(r.status, 201);
  assert.equal(r.body.estado, 'POR_CONFIRMAR');
  const citaId = r.body.id;

  r = await api.get('/api/notificaciones/no-leidas').set(auth(tLaura));
  assert.ok(r.body.total >= 1);
  r = await api.get('/api/notificaciones').set(auth(tLaura));
  assert.equal(r.body[0].tipo, 'CITA_RESERVADA');
  assert.equal(r.body[0].titulo, 'Nueva cita por confirmar');
  assert.equal(r.body[0].cita_id, citaId);
  const notifLaura = r.body[0].id;

  r = await api.patch(`/api/notificaciones/${notifLaura}/leida`).set(auth(tPac));
  assert.equal(r.status, 403, 'solo el dueño la marca');
  r = await api.patch(`/api/notificaciones/${notifLaura}/leida`).set(auth(tLaura));
  assert.equal(r.body.leida, true);

  r = await api.patch(`/api/citas/${citaId}/confirmar`).set(auth(tLaura));
  assert.equal(r.body.estado, 'CONFIRMADA');
  r = await api.get('/api/notificaciones').set(auth(tPac));
  assert.equal(r.body[0].tipo, 'CITA_CONFIRMADA');
  assert.equal(r.body[0].usuario_id, pacId);

  r = await api.patch(`/api/citas/${citaId}/cancelar`).set(auth(tPac)).send({ motivo: 'Me surgió un viaje' });
  assert.equal(r.body.estado, 'CANCELADA');
  r = await api.get('/api/notificaciones').set(auth(tLaura));
  assert.equal(r.body[0].tipo, 'CITA_CANCELADA');
  assert.match(r.body[0].mensaje, /Me surgió un viaje/);
  assert.deepEqual(enviados.map((e) => e.destino), ['laura@demo.iuhn.mx', 'paciente@demo.iuhn.mx', 'laura@demo.iuhn.mx']);

  r = await api.patch('/api/notificaciones/leidas').set(auth(tPac));
  r = await api.get('/api/notificaciones/no-leidas').set(auth(tPac));
  assert.equal(r.body.total, 0);
});

test('Calendario: liga de Google Calendar y .ics en UTC; solo los participantes descargan el .ics', async () => {
  const inicio = new Date('2026-12-01T16:00:00Z');
  const fin = new Date('2026-12-01T17:00:00Z');
  const liga = new URL(ligaGoogleCalendar({ titulo: 'Cita', inicio, fin }));
  assert.equal(liga.hostname, 'calendar.google.com');
  assert.equal(liga.searchParams.get('action'), 'TEMPLATE');
  assert.equal(liga.searchParams.get('dates'), '20261201T160000Z/20261201T170000Z');
  const ics = generarICS({ uid: 'x@iuhn.mx', titulo: 'Cita, IUHN', inicio, fin });
  assert.match(ics, /DTSTART:20261201T160000Z\r\n/);
  assert.match(ics, /DTEND:20261201T170000Z\r\n/);
  assert.match(ics, /SUMMARY:Cita\\, IUHN/);

  const lauraId = await idDe('laura@demo.iuhn.mx');
  const h = await primerHorario(lauraId);
  let r = await api.post('/api/citas').set(auth(tPac)).send({ horario_id: h.id });
  const citaId = r.body.id;
  await api.patch(`/api/citas/${citaId}/confirmar`).set(auth(tLaura));
  r = await api.get(`/api/citas/${citaId}/ics`).set(auth(tPac));
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/calendar/);
  const utc = new Date(h.inicio).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  assert.ok(r.text.includes(`DTSTART:${utc}`));
  r = await api.get(`/api/citas/${citaId}/ics`).set(auth(tLaura));
  assert.equal(r.status, 200);
  r = await api.get(`/api/citas/${citaId}/ics`).set(auth(await login('jorge@demo.iuhn.mx')));
  assert.equal(r.status, 403, 'otro especialista no');
  r = await api.get('/api/citas/mias').set(auth(tPac));
  const c = r.body.find((x) => x.id === citaId);
  assert.ok(c.google_calendar.startsWith('https://calendar.google.com/calendar/render?'));
  assert.ok(c.google_calendar.includes(utc));
});

test('Mis citas del paciente: solo las suyas, con foto, enfoques, modalidad, tarifa y si se puede cancelar', async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
  let r = await api.post('/api/especialistas/yo/foto').set(auth(tLaura)).attach('foto', Buffer.from('no soy imagen'), { filename: 'a.png', contentType: 'image/png' });
  assert.equal(r.status, 400, 'firma inválida');
  r = await api.post('/api/especialistas/yo/foto').set(auth(tLaura)).attach('foto', png, { filename: 'a.gif', contentType: 'image/gif' });
  assert.equal(r.status, 400, 'tipo no permitido');
  r = await api.post('/api/especialistas/yo/foto').set(auth(tLaura)).attach('foto', Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]), { filename: 'g.png', contentType: 'image/png' });
  assert.equal(r.status, 400, 'más de 2 MB');
  r = await api.post('/api/especialistas/yo/foto').set(auth(tLaura)).attach('foto', png, { filename: 'yo.png', contentType: 'image/png' });
  assert.equal(r.status, 201);
  assert.match(r.body.foto_url, /^\/uploads\/fotos\/[0-9a-f]{32}\.png$/);
  const foto = r.body.foto_url;
  r = await api.get(foto);
  assert.equal(r.status, 200);

  // Otro paciente con su propia cita.
  const reg = await api.post('/api/auth/registro/paciente').send({
    nombre: 'Otra Paciente', correo: 'otra@prueba.mx', contrasena: 'segura123', fecha_nacimiento: '1995-02-02', acepta_consentimiento: true,
  });
  const tOtra = reg.body.token;
  const h = await primerHorario(await idDe('jorge@demo.iuhn.mx'));
  await api.post('/api/citas').set(auth(tOtra)).send({ horario_id: h.id });

  r = await api.get('/api/citas/mias').set(auth(tPac));
  const pacId = await idDe('paciente@demo.iuhn.mx');
  assert.ok(r.body.length >= 1);
  assert.ok(r.body.every((c) => c.paciente_id === pacId), 'solo sus citas');
  const c = r.body.find((x) => x.estado === 'CONFIRMADA');
  assert.equal(c.foto_url, foto);
  assert.deepEqual(c.enfoques, ['Cognitivo-conductual', 'Terapia de aceptación y compromiso']);
  assert.equal(c.modalidad, 'EN_LINEA');
  assert.equal(Number(c.tarifa), 450);
  assert.equal(c.zona_horaria, 'America/Mexico_City');
  assert.equal(c.puede_cancelar, true);
  assert.equal(c.evaluacion_id, undefined, 'el paciente no recibe ids de evaluación aquí');
  r = await api.get('/api/citas/mias').set(auth(tOtra));
  assert.equal(r.body.length, 1);
});

test('Verificación automática: QR oficial → [AUTO] Coincide y PENDIENTE; el administrador confirma; SEP caída → sin respuesta', async () => {
  const { body: enfoques } = await api.get('/api/especialistas/enfoques');
  const nuevoEsp = async (correo, cedula, nombre = 'Esp Auto') => (await api.post('/api/auth/registro/especialista').send({
    nombre, correo, contrasena: 'segura123', cedula_profesional: cedula, modalidad: 'EN_LINEA', tarifa: 300, enfoques: [enfoques[0].id],
  })).body.token;

  const t1 = await nuevoEsp('auto1@prueba.mx', '11223344');
  let r = await api.post('/api/verificacion/solicitudes').set(auth(t1)).send({
    metodo: 'CODIGO_QR', documento_url: 'https://cedulaprofesional.sep.gob.mx/cedula/presidencia/indexAvanzada.action?c=11223344',
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.estado, 'PENDIENTE', 'nunca se aprueba sola');
  assert.match(r.body.observaciones, /^\[AUTO\] Coincide/);
  const sol1 = r.body.id;

  // Servicio de consulta simulado: responde a 55667788 y se cuelga con 99999999.
  const srv = http.createServer((req, res) => {
    const ced = new URL(req.url, 'http://x').searchParams.get('cedula');
    if (ced === '99999999') return; // nunca responde → tiempo agotado
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(ced === '55667788' ? [{ cedula: '55667788', nombre: 'José Peña', paterno: 'Ruiz' }] : []));
  });
  await new Promise((ok) => srv.listen(0, ok));
  process.env.SEP_CONSULTA_URL = `http://127.0.0.1:${srv.address().port}/consulta`;
  const limite = consultaSEP.tiempoLimiteMs;
  consultaSEP.tiempoLimiteMs = 300;
  try {
    const t2 = await nuevoEsp('auto2@prueba.mx', '55667788', 'Jose Pena Ruiz');
    r = await api.post('/api/verificacion/solicitudes').set(auth(t2)).send({ metodo: 'CONSULTA_SEP' });
    assert.match(r.body.observaciones, /^\[AUTO\] Coincide/, 'compara sin acentos ni mayúsculas');
    const t3 = await nuevoEsp('auto3@prueba.mx', '99999999');
    r = await api.post('/api/verificacion/solicitudes').set(auth(t3)).send({ metodo: 'CONSULTA_SEP' });
    assert.match(r.body.observaciones, /^\[AUTO\] Sin respuesta/, 'tiempo agotado → revisión manual');
    const t4 = await nuevoEsp('auto4@prueba.mx', '12121212');
    r = await api.post('/api/verificacion/solicitudes').set(auth(t4)).send({ metodo: 'CONSULTA_SEP' });
    assert.match(r.body.observaciones, /^\[AUTO\] No coincide/);
  } finally {
    consultaSEP.tiempoLimiteMs = limite;
    delete process.env.SEP_CONSULTA_URL;
    srv.closeAllConnections(); srv.close();
  }
  const t5 = await nuevoEsp('auto5@prueba.mx', '13131313');
  r = await api.post('/api/verificacion/solicitudes').set(auth(t5)).send({ metodo: 'CONSULTA_SEP' });
  assert.match(r.body.observaciones, /^\[AUTO\] Sin respuesta/, 'sin URL configurada');

  r = await api.get('/api/verificacion/admin/solicitudes').set(auth(tAdmin));
  const coinciden = r.body.filter((s) => /^\[AUTO\] Coincide/.test(s.observaciones || '')).length;
  assert.ok(r.body.slice(0, coinciden).every((s) => /^\[AUTO\] Coincide/.test(s.observaciones)), 'las que coinciden van primero');

  r = await api.patch(`/api/verificacion/admin/solicitudes/${sol1}`).set(auth(tAdmin)).send({ aprobar: true });
  assert.equal(r.body.estado, 'VERIFICADO');
  r = await api.get('/api/notificaciones').set(auth(t1));
  assert.equal(r.body[0].tipo, 'VERIFICACION_APROBADA');
});

test('CU-07 reportes: solo con cita previa; el administrador cierra con sanción y la cuenta pierde acceso', async () => {
  const lauraId = await idDe('laura@demo.iuhn.mx');
  const jorgeId = await idDe('jorge@demo.iuhn.mx');
  let r = await api.post('/api/reportes').set(auth(tPac)).send({ reportado_id: await idDe('mariana@demo.iuhn.mx'), motivo: 'No tuvimos cita pero quiero reportar' });
  assert.equal(r.status, 403, 'sin cita previa');
  r = await api.post('/api/reportes').set(auth(tPac)).send({ reportado_id: lauraId, motivo: 'corto' });
  assert.equal(r.status, 400);
  r = await api.post('/api/reportes').set(auth(tPac)).send({ reportado_id: lauraId, motivo: 'No se presentó a la sesión confirmada.' });
  assert.equal(r.status, 201);
  assert.equal(r.body.estado, 'ABIERTO');
  const rep1 = r.body.id;
  r = await api.post('/api/reportes').set(auth(tPac)).send({ reportado_id: lauraId, motivo: 'Segundo reporte igual al anterior.' });
  assert.equal(r.status, 409, 'un reporte abierto a la vez');

  // El especialista también puede reportar al paciente.
  const pacId = await idDe('paciente@demo.iuhn.mx');
  r = await api.post('/api/reportes').set(auth(tLaura)).send({ reportado_id: pacId, motivo: 'Mensajes ofensivos durante la sesión.' });
  assert.equal(r.status, 201);

  r = await api.get('/api/reportes/admin').set(auth(tPac));
  assert.equal(r.status, 403);
  r = await api.get('/api/reportes/admin').set(auth(tAdmin));
  assert.ok(r.body.some((x) => x.id === rep1 && x.reportado === 'Laura Méndez Ruiz' && x.rol_reportado === 'ESPECIALISTA'));

  r = await api.patch(`/api/reportes/admin/${rep1}`).set(auth(tAdmin)).send({ estado: 'EN_REVISION' });
  assert.equal(r.body.estado, 'EN_REVISION');
  r = await api.patch(`/api/reportes/admin/${rep1}`).set(auth(tAdmin)).send({ estado: 'CERRADO', sancion: 'SUSPENDIDA' });
  assert.equal(r.status, 400, 'cerrar sin resolución');
  enviados.length = 0;
  r = await api.patch(`/api/reportes/admin/${rep1}`).set(auth(tAdmin)).send({ estado: 'CERRADO', sancion: 'SUSPENDIDA', resolucion: 'Se confirmó la inasistencia.' });
  assert.equal(r.status, 200);
  assert.equal(r.body.sancion, 'SUSPENDIDA');
  assert.equal(enviados[0].destino, 'laura@demo.iuhn.mx');

  r = await api.get('/api/articulos/yo/mios').set(auth(tLaura));
  assert.equal(r.status, 403, 'token vigente pero cuenta suspendida');
  r = await api.post('/api/auth/login').send({ correo: 'laura@demo.iuhn.mx', contrasena: 'Iuhn2026!' });
  assert.equal(r.status, 403);
  r = await api.get('/api/especialistas');
  assert.ok(!r.body.some((e) => e.id === lauraId), 'suspendida: fuera del directorio');
  r = await api.get('/api/notificaciones').set(auth(tPac));
  assert.equal(r.body[0].tipo, 'REPORTE_CERRADO');
  r = await api.patch(`/api/reportes/admin/${rep1}`).set(auth(tAdmin)).send({ estado: 'CERRADO', resolucion: 'otra vez' });
  assert.equal(r.status, 409);

  r = await api.patch(`/api/reportes/admin/usuarios/${lauraId}/reactivar`).set(auth(tAdmin));
  assert.equal(r.body.estado_cuenta, 'ACTIVA');
  tLaura = await login('laura@demo.iuhn.mx');
  assert.ok(tLaura);

  // Anomalías: 3 cancelaciones en 30 días.
  for (let i = 0; i < 3; i += 1) {
    const h = await primerHorario(jorgeId);
    const c = await api.post('/api/citas').set(auth(tPac)).send({ horario_id: h.id });
    await api.patch(`/api/citas/${c.body.id}/cancelar`).set(auth(tPac));
  }
  r = await api.get('/api/reportes/admin/anomalias').set(auth(tAdmin));
  assert.ok(r.body.some((a) => a.id === pacId && a.cancelaciones >= 3));
});

test('Consentimiento: el paciente lo revoca (ya no guarda evaluaciones) y lo vuelve a otorgar', async () => {
  let r = await api.get('/api/auth/consentimiento').set(auth(tPac));
  assert.equal(r.body.vigente, true);
  r = await api.post('/api/auth/consentimiento/revocar').set(auth(tPac));
  assert.equal(r.body.vigente, false);
  r = await api.post('/api/evaluaciones').set(auth(tPac)).send({ cesd7: [0, 0, 0, 0, 0, 3, 0], riesgo: 0, gad7: [0, 0, 0, 0, 0, 0, 0] });
  assert.equal(r.status, 403);
  r = await api.post('/api/auth/consentimiento').set(auth(tPac)).send({ acepta_consentimiento: true });
  assert.equal(r.status, 201);
  r = await api.post('/api/evaluaciones').set(auth(tPac)).send({ cesd7: [0, 0, 0, 0, 0, 3, 0], riesgo: 0, gad7: [0, 0, 0, 0, 0, 0, 0] });
  assert.equal(r.status, 201);
});

test('Perfil y agenda del especialista; métricas del piloto para el administrador', async () => {
  const { body: enfoques } = await api.get('/api/especialistas/enfoques');
  let r = await api.put('/api/especialistas/yo/perfil').set(auth(tLaura)).send({ modalidad: 'AMBAS', tarifa: 0, tarifa_social: true, enfoques: [enfoques[1].id] });
  assert.equal(r.status, 200);
  assert.equal(r.body.modalidad, 'AMBAS');
  r = await api.put('/api/especialistas/yo/perfil').set(auth(tLaura)).send({ modalidad: 'X', tarifa: 0, enfoques: [1] });
  assert.equal(r.status, 400);

  const lauraId = await idDe('laura@demo.iuhn.mx');
  const h = await primerHorario(lauraId);
  r = await api.delete(`/api/especialistas/yo/horarios/${h.id}`).set(auth(await login('jorge@demo.iuhn.mx')));
  assert.equal(r.status, 403);
  r = await api.delete(`/api/especialistas/yo/horarios/${h.id}`).set(auth(tLaura));
  assert.equal(r.status, 204);

  r = await api.get(`/api/especialistas/${lauraId}`);
  assert.equal(r.body.nombre, 'Laura Méndez Ruiz');
  r = await api.get(`/api/especialistas/${await idDe('paola@demo.iuhn.mx')}`);
  assert.equal(r.status, 404, 'perfil no verificado no es público');

  r = await api.get('/api/admin/metricas').set(auth(tLaura));
  assert.equal(r.status, 403);
  r = await api.get('/api/admin/metricas').set(auth(tAdmin));
  assert.equal(r.status, 200);
  assert.ok(r.body.especialistas_verificados >= 4);
  assert.ok(r.body.pct_reserva_tras_evaluacion >= 0 && r.body.pct_reserva_tras_evaluacion <= 100);
  assert.ok(r.body.articulos_publicados >= 3);
});

test('RF-01: el registro envía un correo de confirmación', async () => {
  enviados.length = 0;
  const r = await api.post('/api/auth/registro/paciente').send({
    nombre: 'Correo Bienvenida', correo: 'bienvenida@prueba.mx', contrasena: 'segura123', fecha_nacimiento: '1990-03-03', acepta_consentimiento: true,
  });
  assert.equal(r.status, 201);
  assert.deepEqual(enviados, [{ destino: 'bienvenida@prueba.mx', asunto: 'IUHN · Bienvenida' }]);
});
