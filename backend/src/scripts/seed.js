// Datos de demostración. Todos los nombres y cédulas son ficticios.
// Se puede correr varias veces sin duplicar datos:
// - usuarios, perfiles y artículos se identifican por correo o título;
// - la disponibilidad solo agrega sesiones que no se enciman con las existentes
//   (correrlo otro día extiende la agenda hacia adelante);
// - las citas y evaluaciones de ejemplo se crean solo si el paciente aún no tiene.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, tx } = require('../db');
const E = require('../services/escalas');
const { recomendar } = require('../services/motorRecomendacion');
const { consultarCandidatos } = require('../services/busqueda');
const { generarDisponibilidad, diaConSesion, horarioEn } = require('../services/disponibilidad');

const CLAVE = 'Iuhn2026!';

// CU-06: artículos publicados de demostración (informativos, sin consejos clínicos; autora: Laura Méndez Ruiz).
const ARTICULOS = [
  {
    titulo: "Hablar de salud emocional también es cuidarse",
    contenido: "Durante mucho tiempo se pensó que hablar de cómo nos sentimos era un signo de debilidad. Hoy sabemos que poner en palabras lo que vivimos es una forma de cuidarnos, igual que dormir bien o hacer ejercicio.\n\nPedir orientación no significa que algo grave esté pasando. Muchas personas buscan a un especialista para conocerse mejor, ordenar sus ideas o atravesar un cambio importante.\n\nSi te das cuenta de que una emoción te acompaña por semanas y cambia tu rutina, puede ser un buen momento para conversar con un profesional verificado.\n\nEste contenido es informativo y no sustituye la atención de un profesional.",
    dias: 7,
  },
  {
    titulo: "Cómo elegir entre atención en línea y presencial",
    contenido: "Ambas modalidades pueden funcionar. La atención en línea ahorra traslados y permite agendar desde casa; la presencial ofrece un espacio distinto al de todos los días.\n\nPara decidir, piensa en tu conexión a internet, en si tienes un lugar privado para hablar y en cuánto tiempo puedes dedicar a trasladarte.\n\nEn IUHN puedes filtrar por modalidad y cambiarla en cualquier momento. Lo más importante es que te sientas en confianza con la persona que elijas.\n\nEste contenido es informativo y no sustituye la atención de un profesional.",
    dias: 2,
  },
];

// Agenda semanal (hora de Ciudad de México): turno MATUTINO 9–14, VESPERTINO 16–20 o
// MIXTO (ambos, con la comida libre); sábado opcional 9–13; diasLibres: 1 = lunes … 5 = viernes.
const ESPECIALISTAS = [
  { nombre: 'Laura Méndez Ruiz', correo: 'laura@demo.iuhn.mx', cedula: '10000001', modalidad: 'EN_LINEA', tarifa: 450, social: true, verificado: true, agenda: { turno: 'MIXTO', sabado: true } },
  { nombre: 'Andrés Salgado Pérez', correo: 'andres@demo.iuhn.mx', cedula: '10000002', modalidad: 'PRESENCIAL', tarifa: 700, social: false, verificado: true, agenda: { turno: 'MATUTINO', sabado: true } },
  { nombre: 'Mariana Ortega Luna', correo: 'mariana@demo.iuhn.mx', cedula: '10000003', modalidad: 'AMBAS', tarifa: 600, social: false, verificado: true, agenda: { turno: 'VESPERTINO', sabado: false } },
  { nombre: 'Jorge Ramírez Soto', correo: 'jorge@demo.iuhn.mx', cedula: '10000004', modalidad: 'EN_LINEA', tarifa: 350, social: true, verificado: true, agenda: { turno: 'MIXTO', sabado: false, diasLibres: [3] } },
  { nombre: 'Paola Treviño Cruz', correo: 'paola@demo.iuhn.mx', cedula: '10000005', modalidad: 'EN_LINEA', tarifa: 500, social: false, verificado: false, agenda: { turno: 'MATUTINO', sabado: false } },
];

const PACIENTES = [
  { nombre: 'Paciente Demo', correo: 'paciente@demo.iuhn.mx', nacimiento: '1999-05-10' },
  { nombre: 'Sofía Demo Herrera', correo: 'sofia@demo.iuhn.mx', nacimiento: '1994-09-21' },
];

// Citas de ejemplo: n-ésimo día con sesión a esa hora, hacia adelante (+) o atrás (-).
// La paciente demo no tiene citas con Mariana (las pruebas de reportes lo usan).
const CITAS = {
  'paciente@demo.iuhn.mx': [
    { esp: 'laura@demo.iuhn.mx', hora: 10, n: -15, estado: 'COMPLETADA' },
    { esp: 'laura@demo.iuhn.mx', hora: 10, n: -8, estado: 'COMPLETADA' },
    { esp: 'laura@demo.iuhn.mx', hora: 17, n: -3, estado: 'CANCELADA' },
    { esp: 'laura@demo.iuhn.mx', hora: 10, n: 3, estado: 'CONFIRMADA' },
    { esp: 'andres@demo.iuhn.mx', hora: 11, n: 5, estado: 'POR_CONFIRMAR' },
    { esp: 'jorge@demo.iuhn.mx', hora: 18, n: 6, estado: 'CANCELADA' },
  ],
  'sofia@demo.iuhn.mx': [
    { esp: 'mariana@demo.iuhn.mx', hora: 16, n: -4, estado: 'COMPLETADA' },
    { esp: 'laura@demo.iuhn.mx', hora: 17, n: 2, estado: 'CONFIRMADA' },
    { esp: 'andres@demo.iuhn.mx', hora: 9, n: 4, estado: 'CONFIRMADA' },
    { esp: 'jorge@demo.iuhn.mx', hora: 12, n: 2, estado: 'POR_CONFIRMAR' },
  ],
};

// Historial de evaluaciones: hace cuántos días y puntajes (CESD-7, GAD-7).
const EVALUACIONES = {
  'paciente@demo.iuhn.mx': [
    { dias: 152, cesd7: 14, gad7: 13 },
    { dias: 121, cesd7: 12, gad7: 15 },
    { dias: 93, cesd7: 11, gad7: 11 },
    { dias: 61, cesd7: 9, gad7: 8 },
    { dias: 33, cesd7: 6, gad7: 9 },
    { dias: 9, cesd7: 5, gad7: 4 },
  ],
  'sofia@demo.iuhn.mx': [
    { dias: 40, cesd7: 4, gad7: 3 },
    { dias: 12, cesd7: 7, gad7: 7 },
  ],
};

// Reparte un puntaje entre 7 ítems de 0 a 3.
const repartir = (total) => Array.from({ length: 7 }, (_, i) => Math.floor(total / 7) + (i < total % 7 ? 1 : 0));
// Valores contestados del CESD-7 que dan ese puntaje (el ítem 6 es inverso).
const respuestasCESD7 = (total) => repartir(total).map((v, i) => (E.CESD7.items[i].inverso ? 3 - v : v));

async function asegurarUsuario(c, nombre, correo, hash) {
  const { rows } = await c.query(
    `INSERT INTO usuario (nombre, correo, contrasena_hash, fecha_registro, estado_cuenta)
     VALUES ($1, $2, $3, now(), 'ACTIVA') ON CONFLICT (correo) DO NOTHING RETURNING id`,
    [nombre, correo, hash],
  );
  if (rows[0]) return rows[0].id;
  return (await c.query('SELECT id FROM usuario WHERE correo = $1', [correo])).rows[0].id;
}

async function sembrarEvaluaciones(c, pacienteId, lista) {
  const { rowCount } = await c.query('SELECT 1 FROM evaluacion_emocional WHERE paciente_id = $1 LIMIT 1', [pacienteId]);
  if (rowCount) return 0;
  const { rows: esc } = await c.query('SELECT id, codigo FROM escala');
  const idEscala = Object.fromEntries(esc.map((r) => [r.codigo, r.id]));
  const candidatos = await consultarCandidatos(c);
  for (const ev of lista) {
    const cesd = respuestasCESD7(ev.cesd7);
    const gad = repartir(ev.gad7);
    const nivel = E.nivelOrientativo({ cesd7: E.puntajeCESD7(cesd), gad7: E.puntajeGAD7(gad), riesgo: false });
    const { rows } = await c.query(
      `INSERT INTO evaluacion_emocional (paciente_id, fecha, puntaje_cesd7, puntaje_gad7, riesgo_detectado, nivel_orientativo)
       VALUES ($1, now() - make_interval(days => $2), $3, $4, false, $5) RETURNING id`,
      [pacienteId, ev.dias, E.puntajeCESD7(cesd), E.puntajeGAD7(gad), nivel],
    );
    const evId = rows[0].id;
    const respuestas = [
      ...cesd.map((v, i) => [idEscala.CESD7, i + 1, v]),
      [idEscala.PHQ9_I9, 9, 0],
      ...gad.map((v, i) => [idEscala.GAD7, i + 1, v]),
    ];
    for (const [escalaId, item, valor] of respuestas) {
      await c.query('INSERT INTO respuesta (evaluacion_id, escala_id, numero_item, valor) VALUES ($1, $2, $3, $4)', [evId, escalaId, item, valor]);
    }
    for (const r of recomendar({ modalidad: 'EN_LINEA' }, candidatos)) {
      await c.query(
        'INSERT INTO recomendacion (evaluacion_id, especialista_id, posicion, fecha) VALUES ($1, $2, $3, now() - make_interval(days => $4))',
        [evId, r.usuario_id, r.posicion, ev.dias],
      );
    }
  }
  return lista.length;
}

async function sembrarCitas(c, pacienteId, lista, especialistas) {
  const { rowCount } = await c.query('SELECT 1 FROM cita WHERE paciente_id = $1 LIMIT 1', [pacienteId]);
  if (rowCount) return 0;
  for (const ct of lista) {
    const esp = especialistas[ct.esp];
    const fecha = diaConSesion(esp.agenda, ct.hora, Math.abs(ct.n), Math.sign(ct.n));
    // Una cita cancelada libera su horario; las demás lo ocupan.
    const horarioId = await horarioEn(c, esp.id, fecha, ct.hora, ct.estado === 'CANCELADA' ? 'LIBRE' : 'RESERVADO');
    await c.query(
      `INSERT INTO cita (paciente_id, especialista_id, horario_id, estado, fecha_creacion)
       SELECT $1, $2, $3, $4, LEAST(now(), h.inicio - interval '3 days') FROM horario h WHERE h.id = $3`,
      [pacienteId, esp.id, horarioId, ct.estado],
    );
  }
  return lista.length;
}

(async () => {
  const hash = await bcrypt.hash(CLAVE, 10);
  const resumen = await tx(async (c) => {
    const r = { horarios: 0, citas: 0, evaluaciones: 0 };
    const admin = await asegurarUsuario(c, 'Administración IUHN', 'admin@demo.iuhn.mx', hash);
    await c.query('INSERT INTO administrador (usuario_id) VALUES ($1) ON CONFLICT DO NOTHING', [admin]);

    const pacientes = {};
    for (const p of PACIENTES) {
      const id = await asegurarUsuario(c, p.nombre, p.correo, hash);
      await c.query('INSERT INTO paciente (usuario_id, fecha_nacimiento) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, p.nacimiento]);
      await c.query(
        `INSERT INTO consentimiento_datos_salud (paciente_id, fecha_otorgado, version, vigente)
         SELECT $1, now(), '1.0', true WHERE NOT EXISTS (SELECT 1 FROM consentimiento_datos_salud WHERE paciente_id = $1 AND vigente)`,
        [id],
      );
      pacientes[p.correo] = id;
    }

    const especialistas = {};
    for (const e of ESPECIALISTAS) {
      const id = await asegurarUsuario(c, e.nombre, e.correo, hash);
      await c.query(
        `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, tarifa, tarifa_social, zona_horaria)
         VALUES ($1, $2, $3, $4, $5, 'America/Mexico_City') ON CONFLICT DO NOTHING`,
        [id, e.cedula, e.modalidad, e.tarifa, e.social],
      );
      const { rowCount } = await c.query('SELECT 1 FROM solicitud_verificacion WHERE especialista_id = $1', [id]);
      if (!rowCount) {
        await c.query(
          `INSERT INTO solicitud_verificacion (especialista_id, administrador_id, metodo, estado, documento_url, fecha, observaciones)
           VALUES ($1, $2, $3, $4, $5, now(), $6)`,
          e.verificado
            ? [id, admin, 'MANUAL', 'VERIFICADO', 'https://ejemplo.mx/cedula.pdf', 'Datos de demostración']
            : [id, null, 'CODIGO_QR', 'PENDIENTE', 'https://ejemplo.mx/qr-cedula.png', null],
        );
      }
      if (e.verificado) r.horarios += await generarDisponibilidad(c, id, e.agenda);
      especialistas[e.correo] = { id, agenda: e.agenda };
    }

    for (const [correo, lista] of Object.entries(CITAS)) {
      r.citas += await sembrarCitas(c, pacientes[correo], lista, especialistas);
    }
    for (const [correo, lista] of Object.entries(EVALUACIONES)) {
      r.evaluaciones += await sembrarEvaluaciones(c, pacientes[correo], lista);
    }

    const laura = especialistas['laura@demo.iuhn.mx'].id;
    for (const a of ARTICULOS) {
      await c.query(
        `INSERT INTO articulo (autor_id, titulo, contenido, fecha_publicacion, estado)
         SELECT $1::int, $2::text, $3, current_date - $4::int, 'PUBLICADO'
         WHERE NOT EXISTS (SELECT 1 FROM articulo WHERE autor_id = $1::int AND titulo = $2::text)`,
        [laura, a.titulo, a.contenido, a.dias],
      );
    }
    return r;
  });
  console.log(`Datos de demostración listos (${resumen.horarios} horarios, ${resumen.citas} citas y ${resumen.evaluaciones} evaluaciones nuevas). Contraseña de todas las cuentas: ${CLAVE}`);
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
