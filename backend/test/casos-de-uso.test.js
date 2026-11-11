// Pruebas de aceptación de los 5 casos de uso (diagramas de secuencia) contra una BD real.
// Requiere DATABASE_URL apuntando a una base de pruebas (se borra y se vuelve a crear).
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');
const { enviados } = require('../src/services/correo');

const api = request(app);
const run = (s) => execFileSync('node', [path.join(__dirname, '../src/scripts', s)], { env: process.env, stdio: 'ignore' });
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const login = async (correo) => (await api.post('/api/auth/login').send({ correo, contrasena: 'Iuhn2026!' })).body.token;

let tPaciente; let tAdmin; let evaluacionId; let recomendaciones;

before(() => { run('initDb.js'); run('seed.js'); });
after(() => pool.end());

test('CU-01 registro de paciente exige consentimiento y mayoría de edad', async () => {
  const base = { nombre: 'Ana Prueba', correo: 'ana@prueba.mx', contrasena: 'segura123', fecha_nacimiento: '2000-01-01' };
  let r = await api.post('/api/auth/registro/paciente').send(base);
  assert.equal(r.status, 400, 'sin consentimiento');
  r = await api.post('/api/auth/registro/paciente').send({ ...base, fecha_nacimiento: '2015-01-01', acepta_consentimiento: true });
  assert.equal(r.status, 400, 'menor de edad');
  r = await api.post('/api/auth/registro/paciente').send({ ...base, acepta_consentimiento: true });
  assert.equal(r.status, 201);
  assert.equal(r.body.usuario.rol, 'PACIENTE');
  r = await api.post('/api/auth/registro/paciente').send({ ...base, acepta_consentimiento: true });
  assert.equal(r.status, 409, 'correo duplicado');
  const { rows } = await pool.query(
    "SELECT u.contrasena_hash, c.version FROM usuario u JOIN consentimiento_datos_salud c ON c.paciente_id = u.id WHERE u.correo = 'ana@prueba.mx'",
  );
  assert.match(rows[0].contrasena_hash, /^\$2[aby]\$/, 'contraseña con bcrypt');
  r = await api.post('/api/auth/login').send({ correo: 'ana@prueba.mx', contrasena: 'segura123' });
  assert.equal(r.status, 200);
  tPaciente = r.body.token;
  r = await api.post('/api/auth/login').send({ correo: 'ana@prueba.mx', contrasena: 'mala' });
  assert.equal(r.status, 401);
});

test('CU-02 evaluación de 3 pasos calcula puntajes y nivel orientativo', async () => {
  const { body: enfoques } = await api.get('/api/especialistas/enfoques');
  const cc = enfoques.find((e) => e.nombre === 'Cognitivo-conductual').id;
  const r = await api.post('/api/evaluaciones').set(auth(tPaciente)).send({
    preferencias: { modalidad: 'EN_LINEA', enfoques: [cc], presupuesto_max: 500 },
    cesd7: [2, 2, 1, 2, 1, 1, 2], // ítem 6 inverso: 3-1 = 2 → total 12
    riesgo: 0,
    gad7: [1, 1, 1, 1, 1, 1, 0], // 6 → banda leve
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.evaluacion.puntaje_cesd7, 12);
  assert.equal(r.body.evaluacion.puntaje_gad7, 6);
  assert.equal(r.body.evaluacion.nivel_orientativo, 'SE_RECOMIENDA_APOYO'); // CESD-7 ≥ 9
  assert.equal(r.body.alerta, null);
  evaluacionId = r.body.evaluacion.id;
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM respuesta WHERE evaluacion_id = $1', [evaluacionId]);
  assert.equal(rows[0].n, 15);
});

test('CU-02 el ítem de riesgo interrumpe la evaluación y devuelve la alerta', async () => {
  const r = await api.post('/api/evaluaciones').set(auth(tPaciente)).send({
    preferencias: {}, cesd7: [0, 0, 0, 0, 0, 3, 0], riesgo: 1,
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.evaluacion.riesgo_detectado, true);
  assert.equal(r.body.evaluacion.puntaje_gad7, null);
  assert.equal(r.body.alerta.lineas[0].telefono, '800 911 2000');
});

test('CU-02 sin consentimiento vigente no se guardan datos de salud', async () => {
  const { rows } = await pool.query("SELECT id FROM usuario WHERE correo = 'ana@prueba.mx'");
  await pool.query('UPDATE consentimiento_datos_salud SET vigente = false WHERE paciente_id = $1', [rows[0].id]);
  const r = await api.post('/api/evaluaciones').set(auth(tPaciente)).send({ cesd7: [0, 0, 0, 0, 0, 3, 0], riesgo: 0, gad7: [0, 0, 0, 0, 0, 0, 0] });
  assert.equal(r.status, 403);
  await pool.query("INSERT INTO consentimiento_datos_salud (paciente_id, fecha_otorgado, version, vigente) VALUES ($1, now(), '1.0', true)", [rows[0].id]);
});

test('CU-04 el administrador verifica a un especialista y entonces aparece en el directorio', async () => {
  const { body: enfoques } = await api.get('/api/especialistas/enfoques');
  const sistemico = enfoques.find((e) => e.nombre === 'Sistémico').id;
  let r = await api.post('/api/auth/registro/especialista').send({
    nombre: 'Esp Nuevo', correo: 'nuevo@prueba.mx', contrasena: 'segura123', cedula_profesional: '12345678',
    modalidad: 'EN_LINEA', tarifa: 300, tarifa_social: true, enfoques: [sistemico],
  });
  assert.equal(r.status, 201);
  const tEsp = r.body.token; const idEsp = r.body.usuario.id;
  r = await api.post('/api/verificacion/solicitudes').set(auth(tEsp)).send({ metodo: 'CODIGO_QR' });
  assert.equal(r.status, 400, 'QR sin documento');
  r = await api.post('/api/verificacion/solicitudes').set(auth(tEsp)).send({ metodo: 'CODIGO_QR', documento_url: 'https://x.mx/qr.png' });
  assert.equal(r.status, 201);
  const solicitudId = r.body.id;
  r = await api.post('/api/verificacion/solicitudes').set(auth(tEsp)).send({ metodo: 'MANUAL', documento_url: 'https://x.mx/c.pdf' });
  assert.equal(r.status, 409, 'una solicitud pendiente a la vez');

  let dir = (await api.get('/api/especialistas')).body;
  assert.ok(!dir.some((e) => e.id === idEsp), 'no visible antes de verificar');

  r = await api.patch(`/api/verificacion/admin/solicitudes/${solicitudId}`).set(auth(tPaciente)).send({ aprobar: true });
  assert.equal(r.status, 403, 'un paciente no puede aprobar');
  tAdmin = await login('admin@demo.iuhn.mx');
  r = await api.get('/api/verificacion/admin/solicitudes').set(auth(tAdmin));
  assert.ok(r.body.some((s) => s.id === solicitudId));
  r = await api.patch(`/api/verificacion/admin/solicitudes/${solicitudId}`).set(auth(tAdmin)).send({ aprobar: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.estado, 'VERIFICADO');
  dir = (await api.get('/api/especialistas')).body;
  assert.ok(dir.some((e) => e.id === idEsp), 'visible después de verificar');
});

test('CU-04 verificar(servicio): el lector QR solo confirma ligas oficiales de la SEP con la cédula', async () => {
  const { body: enfoques } = await api.get('/api/especialistas/enfoques');
  let r = await api.post('/api/auth/registro/especialista').send({
    nombre: 'Esp QR', correo: 'qr@prueba.mx', contrasena: 'segura123', cedula_profesional: '87654321',
    modalidad: 'PRESENCIAL', tarifa: 400, enfoques: [enfoques[0].id],
  });
  const tEsp = r.body.token;
  r = await api.post('/api/verificacion/solicitudes').set(auth(tEsp)).send({
    metodo: 'CODIGO_QR', documento_url: 'https://cedulaprofesional.sep.gob.mx/cedula/87654321',
  });
  const id = r.body.id;
  r = await api.post(`/api/verificacion/admin/solicitudes/${id}/verificar`).set(auth(tAdmin));
  assert.equal(r.status, 200);
  assert.equal(r.body.coincide, true);
  r = await api.post(`/api/verificacion/admin/solicitudes/${id}/verificar`).set(auth(tPaciente));
  assert.equal(r.status, 403, 'solo el administrador');

  enviados.length = 0;
  r = await api.patch(`/api/verificacion/admin/solicitudes/${id}`).set(auth(tAdmin)).send({ aprobar: false });
  assert.equal(r.status, 400, 'rechazo sin motivo');
  r = await api.patch(`/api/verificacion/admin/solicitudes/${id}`).set(auth(tAdmin)).send({ aprobar: false, observaciones: 'Foto ilegible' });
  assert.equal(r.body.estado, 'RECHAZADO');
  assert.equal(r.body.correo, undefined, 'no expone el correo');
  assert.deepEqual(enviados.map((e) => e.destino), ['qr@prueba.mx'], 'se avisa al especialista');

  r = await api.post('/api/verificacion/solicitudes').set(auth(tEsp)).send({ metodo: 'CODIGO_QR', documento_url: 'https://otro-sitio.mx/87654321' });
  r = await api.post(`/api/verificacion/admin/solicitudes/${r.body.id}/verificar`).set(auth(tAdmin));
  assert.equal(r.body.coincide, null, 'liga no oficial: no concluye');
});

test('CU-03 buscar especialistas: exige evaluación, aplica filtros y avisa si no hay resultados', async () => {
  const { body: enfoques } = await api.get('/api/especialistas/enfoques');
  const id = (n) => enfoques.find((e) => e.nombre === n).id;
  const reg = await api.post('/api/auth/registro/paciente').send({
    nombre: 'Sin Evaluación', correo: 'sineval@prueba.mx', contrasena: 'segura123', fecha_nacimiento: '1990-01-01', acepta_consentimiento: true,
  });
  let r = await api.get('/api/especialistas/buscar').set(auth(reg.body.token));
  assert.equal(r.status, 409, 'sin PEE no hay búsqueda');

  r = await api.get('/api/especialistas/buscar').query({ modalidad: 'PRESENCIAL' }).set(auth(tPaciente));
  assert.equal(r.status, 200);
  assert.ok(r.body.evaluacion.id);
  assert.ok(r.body.resultados.length > 0);
  assert.ok(r.body.resultados.every((e) => ['PRESENCIAL', 'AMBAS'].includes(e.modalidad)));

  r = await api.get(`/api/especialistas/buscar?enfoque=${id('Humanista')}&enfoque=${id('Psicodinámico')}`).set(auth(tPaciente));
  assert.ok(r.body.resultados.every((e) => e.enfoques.some((n) => ['Humanista', 'Psicodinámico'].includes(n))));
  assert.equal(r.body.resultados[0].nombre, 'Mariana Ortega Luna', 'cubre los dos enfoques');
  assert.ok(!r.body.resultados.some((e) => e.nombre === 'Paola Treviño Cruz'), 'solo verificados');

  r = await api.get('/api/especialistas/buscar').query({ modalidad: 'PRESENCIAL', presupuesto_max: 100 }).set(auth(tPaciente));
  assert.deepEqual(r.body.resultados, []);
  assert.match(r.body.mensaje, /No se encontraron/);

  r = await api.get('/api/especialistas/buscar').query({ modalidad: 'TELEPATIA' }).set(auth(tPaciente));
  assert.equal(r.status, 400);
});

test('CU-03 recomendaciones ordenadas por compatibilidad, filtradas por presupuesto y solo verificados', async () => {
  const r = await api.get(`/api/evaluaciones/${evaluacionId}/recomendaciones`).set(auth(tPaciente));
  assert.equal(r.status, 200);
  recomendaciones = r.body;
  assert.ok(recomendaciones.length > 0);
  const nombres = recomendaciones.map((x) => x.nombre);
  assert.ok(!nombres.includes('Paola Treviño Cruz'), 'no verificada');
  assert.ok(!nombres.includes('Andrés Salgado Pérez'), 'tarifa 700 > presupuesto 500 y sin tarifa social');
  assert.equal(recomendaciones[0].nombre, 'Laura Méndez Ruiz'); // CC + en línea = 100 %
  assert.equal(Number(recomendaciones[0].compatibilidad_pct), 100);
  for (let i = 1; i < recomendaciones.length; i += 1) {
    assert.ok(Number(recomendaciones[i - 1].compatibilidad_pct) >= Number(recomendaciones[i].compatibilidad_pct));
  }
  const again = await api.get(`/api/evaluaciones/${evaluacionId}/recomendaciones`).set(auth(tPaciente));
  assert.deepEqual(again.body.map((x) => x.posicion), recomendaciones.map((x) => x.posicion), 'no se duplican');
});

test('CU-05 reserva atómica: dos pacientes al mismo horario, solo uno gana', async () => {
  const espId = recomendaciones[0].especialista_id;
  const { body: horarios } = await api.get(`/api/especialistas/${espId}/horarios`).set(auth(tPaciente));
  assert.ok(horarios.length > 0);
  const horarioId = horarios[0].id;
  const tOtro = await login('paciente@demo.iuhn.mx');
  enviados.length = 0;
  const [a, b] = await Promise.all([
    api.post('/api/citas').set(auth(tPaciente)).send({ horario_id: horarioId }),
    api.post('/api/citas').set(auth(tOtro)).send({ horario_id: horarioId }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  assert.equal(enviados.length, 1, 'un correo al especialista');
  assert.equal(enviados[0].destino, 'laura@demo.iuhn.mx');
  const { rows } = await pool.query(
    'SELECT h.estado, h.especialista_id AS h_esp, c.especialista_id AS c_esp FROM horario h JOIN cita c ON c.horario_id = h.id WHERE h.id = $1',
    [horarioId],
  );
  assert.equal(rows[0].estado, 'RESERVADO');
  assert.equal(rows[0].c_esp, rows[0].h_esp, 'cita.especialista_id coincide con el horario');

  const ganador = a.status === 201 ? a : b;
  const tEsp = await login('laura@demo.iuhn.mx');
  let r = await api.patch(`/api/citas/${ganador.body.id}/confirmar`).set(auth(tEsp));
  assert.equal(r.status, 200);
  assert.equal(r.body.estado, 'CONFIRMADA');

  // RNF-10: el especialista elegido puede ver la evaluación; otro no.
  if (a.status === 201) {
    r = await api.get(`/api/evaluaciones/${evaluacionId}`).set(auth(tEsp));
    assert.equal(r.status, 200);
    assert.equal(r.body.respuestas.length, 15);
    const tOtroEsp = await login('jorge@demo.iuhn.mx');
    r = await api.get(`/api/evaluaciones/${evaluacionId}`).set(auth(tOtroEsp));
    assert.equal(r.status, 403);
  }

  // Al cancelar, el horario se libera y se puede volver a reservar.
  const tGanador = a.status === 201 ? tPaciente : tOtro;
  r = await api.patch(`/api/citas/${ganador.body.id}/cancelar`).set(auth(tGanador));
  assert.equal(r.status, 200);
  r = await api.post('/api/citas').set(auth(tGanador)).send({ horario_id: horarioId });
  assert.equal(r.status, 201);
});

test('Agenda: la API rechaza horarios encimados y con fin antes del inicio', async () => {
  const tEsp = await login('laura@demo.iuhn.mx');
  const base = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  base.setUTCHours(20, 0, 0, 0);
  const mas = (min) => new Date(base.getTime() + min * 60000).toISOString();
  let r = await api.post('/api/especialistas/yo/horarios').set(auth(tEsp)).send({ inicio: mas(0), fin: mas(60) });
  assert.equal(r.status, 201);
  r = await api.post('/api/especialistas/yo/horarios').set(auth(tEsp)).send({ inicio: mas(30), fin: mas(90) });
  assert.equal(r.status, 409, 'traslape');
  r = await api.post('/api/especialistas/yo/horarios').set(auth(tEsp)).send({ inicio: mas(60), fin: mas(120) });
  assert.equal(r.status, 201, 'contiguo sí se permite');
  r = await api.post('/api/especialistas/yo/horarios').set(auth(tEsp)).send({ inicio: mas(200), fin: mas(150) });
  assert.equal(r.status, 400);
});
