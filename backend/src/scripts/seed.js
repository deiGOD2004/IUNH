// Datos de demostración. Todos los nombres y cédulas son ficticios.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, tx } = require('../db');

const CLAVE = 'Iuhn2026!';

const ENFOQUES = ['Cognitivo-conductual', 'Humanista', 'Psicodinámico', 'Sistémico', 'Terapia de aceptación y compromiso'];

const ESPECIALISTAS = [
  { nombre: 'Laura Méndez Ruiz', correo: 'laura@demo.iuhn.mx', cedula: '10000001', modalidad: 'EN_LINEA', tarifa: 450, social: true, enfoques: [0, 4], verificado: true },
  { nombre: 'Andrés Salgado Pérez', correo: 'andres@demo.iuhn.mx', cedula: '10000002', modalidad: 'PRESENCIAL', tarifa: 700, social: false, enfoques: [0, 3], verificado: true },
  { nombre: 'Mariana Ortega Luna', correo: 'mariana@demo.iuhn.mx', cedula: '10000003', modalidad: 'AMBAS', tarifa: 600, social: false, enfoques: [1, 2], verificado: true },
  { nombre: 'Jorge Ramírez Soto', correo: 'jorge@demo.iuhn.mx', cedula: '10000004', modalidad: 'EN_LINEA', tarifa: 350, social: true, enfoques: [1], verificado: true },
  { nombre: 'Paola Treviño Cruz', correo: 'paola@demo.iuhn.mx', cedula: '10000005', modalidad: 'EN_LINEA', tarifa: 500, social: false, enfoques: [0], verificado: false },
];

(async () => {
  const hash = await bcrypt.hash(CLAVE, 10);
  await tx(async (c) => {
    const enf = [];
    for (const n of ENFOQUES) {
      const { rows } = await c.query('INSERT INTO enfoque (nombre) VALUES ($1) RETURNING id', [n]);
      enf.push(rows[0].id);
    }
    const nuevo = async (nombre, correo) => (await c.query(
      "INSERT INTO usuario (nombre, correo, contrasena_hash, fecha_registro, estado_cuenta) VALUES ($1, $2, $3, now(), 'ACTIVA') RETURNING id",
      [nombre, correo, hash],
    )).rows[0].id;

    const admin = await nuevo('Administración IUHN', 'admin@demo.iuhn.mx');
    await c.query('INSERT INTO administrador (usuario_id) VALUES ($1)', [admin]);

    const pac = await nuevo('Paciente Demo', 'paciente@demo.iuhn.mx');
    await c.query("INSERT INTO paciente (usuario_id, fecha_nacimiento) VALUES ($1, '1999-05-10')", [pac]);
    await c.query("INSERT INTO consentimiento_datos_salud (paciente_id, fecha_otorgado, version, vigente) VALUES ($1, now(), '1.0', true)", [pac]);

    for (const e of ESPECIALISTAS) {
      const id = await nuevo(e.nombre, e.correo);
      await c.query(
        `INSERT INTO especialista (usuario_id, cedula_profesional, modalidad, tarifa, tarifa_social, zona_horaria)
         VALUES ($1, $2, $3, $4, $5, 'America/Mexico_City')`,
        [id, e.cedula, e.modalidad, e.tarifa, e.social],
      );
      for (const i of e.enfoques) {
        await c.query('INSERT INTO especialista_enfoque VALUES ($1, $2)', [id, enf[i]]);
      }
      await c.query(
        `INSERT INTO solicitud_verificacion (especialista_id, administrador_id, metodo, estado, documento_url, fecha, observaciones)
         VALUES ($1, $2, $3, $4, $5, now(), $6)`,
        e.verificado
          ? [id, admin, 'MANUAL', 'VERIFICADO', 'https://ejemplo.mx/cedula.pdf', 'Datos de demostración']
          : [id, null, 'CODIGO_QR', 'PENDIENTE', 'https://ejemplo.mx/qr-cedula.png', null],
      );
      // Horarios de 1 hora, de 9 a 13 h (hora de México), los próximos 5 días hábiles.
      if (e.verificado) {
        await c.query(
          `INSERT INTO horario (especialista_id, inicio, fin, estado)
           SELECT $1, d + make_interval(hours => h), d + make_interval(hours => h + 1), 'LIBRE'
           FROM generate_series(1, 7) AS g(n)
           -- medianoche de México expresada en UTC (las columnas timestamp guardan UTC)
           CROSS JOIN LATERAL (SELECT ((current_date + n)::timestamp AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'UTC' AS d) x
           CROSS JOIN generate_series(9, 12) AS h
           WHERE extract(isodow FROM current_date + n) < 6`,
          [id],
        );
      }
    }
  });
  console.log(`Datos de demostración cargados. Contraseña de todas las cuentas: ${CLAVE}`);
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
