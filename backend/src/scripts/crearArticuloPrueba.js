// Crea 1 artículo de prueba en el blog siguiendo el flujo real de estados
// (diagrama de clases): BORRADOR → EN_REVISION (enviarARevision) → PUBLICADO
// (publicar(revisor)). Autor: el especialista de prueba; revisor: el administrador único.
// Es idempotente: si ya existe un artículo del autor con el mismo título, no lo duplica.
require('dotenv').config();
const { pool, tx, sqlVerificado } = require('../db');
const { validarArticulo } = require('../services/articulos');

const TITULO = 'Artículo de prueba: cómo prepararte para tu primera consulta';
const CONTENIDO = [
  '[Contenido de prueba]',
  '',
  'La primera sesión con un especialista suele servir para conocerse. Es normal que te pregunte qué te motivó a buscar apoyo, cómo ha sido tu día a día últimamente y qué esperas del proceso. No tienes que llegar con todo resuelto ni con las palabras exactas.',
  '',
  'Puede ayudarte llevar algunos datos a la mano: tus horarios disponibles, si tomas algún medicamento recetado, y una lista breve de temas que te gustaría tratar. Anotar dudas antes de la cita evita que se te olviden en el momento.',
  '',
  'Si dudas entre atención en línea o presencial, piensa en tu privacidad, tu conexión a internet y el tiempo de traslado. En IUHN puedes filtrar por modalidad y elegir la que te resulte más cómoda.',
  '',
  'También está bien cambiar de especialista. Sentirte en confianza es parte del proceso, y buscar a otra persona no es empezar de cero.',
  '',
  'Este contenido es informativo y no sustituye la atención de un profesional. Si estás en crisis, llama a la Línea de la Vida 800 911 2000 o al 911.',
].join('\n');

function fallar(msg) { throw Object.assign(new Error(msg), { claro: true }); }

(async () => {
  const correo = (process.env.ESPECIALISTA_PRUEBA_CORREO || '').trim().toLowerCase();
  if (!correo) fallar('Falta ESPECIALISTA_PRUEBA_CORREO. Primero corre npm run db:cuentas-prueba.');
  const datos = validarArticulo({ titulo: TITULO, contenido: CONTENIDO }); // mismas reglas que la API

  const r = await tx(async (c) => {
    const { rows: esp } = await c.query(
      `SELECT s.usuario_id, ${sqlVerificado('s.usuario_id')} AS verificado
       FROM especialista s JOIN usuario u ON u.id = s.usuario_id WHERE u.correo = $1`,
      [correo],
    );
    const { rows: adm } = await c.query('SELECT usuario_id FROM administrador ORDER BY usuario_id LIMIT 1');
    if (!esp[0] || !adm[0]) fallar('No existe el especialista de prueba o el administrador. Primero corre npm run db:cuentas-prueba.');
    if (!esp[0].verificado) fallar('El especialista de prueba no está verificado. Primero corre npm run db:cuentas-prueba.');
    const autor = esp[0].usuario_id;

    const { rows: ya } = await c.query('SELECT id, titulo, estado FROM articulo WHERE autor_id = $1 AND titulo = $2', [autor, datos.titulo]);
    if (ya[0]) return { ...ya[0], existente: true };

    const { rows } = await c.query(
      "INSERT INTO articulo (autor_id, titulo, contenido, fecha_publicacion, estado) VALUES ($1, $2, $3, NULL, 'BORRADOR') RETURNING id, titulo",
      [autor, datos.titulo, datos.contenido],
    );
    const id = rows[0].id;
    await c.query("UPDATE articulo SET estado = 'EN_REVISION' WHERE id = $1 AND estado = 'BORRADOR'", [id]); // enviarARevision()
    // revisor: administrador único (sin columna en la BD v1)
    await c.query("UPDATE articulo SET estado = 'PUBLICADO', fecha_publicacion = current_date WHERE id = $1 AND estado = 'EN_REVISION'", [id]);
    return { id, titulo: rows[0].titulo, estado: 'PUBLICADO', existente: false };
  });
  console.log(`${r.existente ? 'El artículo de prueba ya existía' : 'Artículo de prueba publicado'}: #${r.id} · ${r.titulo}`);
  await pool.end();
})().catch(async (e) => {
  console.error(e.claro ? e.message : e);
  await pool.end().catch(() => {});
  process.exit(1);
});
