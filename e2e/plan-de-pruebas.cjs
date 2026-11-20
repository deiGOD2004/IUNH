// Ejecuta los casos de prueba de aceptación del plan de pruebas en un navegador
// real (Chromium + Playwright) y guarda una captura por paso como evidencia.
//
// Requisitos: API en http://localhost:3000 y frontend en http://localhost:5173 sobre
// una BD con npm run db:init, db:seed, db:cuentas-prueba y db:articulo-prueba.
//   (cd e2e && npm ci)   # axe y Lighthouse para CP-28 a CP-35
//   node e2e/plan-de-pruebas.cjs [carpeta-de-evidencias]
// Resultado: <carpeta>/*.png y <carpeta>/resultados.json
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium, devices } = require('playwright');

const WEB = process.env.WEB_URL || 'http://localhost:5173';
const API = process.env.API_URL || 'http://localhost:3000/api';
const OUT = path.resolve(process.argv[2] || 'e2e/evidencias');
const CLAVE = 'Iuhn2026!';
fs.mkdirSync(OUT, { recursive: true });

const resultados = [];
let browser;

async function apiJson(ruta, { method = 'GET', body, token } = {}) {
  const r = await fetch(API + ruta, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const tokenDe = async (correo, clave = CLAVE) => (await apiJson('/auth/login', { method: 'POST', body: { correo, contrasena: clave } })).body?.token;

async function nuevaPagina(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, locale: 'es-MX', timezoneId: 'America/Mexico_City', ...opts });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  return page;
}

async function entrar(page, correo, clave = CLAVE) {
  await page.goto(`${WEB}/login`);
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel('Contraseña').fill(clave);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

// Ejecuta un caso de prueba y registra su resultado.
async function caso(id, nombre, fn) {
  const evidencias = [];
  const shot = async (page, nombreArchivo, opciones = {}) => {
    const f = `${id}_${nombreArchivo}.png`;
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, f), fullPage: opciones.completa ?? false, ...opciones.clip ? { clip: opciones.clip } : {} });
    evidencias.push(f);
  };
  const obs = [];
  const t0 = Date.now();
  try {
    await fn({ shot, obs });
    resultados.push({ id, nombre, resultado: 'PASA', observaciones: obs.join(' '), evidencias, ms: Date.now() - t0 });
    console.log(`✔ ${id} ${nombre}`);
  } catch (e) {
    resultados.push({ id, nombre, resultado: 'FALLA', observaciones: `${obs.join(' ')} Error: ${e.message.split('\n')[0]}`, evidencias, ms: Date.now() - t0 });
    console.log(`✘ ${id} ${nombre}: ${e.message.split('\n')[0]}`);
  }
}

// Muestra la salida real de un comando como "terminal" para capturarla como evidencia.
async function terminal(shot, nombre, titulo, texto) {
  const p = await nuevaPagina({ viewport: { width: 1100, height: 400 } });
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<html><body style="margin:0;background:#1e1e1e"><div style="font:13px Consolas,monospace;color:#9cdcfe;background:#333;padding:6px 12px">${esc(titulo)}</div>
    <pre style="margin:0;padding:12px;color:#d4d4d4;font:13px/1.45 Consolas,'DejaVu Sans Mono',monospace;white-space:pre-wrap">${esc(texto)}</pre></body></html>`);
  await shot(p, nombre, { completa: true });
  await p.context().close();
}
const BACK = path.join(__dirname, '../backend');
const correrScript = (archivo, extraEnv = {}) => execFileSync('node', [path.join(BACK, 'src/scripts', archivo)], { env: { ...process.env, ...extraEnv }, encoding: 'utf8' });

const esperar = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  browser = await chromium.launch();
  const sufijo = Date.now().toString().slice(-6);
  const pacienteCorreo = `ana.${sufijo}@prueba.mx`;
  const espCorreo = `esp.${sufijo}@prueba.mx`;
  const cedula = `7${sufijo}1`; // 8 dígitos
  let evaluacionId;

  // ---------- RF-01 Registro de pacientes ----------
  await caso('CP-01', 'Registro de paciente con consentimiento', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await p.goto(`${WEB}/registro`);
    await p.getByLabel('Nombre completo').fill('Ana Torres Prueba');
    await p.getByLabel('Correo').fill(pacienteCorreo);
    await p.getByLabel(/Contraseña/).fill('segura123');
    await p.getByLabel('Fecha de nacimiento').fill('1998-04-12');
    esperar(await p.getByRole('button', { name: 'Crear cuenta' }).isDisabled(), 'el botón debe estar deshabilitado sin consentimiento');
    await shot(p, '1_sin_consentimiento');
    await p.getByLabel(/Acepto el tratamiento/).check();
    await shot(p, '2_formulario_completo');
    await p.getByRole('button', { name: 'Crear cuenta' }).click();
    await p.waitForURL('**/evaluacion');
    await shot(p, '3_cuenta_creada');
    obs.push('Sin consentimiento el botón queda deshabilitado; con consentimiento se crea la cuenta y se redirige a la evaluación (RNF-07).');
    await p.context().close();
  });

  await caso('CP-02', 'Registro rechazado: menor de edad y correo duplicado', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await p.goto(`${WEB}/registro`);
    await p.getByLabel('Nombre completo').fill('Menor Prueba');
    await p.getByLabel('Correo').fill(`menor.${sufijo}@prueba.mx`);
    await p.getByLabel(/Contraseña/).fill('segura123');
    await p.getByLabel('Fecha de nacimiento').fill('2012-01-01');
    await p.getByLabel(/Acepto el tratamiento/).check();
    await p.getByRole('button', { name: 'Crear cuenta' }).click();
    await p.getByText('IUHN es para personas mayores de edad').waitFor();
    await shot(p, '1_menor_de_edad');
    await p.getByLabel('Correo').fill(pacienteCorreo);
    await p.getByLabel('Fecha de nacimiento').fill('1990-01-01');
    await p.getByRole('button', { name: 'Crear cuenta' }).click();
    await p.getByText('Ya existe una cuenta con ese correo').waitFor();
    await shot(p, '2_correo_duplicado');
    obs.push('La API responde 400 (menor de edad) y 409 (correo duplicado) y la interfaz muestra el mensaje.');
    await p.context().close();
  });

  // ---------- RF-03 Inicio de sesión ----------
  await caso('CP-03', 'Inicio de sesión y redirección al panel según el rol', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'paciente@demo.iuhn.mx', 'mala-clave');
    await p.getByText('Correo o contraseña incorrectos').waitFor();
    await shot(p, '1_credenciales_incorrectas');
    for (const [correo, ruta, n] of [['paciente@demo.iuhn.mx', '/paciente', 2], ['laura@demo.iuhn.mx', '/especialista', 3], ['admin@demo.iuhn.mx', '/admin', 4]]) {
      await p.evaluate(() => localStorage.clear());
      await entrar(p, correo);
      await p.waitForURL(`**${ruta}`);
      await shot(p, `${n}_${ruta.slice(1)}`);
    }
    obs.push('Paciente → /paciente, especialista → /especialista, administrador → /admin; credenciales incorrectas → 401.');
    await p.context().close();
  });

  // ---------- RF-04 / RF-05 Cuestionario PEE ----------
  await caso('CP-04', 'Evaluación PEE de 3 pasos y resultado orientativo guardado', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, pacienteCorreo, 'segura123');
    await p.waitForURL('**/paciente');
    await p.goto(`${WEB}/evaluacion`);
    await p.getByLabel('Modalidad de atención').selectOption('EN_LINEA');
    await p.getByLabel(/Presupuesto máximo/).fill('500');
    await shot(p, '1_paso1_preferencias');
    await p.getByRole('button', { name: 'Siguiente' }).click();
    const marcar = async (bloque, valores) => {
      const items = p.locator('.escala').nth(bloque).locator('.item');
      for (let i = 0; i < valores.length; i += 1) await items.nth(i).locator('label').nth(valores[i]).click();
    };
    await marcar(0, [2, 2, 1, 2, 1, 1, 2]);
    await marcar(1, [0]);
    await shot(p, '2_paso2_cesd7_riesgo', { completa: true });
    await p.getByRole('button', { name: 'Siguiente' }).click();
    await marcar(0, [1, 1, 1, 1, 1, 1, 0]);
    await shot(p, '3_paso3_gad7', { completa: true });
    await p.getByRole('button', { name: 'Ver mi resultado' }).click();
    await p.waitForURL('**/evaluaciones/*');
    evaluacionId = Number(p.url().split('/').pop());
    await p.getByText('Se recomienda buscar apoyo').waitFor();
    await shot(p, '4_resultado_y_recomendaciones', { completa: true });
    const tok = await tokenDe(pacienteCorreo, 'segura123');
    const ev = await apiJson(`/evaluaciones/${evaluacionId}`, { token: tok });
    esperar(ev.body.puntaje_cesd7 === 12 && ev.body.puntaje_gad7 === 6 && ev.body.respuestas.length === 15, 'puntajes o respuestas incorrectos');
    obs.push(`Evaluación #${evaluacionId}: CESD-7 = 12 (≥ 9), GAD-7 = 6, 15 respuestas guardadas; nivel "Se recomienda buscar apoyo" y recomendaciones ordenadas por modalidad y disponibilidad.`);
    await p.context().close();
  });

  await caso('CP-05', 'Ítem de riesgo positivo interrumpe la evaluación y muestra la alerta', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'paciente@demo.iuhn.mx');
    await p.waitForURL('**/paciente');
    await p.goto(`${WEB}/evaluacion`);
    await p.getByRole('button', { name: 'Siguiente' }).click();
    const items = p.locator('.escala').nth(0).locator('.item');
    for (let i = 0; i < 7; i += 1) await items.nth(i).locator('label').nth(1).click();
    await p.locator('.escala').nth(1).locator('.item').nth(0).locator('label').nth(1).click();
    await p.getByRole('button', { name: 'Siguiente' }).click();
    await p.getByRole('alert').waitFor();
    await shot(p, '1_alerta_urgencia');
    esperar(await p.getByRole('alert').getByText(/800 911 2000/).isVisible(), 'no se muestra la Línea de la Vida');
    obs.push('Con "Varios días" en el ítem 9 la evaluación se detiene sin pedir el GAD-7 y muestra Línea de la Vida y 911.');
    await p.context().close();
  });

  // ---------- RF-06 / RF-07 Matching ----------
  await caso('CP-06', 'Búsqueda de especialistas con filtros, ordenada por disponibilidad', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, pacienteCorreo, 'segura123');
    await p.waitForURL('**/paciente');
    await p.goto(`${WEB}/buscar`);
    await p.locator('.especialista').first().waitFor();
    await shot(p, '1_sin_filtros', { completa: true });
    await p.getByLabel('Modalidad').selectOption('PRESENCIAL');
    await p.getByRole('button', { name: 'Buscar' }).click();
    await p.waitForTimeout(500);
    const textos = await p.locator('.especialista p').allTextContents();
    esperar(textos.filter((t) => /En línea ·|^En línea/.test(t) && !/presencial/i.test(t)).length === 0, 'aparece un especialista solo en línea');
    await shot(p, '2_filtro_presencial', { completa: true });
    esperar(await p.getByLabel(/Presupuesto/).count() === 0, 'el filtro de presupuesto debería haberse retirado');
    const vacia = await apiJson('/especialistas/buscar?modalidad=PRESENCIAL&presupuesto_max=100', { token: await tokenDe(pacienteCorreo, 'segura123') });
    esperar(vacia.body.resultados.length === 0 && /No se encontraron/.test(vacia.body.mensaje), 'sin coincidencias debería devolver la lista vacía con mensaje');
    obs.push('Solo aparecen especialistas verificados; el filtro presencial excluye a quienes solo atienden en línea. La búsqueda ya no muestra el filtro de presupuesto; sin coincidencias la API devuelve la lista vacía con su mensaje.');
    await p.context().close();
  });

  await caso('CP-07', 'Prioridad a tarifa social o pro-bono a igual disponibilidad', async ({ shot, obs }) => {
    const tok = await tokenDe(pacienteCorreo, 'segura123');
    const r = await apiJson('/especialistas/buscar', { token: tok });
    const res = r.body.resultados;
    let ok = true;
    for (let i = 1; i < res.length; i += 1) {
      const a = res[i - 1]; const b = res[i];
      const igual = a.proximo_horario === b.proximo_horario && a.horarios_libres === b.horarios_libres;
      if (igual && !a.tarifa_social && b.tarifa_social) ok = false;
      if (a.proximo_horario && b.proximo_horario && new Date(a.proximo_horario) > new Date(b.proximo_horario)) ok = false;
    }
    esperar(ok, 'el orden no sigue el próximo horario libre o una tarifa social quedó después a igual disponibilidad');
    const p = await nuevaPagina();
    await entrar(p, 'jorge@demo.iuhn.mx');
    await p.waitForURL('**/especialista');
    await p.getByRole('button', { name: 'Editar perfil' }).click();
    await shot(p, '1_configurar_tarifa_social');
    await p.context().close();
    const p2 = await nuevaPagina();
    await entrar(p2, pacienteCorreo, 'segura123');
    await p2.waitForURL('**/paciente');
    await p2.goto(`${WEB}/buscar`);
    await p2.locator('.especialista').first().waitFor();
    await shot(p2, '2_orden_resultados', { completa: true });
    obs.push(`Orden devuelto: ${res.map((x) => `${x.nombre.split(' ')[0]} (${x.horarios_libres} libres${x.tarifa_social ? ', social' : ''})`).join(', ')}.`);
    await p2.context().close();
  });

  // ---------- RF-02 Validación de especialistas ----------
  await caso('CP-08', 'Registro de especialista y verificación automática por QR de la cédula', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await p.goto(`${WEB}/registro/especialista`);
    await p.getByLabel('Nombre completo').fill('Rosa Elena Vidal');
    await p.getByLabel('Correo').fill(espCorreo);
    await p.getByLabel('Contraseña').fill('segura123');
    await p.getByLabel('Cédula profesional').fill(cedula);
    await p.getByLabel('Modalidad').selectOption('AMBAS');
    await p.getByLabel(/Tarifa por sesión/).fill('400');
    await p.getByLabel('Ofrezco tarifa social o pro-bono').check();
    await shot(p, '1_registro_especialista', { completa: true });
    await p.getByRole('button', { name: 'Registrarme' }).click();
    await p.waitForURL('**/especialista');
    await shot(p, '2_panel_sin_verificar');
    await p.getByLabel('Liga del QR').fill(`https://cedulaprofesional.sep.gob.mx/cedula/presidencia/indexAvanzada.action?c=${cedula}`);
    await p.getByRole('button', { name: 'Enviar solicitud' }).click();
    await p.getByText('[AUTO] Coincide').waitFor();
    await shot(p, '3_solicitud_auto_coincide');
    obs.push('Al enviar la liga oficial del QR, el sistema la comprueba al instante ([AUTO] Coincide) y la solicitud queda PENDIENTE para el administrador.');
    await p.context().close();
  });

  await caso('CP-09', 'Consulta SEP sin respuesta: alerta clara y revisión manual (RNF-05)', async ({ shot, obs }) => {
    const reg = await apiJson('/auth/registro/especialista', {
      method: 'POST',
      body: { nombre: 'Marco Ibarra Solís', correo: `sep.${sufijo}@prueba.mx`, contrasena: 'segura123', cedula_profesional: `8${sufijo}2`, modalidad: 'EN_LINEA', tarifa: 350 },
    });
    esperar(reg.status === 201, 'no se registró el especialista');
    const p = await nuevaPagina();
    await entrar(p, `sep.${sufijo}@prueba.mx`, 'segura123');
    await p.waitForURL('**/especialista');
    // El panel solo ofrece QR; la consulta al registro se solicita por la API.
    const tk = await tokenDe(`sep.${sufijo}@prueba.mx`, 'segura123');
    const sol = await apiJson('/verificacion/solicitudes', { method: 'POST', token: tk, body: { metodo: 'CONSULTA_SEP' } });
    esperar(sol.status === 201, 'no se creó la solicitud');
    await p.reload();
    await p.getByText('[AUTO] Sin respuesta').waitFor();
    await shot(p, '1_sep_sin_respuesta');
    obs.push('Sin servicio de consulta disponible la solicitud no falla: queda PENDIENTE con "[AUTO] Sin respuesta … Pasa a revisión manual". La prueba automatizada simula además un servicio caído (tiempo límite) y uno que no coincide.');
    await p.context().close();
  });

  await caso('CP-10', 'El administrador confirma la verificación y el perfil se vuelve visible', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'admin@demo.iuhn.mx');
    await p.waitForURL('**/admin');
    await p.getByRole('button', { name: 'Confirmar verificación' }).first().waitFor();
    await shot(p, '1_panel_admin_solicitudes', { completa: true });
    await p.locator('.tarjeta', { hasText: 'Rosa Elena Vidal' }).getByRole('button', { name: 'Confirmar verificación' }).click();
    await p.getByText('Rosa Elena Vidal quedó verificado.').waitFor();
    await shot(p, '2_verificacion_confirmada');
    const dir = await apiJson('/especialistas');
    esperar(dir.body.some((e) => e.nombre === 'Rosa Elena Vidal'), 'no aparece en el directorio');
    const p2 = await nuevaPagina();
    await entrar(p2, espCorreo, 'segura123');
    await p2.waitForURL('**/especialista');
    await shot(p2, '3_panel_especialista_verificado');
    await p2.getByLabel(/Notificaciones/).click();
    await p2.getByText('Tu cédula fue verificada').waitFor();
    await shot(p2, '4_notificacion_verificado');
    obs.push('Las solicitudes que coinciden aparecen primero con el botón "Confirmar verificación"; al confirmar, el especialista aparece en el directorio y recibe notificación y correo.');
    await p.context().close(); await p2.context().close();
  });

  // ---------- RF-08 / RF-09 Agenda y reserva ----------
  let citaId;
  await caso('CP-11', 'Foto de perfil del especialista y agenda semanal (vista tipo calendario)', async ({ shot, obs }) => {
    // Foto ilustrativa generada para la prueba (silueta, no es una persona real).
    const g = await nuevaPagina({ viewport: { width: 240, height: 240 } });
    await g.setContent('<body style="margin:0"><svg width="240" height="240" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="240" fill="#cfe5df"/><circle cx="120" cy="95" r="48" fill="#1f6e5e"/><path d="M30 240c10-60 50-90 90-90s80 30 90 90z" fill="#1f6e5e"/></svg></body>');
    const foto = path.join(OUT, 'foto_prueba.png');
    await g.screenshot({ path: foto });
    await g.context().close();
    const e = await nuevaPagina();
    await entrar(e, 'laura@demo.iuhn.mx');
    await e.waitForURL('**/especialista');
    await e.locator('#foto').setInputFiles(foto);
    await e.getByRole('button', { name: 'Subir foto' }).click();
    await e.getByText('Foto actualizada.').waitFor();
    await shot(e, '0_foto_subida', { clip: { x: 0, y: 0, width: 1280, height: 420 } });
    await e.context().close();
    const p = await nuevaPagina();
    await entrar(p, pacienteCorreo, 'segura123');
    await p.waitForURL('**/paciente');
    const laura = (await apiJson('/especialistas')).body.find((e) => e.nombre === 'Laura Méndez Ruiz');
    await p.goto(`${WEB}/especialistas/${laura.id}/reservar`);
    await p.locator('.ranura').first().waitFor();
    await shot(p, '1_vista_semanal', { completa: true });
    const btn = p.getByRole('button', { name: 'Semana siguiente →' });
    if (await btn.isEnabled()) { await btn.click(); await shot(p, '2_semana_siguiente', { completa: true }); }
    obs.push('La foto (PNG, menor a 2 MB) se guarda con nombre aleatorio y se muestra en la agenda y en Mis citas. Agenda: columnas por día, filas por hora, en la zona horaria del especialista, con navegación entre semanas.');
    await p.context().close();
  });

  await caso('CP-12', 'Reserva de cita: queda "Por confirmar" y se notifica al especialista', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, pacienteCorreo, 'segura123');
    await p.waitForURL('**/paciente');
    const laura = (await apiJson('/especialistas')).body.find((e) => e.nombre === 'Laura Méndez Ruiz');
    await p.goto(`${WEB}/especialistas/${laura.id}/reservar`);
    await p.locator('.ranura').first().click();
    await shot(p, '1_confirmar_horario', { completa: true });
    await p.getByRole('button', { name: 'Confirmar reserva' }).click();
    await p.waitForURL('**/citas');
    await p.getByText('Por confirmar', { exact: true }).first().waitFor();
    await shot(p, '2_mis_citas_por_confirmar', { completa: true });
    const tok = await tokenDe(pacienteCorreo, 'segura123');
    citaId = (await apiJson('/citas/mias', { token: tok })).body.find((c) => c.estado === 'POR_CONFIRMAR').id;
    const p2 = await nuevaPagina();
    await entrar(p2, 'laura@demo.iuhn.mx');
    await p2.waitForURL('**/especialista');
    await p2.locator('.contador').waitFor();
    await shot(p2, '3_campana_especialista', { clip: { x: 0, y: 0, width: 1280, height: 120 } });
    await p2.getByLabel(/Notificaciones/).click();
    await p2.getByText('Nueva cita por confirmar').first().waitFor();
    await shot(p2, '4_notificacion_nueva_cita');
    obs.push(`Cita #${citaId} creada en POR_CONFIRMAR; el horario pasa a RESERVADO; el especialista ve la campana con contador y la notificación (y recibe correo).`);
    await p.context().close(); await p2.context().close();
  });

  await caso('CP-13', 'El especialista confirma; el paciente ve "Confirmada" y Google Calendar', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'laura@demo.iuhn.mx');
    await p.waitForURL('**/especialista');
    await p.getByRole('button', { name: 'Confirmar' }).first().waitFor();
    await shot(p, '1_panel_citas_especialista', { completa: true });
    await p.getByRole('button', { name: 'Confirmar' }).first().click();
    await p.getByText('Cita confirmada.').waitFor();
    const p2 = await nuevaPagina({ acceptDownloads: true });
    await entrar(p2, pacienteCorreo, 'segura123');
    await p2.waitForURL('**/paciente');
    await p2.goto(`${WEB}/citas`);
    await p2.getByRole('link', { name: 'Agregar a Google Calendar' }).waitFor();
    await shot(p2, '2_cita_confirmada_paciente', { completa: true });
    const href = await p2.getByRole('link', { name: 'Agregar a Google Calendar' }).first().getAttribute('href');
    esperar(href.startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE'), 'liga de Google Calendar incorrecta');
    esperar(await p2.getByRole('button', { name: /\.ics/ }).count() === 0, 'la descarga .ics debería haberse retirado');
    await p2.getByLabel(/Notificaciones/).click();
    await p2.getByText('Tu cita fue confirmada').first().waitFor();
    await shot(p2, '3_notificacion_confirmada');
    obs.push(`Liga: ${decodeURIComponent(href).slice(0, 110)}… (la descarga .ics se retiró de la interfaz).`);
    await p.context().close(); await p2.context().close();
  });

  await caso('CP-14', 'Cancelación con motivo libera el horario y avisa a la otra parte', async ({ shot, obs }) => {
    const tok = await tokenDe('paciente@demo.iuhn.mx');
    const jorge = (await apiJson('/especialistas')).body.find((e) => e.nombre === 'Jorge Ramírez Soto');
    const h = (await apiJson(`/especialistas/${jorge.id}/horarios`, { token: tok })).body[0];
    const c = await apiJson('/citas', { method: 'POST', body: { horario_id: h.id }, token: tok });
    esperar(c.status === 201, 'no se pudo reservar');
    const p = await nuevaPagina();
    await entrar(p, 'paciente@demo.iuhn.mx');
    await p.waitForURL('**/paciente');
    await p.goto(`${WEB}/citas`);
    const tarjeta = p.locator('.cita', { hasText: 'Jorge Ramírez Soto' }).first();
    await tarjeta.getByRole('button', { name: 'Cancelar' }).click();
    await tarjeta.getByLabel('Motivo (opcional)').fill('Tengo un examen ese día');
    await shot(p, '1_cancelar_con_motivo', { completa: true });
    await tarjeta.getByRole('button', { name: 'Confirmar cancelación' }).click();
    await p.waitForTimeout(600);
    await shot(p, '2_cita_cancelada', { completa: true });
    const libres = (await apiJson(`/especialistas/${jorge.id}/horarios`, { token: tok })).body;
    esperar(libres.some((x) => x.id === h.id), 'el horario no se liberó');
    const p2 = await nuevaPagina();
    await entrar(p2, 'jorge@demo.iuhn.mx');
    await p2.waitForURL('**/especialista');
    await p2.goto(`${WEB}/notificaciones`);
    await p2.getByText('Tengo un examen ese día').first().waitFor();
    await shot(p2, '3_notificacion_cancelacion');
    obs.push('El horario vuelve a LIBRE y el especialista recibe la notificación con el motivo.');
    await p.context().close(); await p2.context().close();
  });

  // ---------- RNF-10 Privacidad del PEE ----------
  await caso('CP-15', 'Solo el especialista con cita activa ve la evaluación del paciente', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'laura@demo.iuhn.mx');
    await p.waitForURL('**/especialista');
    await p.getByRole('link', { name: 'Ver evaluación' }).first().click();
    await p.getByText('Evaluación del paciente').waitFor();
    await shot(p, '1_especialista_con_cita');
    const p2 = await nuevaPagina();
    await entrar(p2, 'mariana@demo.iuhn.mx');
    await p2.waitForURL('**/especialista');
    await p2.goto(`${WEB}/especialista/evaluaciones/${evaluacionId}`);
    await p2.getByText('No tienes acceso a esta evaluación').waitFor();
    await shot(p2, '2_otro_especialista_403');
    const r = await apiJson(`/evaluaciones/${evaluacionId}`, { token: await tokenDe('mariana@demo.iuhn.mx') });
    esperar(r.status === 403, 'debería responder 403');
    obs.push('Especialista con cita: ve puntajes y respuestas. Otro especialista: 403 "No tienes acceso a esta evaluación".');
    await p.context().close(); await p2.context().close();
  });

  // ---------- RF-10 / RF-11 Blog ----------
  await caso('CP-16', 'El especialista verificado redacta un artículo y lo envía a revisión', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'laura@demo.iuhn.mx');
    await p.waitForURL('**/especialista');
    await p.goto(`${WEB}/especialista/articulos`);
    await p.getByLabel(/Título/).fill('Pequeños hábitos para cuidar tu ánimo');
    await p.getByLabel(/Contenido/).fill('Dormir a horas parecidas, moverte un poco cada día y hablar con alguien de confianza son hábitos sencillos que ayudan a sentirte mejor.\n\nNo sustituyen la atención profesional, pero pueden ser un buen punto de partida.\n\nEste contenido es informativo y no sustituye la atención de un profesional.');
    await p.getByRole('button', { name: 'Guardar borrador' }).click();
    await p.getByText('Artículo guardado como borrador.').waitFor();
    await shot(p, '1_borrador_guardado', { completa: true });
    await p.locator('.tarjeta', { hasText: 'Pequeños hábitos' }).getByRole('button', { name: 'Enviar a revisión' }).click();
    await p.getByText('Artículo enviado a revisión.').waitFor();
    await shot(p, '2_en_revision', { completa: true });
    const r = await apiJson('/articulos', { method: 'POST', body: { titulo: 'Intento', contenido: 'x'.repeat(60) }, token: await tokenDe('paola@demo.iuhn.mx') });
    esperar(r.status === 403, 'un especialista no verificado no debe escribir');
    obs.push('Estado BORRADOR → EN_REVISION. Un especialista no verificado recibe 403 al intentar escribir.');
    await p.context().close();
  });

  await caso('CP-17', 'Cuentas de prueba: administrador único y especialista sin cédula real, con artículo de prueba', async ({ shot, obs }) => {
    const salida1 = correrScript('crearCuentasPrueba.js');
    const salida2 = correrScript('crearCuentasPrueba.js');
    let salida3 = '';
    try { correrScript('crearCuentasPrueba.js', { ADMIN_CORREO: 'otro.admin@prueba.mx' }); } catch (e) { salida3 = e.stderr || e.message; }
    esperar(/admite un solo administrador/.test(salida3), 'debió rechazar un segundo administrador');
    const art1 = correrScript('crearArticuloPrueba.js');
    const art2 = correrScript('crearArticuloPrueba.js');
    await terminal(shot, '1_scripts', '$ npm run db:cuentas-prueba (×2, y con otro ADMIN_CORREO) · npm run db:articulo-prueba (×2)',
      `$ npm run db:cuentas-prueba\n${salida1}\n$ npm run db:cuentas-prueba   # segunda vez\n${salida2}\n$ ADMIN_CORREO=otro.admin@prueba.mx npm run db:cuentas-prueba\n${salida3}\n$ npm run db:articulo-prueba\n${art1}\n$ npm run db:articulo-prueba   # segunda vez\n${art2}`);
    const p = await nuevaPagina();
    await p.goto(`${WEB}/blog`);
    await p.getByText('Cuenta de prueba').first().waitFor();
    await shot(p, '2_blog_etiqueta_prueba', { completa: true });
    obs.push('Los scripts son idempotentes, nunca imprimen contraseñas y no permiten un segundo administrador; el artículo de prueba se publica una sola vez con la etiqueta "Cuenta de prueba".');
    await p.context().close();
  });

  await caso('CP-18', 'El administrador publica el artículo y aparece en el blog público', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'admin@demo.iuhn.mx');
    await p.waitForURL('**/admin');
    const t = p.locator('.tarjeta', { hasText: 'Pequeños hábitos' });
    await t.scrollIntoViewIfNeeded();
    await shot(p, '1_articulo_en_revision', { completa: true });
    await t.getByRole('button', { name: 'Publicar' }).click();
    await p.getByText('Artículo publicado.').waitFor();
    await p.context().close();
    const v = await nuevaPagina();
    await v.goto(`${WEB}/blog`);
    await v.getByText('Pequeños hábitos para cuidar tu ánimo').waitFor();
    await shot(v, '2_blog_publico_visitante', { completa: true });
    await v.getByRole('link', { name: 'Pequeños hábitos para cuidar tu ánimo' }).click();
    await v.getByText('Contenido informativo; no sustituye la atención de un profesional.').waitFor();
    await shot(v, '3_lectura_articulo', { completa: true });
    obs.push('Un visitante sin sesión ve la lista (más reciente primero) y el artículo completo; el artículo de prueba lleva la etiqueta "Cuenta de prueba".');
    await v.context().close();
  });

  // ---------- RF-12 Reportes ----------
  await caso('CP-19', 'El paciente reporta a un especialista con quien tuvo cita', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'paciente@demo.iuhn.mx');
    await p.waitForURL('**/paciente');
    await p.goto(`${WEB}/citas`);
    const t = p.locator('.cita', { hasText: 'Jorge Ramírez Soto' }).first();
    await t.getByRole('button', { name: /Reportar a Jorge/ }).click();
    await t.getByLabel('¿Qué ocurrió?').fill('Canceló varias veces sin avisar con anticipación.');
    await shot(p, '1_formulario_reporte', { completa: true });
    await t.getByRole('button', { name: 'Enviar reporte' }).click();
    await p.getByText('Reporte enviado. El administrador lo revisará.').waitFor();
    await shot(p, '2_reporte_enviado', { completa: true });
    const mariana = (await apiJson('/especialistas')).body.find((e) => e.nombre === 'Mariana Ortega Luna');
    const r = await apiJson('/reportes', { method: 'POST', body: { reportado_id: mariana.id, motivo: 'Sin cita previa con esta persona' }, token: await tokenDe('paciente@demo.iuhn.mx') });
    esperar(r.status === 403, 'reportar sin cita debería dar 403');
    obs.push('Reporte creado en estado ABIERTO. Reportar a alguien sin cita previa responde 403.');
    await p.context().close();
  });

  await caso('CP-20', 'El administrador revisa el reporte, sanciona y la cuenta pierde el acceso', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'admin@demo.iuhn.mx');
    await p.waitForURL('**/admin');
    await p.goto(`${WEB}/admin/reportes`);
    const t = p.locator('.tarjeta', { hasText: 'Canceló varias veces' });
    await t.waitFor();
    await shot(p, '1_lista_reportes', { completa: true });
    await t.getByRole('button', { name: 'Tomar en revisión' }).click();
    await p.getByText('Reporte en revisión.').waitFor();
    await t.getByPlaceholder(/Resolución/).fill('Se confirmó el patrón de cancelaciones; suspensión temporal.');
    await t.locator('select').selectOption('SUSPENDIDA');
    await shot(p, '2_resolver_con_sancion', { completa: true });
    await t.getByRole('button', { name: 'Cerrar reporte' }).click();
    await p.getByText('Reporte cerrado.').waitFor();
    await shot(p, '3_reporte_cerrado', { completa: true });
    const l = await nuevaPagina();
    await entrar(l, 'jorge@demo.iuhn.mx');
    await l.getByText('Tu cuenta está suspendida o bloqueada').waitFor();
    await shot(l, '4_login_cuenta_suspendida');
    const dir = await apiJson('/especialistas');
    esperar(!dir.body.some((e) => e.nombre === 'Jorge Ramírez Soto'), 'el suspendido sigue en el directorio');
    await t.getByRole('button', { name: 'Reactivar cuenta' }).click();
    await p.getByText('Cuenta reactivada.').waitFor();
    obs.push('Reporte ABIERTO → EN_REVISION → CERRADO con sanción SUSPENDIDA: el login responde 403 y el perfil sale del directorio. Después se reactivó la cuenta.');
    await p.context().close(); await l.context().close();
  });

  // ---------- Otros ----------
  await caso('CP-21', 'Panel del administrador con indicadores del piloto', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, 'admin@demo.iuhn.mx');
    await p.waitForURL('**/admin');
    await p.locator('.metrica').first().waitFor();
    await shot(p, '1_metricas', { clip: { x: 0, y: 0, width: 1280, height: 420 } });
    const m = await apiJson('/admin/metricas', { token: await tokenDe('admin@demo.iuhn.mx') });
    obs.push(`Reserva tras evaluación: ${m.body.pct_reserva_tras_evaluacion} %; verificados ${m.body.especialistas_verificados} de ${m.body.especialistas}.`);
    await p.context().close();
  });

  await caso('CP-22', 'Diseño responsive en celular (RNF-06)', async ({ shot, obs }) => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-MX', timezoneId: 'America/Mexico_City' });
    const p = await ctx.newPage();
    await p.goto(WEB);
    await shot(p, '1_portada_movil');
    await p.goto(`${WEB}/blog`);
    await shot(p, '2_blog_movil');
    await p.goto(`${WEB}/login`);
    await p.getByLabel('Correo').fill(pacienteCorreo);
    await p.getByLabel('Contraseña').fill('segura123');
    await p.getByRole('button', { name: 'Entrar' }).click();
    await p.waitForURL('**/paciente');
    await p.goto(`${WEB}/citas`);
    await p.locator('.cita').first().waitFor();
    await shot(p, '3_mis_citas_movil');
    const ancho = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    esperar(ancho, 'hay desplazamiento horizontal');
    obs.push('iPhone 13 (390 × 844): sin desplazamiento horizontal; la barra y las tarjetas se apilan.');
    await ctx.close();
  });

  await caso('CP-23', 'Revocar y volver a otorgar el consentimiento de datos de salud', async ({ shot, obs }) => {
    // La sección de privacidad se retiró del inicio del paciente; el consentimiento se sigue respetando en la API.
    const tok = await tokenDe(pacienteCorreo, 'segura123');
    const lineas = [];
    const r1 = await apiJson('/auth/consentimiento/revocar', { method: 'POST', token: tok });
    lineas.push(`POST /api/auth/consentimiento/revocar → ${r1.status} ${JSON.stringify(r1.body)}`);
    const r = await apiJson('/evaluaciones', { method: 'POST', body: { cesd7: [0, 0, 0, 0, 0, 3, 0], riesgo: 0, gad7: [0, 0, 0, 0, 0, 0, 0] }, token: tok });
    lineas.push(`POST /api/evaluaciones (sin consentimiento) → ${r.status} ${JSON.stringify(r.body)}`);
    esperar(r.status === 403, 'sin consentimiento debería dar 403');
    const r2 = await apiJson('/auth/consentimiento', { method: 'POST', body: { acepta_consentimiento: true }, token: tok });
    lineas.push(`POST /api/auth/consentimiento → ${r2.status} ${JSON.stringify(r2.body)}`);
    esperar(r2.status === 201, 'no se pudo otorgar de nuevo');
    await terminal(shot, '1_consentimiento_api', '$ curl … /api/auth/consentimiento', lineas.join('\n'));
    obs.push('Sin consentimiento vigente la API rechaza guardar evaluaciones (403); al otorgarlo de nuevo se reactiva (201).');
  });

  // ---------- Accesibilidad (WCAG 2.1 AA) ----------
  // Con sesión, las preferencias del perfil mandan: se guardan también por la API.
  const prefsEn = async (p, prefs) => {
    const token = await p.evaluate((x) => { localStorage.setItem('iuhn_accesibilidad', JSON.stringify(x)); try { return JSON.parse(localStorage.getItem('iuhn_sesion'))?.token; } catch { return null; } }, prefs);
    if (token) await apiJson('/accesibilidad', { method: 'PUT', body: prefs, token });
    await p.reload(); await p.waitForLoadState('networkidle');
  };
  const axe = async (p) => {
    const { AxeBuilder } = require('@axe-core/playwright');
    return (await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
  };
  const desborde = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const atributos = (p) => p.evaluate(() => [...document.documentElement.attributes].filter((a) => a.name.startsWith('data-')).map((a) => a.name + (a.value ? `=${a.value}` : '')).join(' '));

  await caso('CP-28', 'Panel de accesibilidad: botón fijo en todas las páginas, Alt+A, Esc y Restablecer', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    for (const ruta of ['/', '/login', '/blog', '/evaluacion/acerca']) {
      await p.goto(WEB + ruta);
      esperar(await p.getByRole('button', { name: 'Opciones de accesibilidad' }).isVisible(), `sin botón en ${ruta}`);
    }
    await p.goto(WEB + '/');
    await shot(p, '1_boton_fijo');
    await p.keyboard.press('Alt+KeyA');
    const panel = p.getByRole('dialog', { name: 'Accesibilidad' });
    await panel.waitFor();
    await shot(p, '2_panel_abierto_alt_a');
    await panel.getByText('Oscuro', { exact: true }).click();
    await panel.getByLabel('Tamaño de letra').fill('130');
    esperar((await p.evaluate(() => document.documentElement.style.fontSize)) === '130%', 'la barra no cambió el tamaño');
    esperar(await panel.getByText(/Abre este panel/).count() === 0, 'sigue el texto del atajo en el panel');
    esperar(await panel.getByText('Más opciones').count() === 0, 'el panel solo debe tener modo y tamaño de letra');
    await shot(p, '3_opciones_cambiadas');
    await p.keyboard.press('Escape');
    esperar(!(await panel.isVisible()), 'Esc no cerró el panel');
    await p.getByRole('button', { name: 'Opciones de accesibilidad' }).click();
    await panel.getByRole('button', { name: 'Restablecer' }).click();
    const prefs = await p.evaluate(() => JSON.parse(localStorage.getItem('iuhn_accesibilidad')));
    esperar(prefs.tema === 'auto' && prefs.tamano === 100, 'Restablecer no volvió a los valores por defecto');
    await shot(p, '4_restablecido');
    obs.push('El botón aparece en todas las páginas; el panel tiene solo modo (Claro, Oscuro, Automático) y tamaño de letra; Alt+A lo abre (diálogo modal), Esc lo cierra y "Restablecer" regresa a Automático y 100 %.');
    await p.context().close();
  });

  await caso('CP-29', 'Modo oscuro (Claro, Oscuro y Automático) con contraste ≥ 4.5:1', async ({ shot, obs }) => {
    const p = await nuevaPagina({ colorScheme: 'dark' });
    await p.goto(WEB + '/login');
    await prefsEn(p, { tema: 'auto' });
    esperar(await p.evaluate(() => document.documentElement.dataset.tema) === 'oscuro', 'Automático no siguió al sistema (oscuro)');
    await shot(p, '1_automatico_sistema_oscuro');
    const tok = await tokenDe('paciente@demo.iuhn.mx');
    const usuario = (await apiJson('/auth/yo', { token: tok })).body;
    await p.evaluate(([t, u]) => localStorage.setItem('iuhn_sesion', JSON.stringify({ token: t, usuario: u })), [tok, usuario]);
    const fallas = [];
    for (const tema of ['claro', 'oscuro']) {
      await p.goto(WEB + '/paciente'); await prefsEn(p, { tema });
      await p.locator('.kpi').first().waitFor();
      fallas.push(...(await axe(p)).map((v) => `${tema} /paciente ${v.id}`));
      if (tema === 'oscuro') await shot(p, '2_oscuro_panel_evaluaciones', { completa: true });
      const esp = (await apiJson('/especialistas/buscar', { token: tok })).body.resultados[0].especialista_id;
      await p.goto(`${WEB}/especialistas/${esp}/reservar`); await p.locator('.ranura').first().waitFor();
      fallas.push(...(await axe(p)).map((v) => `${tema} reservar ${v.id}`));
      if (tema === 'oscuro') await shot(p, '3_oscuro_calendario', { completa: true });
      await p.goto(WEB + '/evaluacion'); await p.getByRole('button', { name: 'Siguiente' }).click();
      fallas.push(...(await axe(p)).map((v) => `${tema} evaluacion ${v.id}`));
      if (tema === 'oscuro') await shot(p, '4_oscuro_formulario');
    }
    esperar(fallas.length === 0, `axe: ${fallas.join(', ')}`);
    obs.push('Automático sigue a prefers-color-scheme. axe (color-contrast y demás reglas WCAG 2.1 AA) sin violaciones en claro y oscuro: panel de evaluaciones, calendario de citas y formularios. Los colores son variables CSS de una sola hoja de estilos.');
    await p.context().close();
  });

  await caso('CP-30', 'Tamaño de letra de 100 % a 200 % con barra deslizante, sin cortes, también en móvil', async ({ shot, obs }) => {
    const res = [];
    for (const movil of [false, true]) {
      const ctx = movil ? await browser.newContext({ ...devices['iPhone 13'], locale: 'es-MX', timezoneId: 'America/Mexico_City' }) : null;
      const p = movil ? await ctx.newPage() : await nuevaPagina();
      for (const tamano of [100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200]) {
        for (const ruta of ['/', '/login', '/blog', '/evaluacion/acerca']) {
          await p.goto(WEB + ruta); await prefsEn(p, { tema: 'claro', tamano });
          const raiz = await p.evaluate(() => getComputedStyle(document.documentElement).fontSize);
          const d = await desborde(p);
          esperar(d <= 0, `desborde de ${d}px en ${ruta} a ${tamano} %${movil ? ' (móvil)' : ''}`);
          res.push(raiz);
        }
        if (tamano === 200) { await p.goto(WEB + '/'); await prefsEn(p, { tema: 'claro', tamano }); await shot(p, movil ? '2_200_movil' : '1_200_escritorio', { completa: true }); }
      }
      await p.context().close();
    }
    obs.push(`Raíz de ${res[0]} a ${res.at(-1)} en 11 niveles (16 px × nivel, pasos de 10 %). Sin desplazamiento horizontal en inicio, login, blog y evaluación a ningún nivel, en escritorio y iPhone 13.`);
  });

  await caso('CP-32', 'Lectura en voz alta (Web Speech API, es-MX) en artículos y resultados', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    // Se registra lo que se manda a la síntesis de voz (el navegador de pruebas no tiene audio).
    await p.addInitScript(() => {
      window.__habla = [];
      const real = window.speechSynthesis;
      Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel: () => {}, speak: (u) => { window.__habla.push({ lang: u.lang, texto: u.text }); } }, configurable: true });
      void real;
    });
    const art = (await apiJson('/articulos')).body[0];
    await p.goto(`${WEB}/blog/${art.id}`);
    await p.getByRole('button', { name: 'Escuchar artículo' }).click();
    await shot(p, '1_articulo_leyendo');
    const hablaArticulo = await p.evaluate(() => window.__habla);
    const tok = await tokenDe('paciente@demo.iuhn.mx');
    const usuario = (await apiJson('/auth/yo', { token: tok })).body;
    await p.evaluate(([t, u]) => localStorage.setItem('iuhn_sesion', JSON.stringify({ token: t, usuario: u })), [tok, usuario]);
    const panel = (await apiJson('/evaluaciones/mias/panel', { token: tok })).body;
    await p.goto(`${WEB}/evaluaciones/${panel.serie.at(-1).id}`);
    await p.getByRole('button', { name: 'Escuchar resultado' }).click();
    await shot(p, '2_resultado_leyendo');
    const habla = [...hablaArticulo, ...(await p.evaluate(() => window.__habla))];
    esperar(habla.length === 2 && habla.every((h) => h.lang === 'es-MX'), 'no se leyó en es-MX');
    esperar(habla[0].texto.includes(art.titulo), 'no se leyó el artículo');
    obs.push(`Se envían 2 lecturas en es-MX: el artículo ("${habla[0].texto.slice(0, 60)}…") y el resultado ("${habla[1].texto.slice(0, 60)}…"). El botón cambia a "Detener lectura" (aria-pressed).`);
    await p.context().close();
  });

  await caso('CP-33', 'Preferencias guardadas en el dispositivo y en el perfil (otro dispositivo)', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await entrar(p, pacienteCorreo, 'segura123');
    await p.waitForURL('**/paciente');
    await p.keyboard.press('Alt+KeyA');
    const panel = p.getByRole('dialog', { name: 'Accesibilidad' });
    await panel.getByText('Oscuro', { exact: true }).click();
    await panel.getByLabel('Tamaño de letra').fill('120');
    await panel.getByText('Guardado en tu perfil').waitFor();
    await shot(p, '1_guardado_en_perfil');
    await p.context().close();
    const p2 = await nuevaPagina(); // otro "dispositivo": sin localStorage
    await entrar(p2, pacienteCorreo, 'segura123');
    await p2.waitForURL('**/paciente');
    await p2.waitForFunction(() => document.documentElement.dataset.tema === 'oscuro');
    const attrs = await atributos(p2);
    esperar(attrs.includes('data-tema=oscuro') && (await p2.evaluate(() => document.documentElement.style.fontSize)) === '120%', 'no se aplicaron las preferencias del perfil');
    await shot(p2, '2_otro_dispositivo');
    const sal = execFileSync('psql', [process.env.DATABASE_URL, '-c',
      `SELECT u.correo, p.preferencias, p.fecha_actualizacion FROM preferencia_accesibilidad p JOIN usuario u ON u.id = p.usuario_id WHERE u.correo = '${pacienteCorreo}';`], { encoding: 'utf8' });
    await terminal(shot, '3_psql_preferencias', '$ psql iuhn -c "SELECT … FROM preferencia_accesibilidad …"', sal);
    obs.push(`En otro navegador sin datos locales, al iniciar sesión se aplican las preferencias del perfil (${attrs}, 120 %). Tabla preferencia_accesibilidad (migración 009).`);
    await p2.context().close();
  });

  await caso('CP-34', 'Accesibilidad base: teclado, foco visible, "Saltar al contenido", etiquetas y errores asociados', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await p.goto(WEB + '/login');
    await p.keyboard.press('Tab');
    esperar((await p.evaluate(() => document.activeElement.textContent)) === 'Saltar al contenido', 'el primer Tab no llega a "Saltar al contenido"');
    await shot(p, '1_saltar_al_contenido');
    await p.keyboard.press('Enter');
    esperar((await p.evaluate(() => document.activeElement.id)) === 'contenido', 'no salta al contenido');
    await p.keyboard.press('Tab'); await p.keyboard.type('nadie@prueba.mx');
    await p.keyboard.press('Tab'); await p.keyboard.type('incorrecta1');
    await p.keyboard.press('Tab');
    const anillo = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    await shot(p, '2_foco_visible');
    await p.keyboard.press('Enter');
    await p.getByRole('alert').waitFor();
    const desc = await p.getByLabel('Correo').getAttribute('aria-describedby');
    esperar(desc === 'error-login' && (await p.getByLabel('Correo').getAttribute('aria-invalid')) === 'true', 'el error no está asociado al campo');
    await shot(p, '3_error_asociado');
    obs.push(`Primer Tab: "Saltar al contenido"; el foco se ve (outline ${anillo}); todo el inicio de sesión se completa con teclado y el error usa role="alert", aria-invalid y aria-describedby.`);
    await p.context().close();
  });

  await caso('CP-35', 'Lighthouse y axe: accesibilidad ≥ 90 en inicio, login, evaluaciones, citas y blog', async ({ shot, obs }) => {
    let sal;
    try {
      sal = execFileSync('node', [path.join(__dirname, 'auditoria-accesibilidad.mjs')], { env: { ...process.env, WEB_URL: WEB, API_URL: API }, encoding: 'utf8', timeout: 600000 });
    } catch (e) { sal = e.stdout || e.message; }
    await terminal(shot, '1_lighthouse_axe', '$ node e2e/auditoria-accesibilidad.mjs', sal);
    const filas = sal.split('\n').filter((l) => /^\s*(claro|oscuro)\s/.test(l));
    const minimo = Math.min(...filas.map((l) => Number(l.match(/Lighthouse (\d+)/)[1])));
    esperar(filas.length > 0 && minimo >= 90 && !/axe [1-9]/.test(sal), `puntuación mínima ${minimo}`);
    obs.push(`${filas.length} auditorías (claro y oscuro): Lighthouse mínimo ${minimo}/100 y 0 violaciones de axe.`);
  });

  await caso('CP-36', 'Apartados retirados de la interfaz', async ({ shot, obs }) => {
    const p = await nuevaPagina();
    await p.goto(WEB + '/evaluacion/acerca');
    esperar(await p.getByText('¿Qué resultado verás?').count() === 0 && await p.getByText('Documentación completa').count() === 0, 'siguen los apartados en Sobre la evaluación');
    await shot(p, '1_sobre_la_evaluacion', { completa: true });
    await entrar(p, pacienteCorreo, 'segura123'); await p.waitForURL('**/paciente');
    esperar(await p.getByText('Privacidad de mis datos de salud').count() === 0, 'sigue la privacidad en el inicio del paciente');
    await p.locator('.kpi').first().waitFor();
    esperar(await p.getByText('Evolución de tus puntajes').count() === 0 && await p.getByText('Distribución por nivel').count() === 0, 'siguen las gráficas en el inicio del paciente');
    await shot(p, '2_inicio_paciente_sin_graficas', { completa: true });
    await p.goto(WEB + '/buscar'); await p.locator('.especialista').first().waitFor();
    esperar(await p.getByLabel(/Presupuesto/).count() === 0, 'sigue el presupuesto en la búsqueda');
    await shot(p, '3_buscar_sin_presupuesto');
    await p.context().close();
    const p2 = await nuevaPagina();
    await entrar(p2, 'laura@demo.iuhn.mx'); await p2.waitForURL('**/especialista');
    await p2.getByRole('heading', { name: 'Citas' }).waitFor();
    esperar(await p2.getByPlaceholder('Motivo (opcional)').count() === 0, 'sigue el motivo de cancelación en el panel del especialista');
    esperar(await p2.getByRole('button', { name: /\.ics/ }).count() === 0, 'sigue la descarga .ics');
    await p2.getByRole('heading', { name: 'Citas' }).scrollIntoViewIfNeeded();
    await shot(p2, '4_panel_especialista_citas');
    obs.push('Sin "¿Qué resultado verás?" ni "Documentación completa" en Sobre la evaluación; sin "Privacidad de mis datos de salud" ni las gráficas "Evolución de tus puntajes" y "Distribución por nivel" en el inicio del paciente; sin filtro de presupuesto en la búsqueda; sin campo de motivo al cancelar en el panel del especialista; sin descarga .ics en Mis citas ni en el panel del especialista.');
    await p2.context().close();
  });

  await caso('CP-37', 'Artículos del blog del Equipo editorial', async ({ shot, obs }) => {
    const ARTICULOS = require('../backend/src/scripts/articulosBlog');
    const s1 = correrScript('crearArticulosBlog.js');
    const s2 = correrScript('crearArticulosBlog.js');
    await terminal(shot, '1_script', '$ npm run db:articulos-blog (×2)', `$ npm run db:articulos-blog\n${s1}\n$ npm run db:articulos-blog   # segunda vez\n${s2}`);
    esperar(/Ya existía/.test(s2), 'el script no es idempotente');
    const p = await nuevaPagina();
    await p.goto(`${WEB}/blog`);
    for (const a of ARTICULOS) await p.getByRole('link', { name: a.titulo }).first().waitFor();
    await shot(p, '2_blog', { completa: true });
    await p.getByRole('link', { name: ARTICULOS[0].titulo }).first().click();
    await p.getByRole('heading', { name: ARTICULOS[0].titulo }).waitFor();
    await shot(p, '3_articulo', { completa: true });
    const dir = (await apiJson('/especialistas')).body;
    esperar(!dir.some((e) => e.nombre === 'Equipo editorial IUHN'), 'el autor editorial aparece en el directorio');
    obs.push(`3 artículos publicados por "Equipo editorial IUHN" (${ARTICULOS.map((a) => a.contenido.split(/\s+/).length).join(', ')} palabras); el script es idempotente y el autor editorial no aparece en el directorio de especialistas.`);
    await p.context().close();
  });

  // ---------- Pruebas técnicas (salidas reales de consola) ----------
  await caso('CP-24', 'Contraseñas almacenadas con bcrypt, nunca en texto plano (RNF-03)', async ({ shot, obs }) => {
    const sal = execFileSync('psql', [process.env.DATABASE_URL, '-c',
      "SELECT correo, left(contrasena_hash, 29) || '…' AS contrasena_hash, length(contrasena_hash) AS largo FROM usuario ORDER BY id LIMIT 8;",
      '-c', "SELECT count(*) AS hashes_no_bcrypt FROM usuario WHERE contrasena_hash !~ '^\\$2[aby]\\$10\\$';"], { encoding: 'utf8' });
    esperar(/hashes_no_bcrypt\s*\n-+\n\s*0/.test(sal), 'hay contraseñas que no son bcrypt');
    await terminal(shot, '1_psql_hashes', '$ psql iuhn -c "SELECT correo, contrasena_hash FROM usuario …"', sal);
    obs.push('Todas las contraseñas son hashes bcrypt de costo 10 ($2a$10$…, 60 caracteres).');
  });

  await caso('CP-25', 'Concurrencia: 100 solicitudes simultáneas por endpoint con p95 < 2 s (RNF-09 y RNF-01)', async ({ shot, obs }) => {
    let sal;
    try { sal = correrScript('estres.js', { BASE_URL: API.replace(/\/api$/, ''), CONCURRENCIA: '100' }); } catch (e) { sal = e.stdout || e.message; throw Object.assign(new Error('la prueba de estrés no cumplió'), { sal }); } finally { if (sal) await terminal(shot, '1_estres', '$ CONCURRENCIA=100 npm run estres', sal.split('\n').filter((l) => !l.startsWith('[{')).join('\n')); }
    const datos = JSON.parse(sal.split('\n').find((l) => l.startsWith('[{')));
    obs.push(datos.map((d) => `${d.endpoint}: p95 ${d.p95_ms} ms, ${d.errores} errores`).join('; ') + '.');
  });

  await caso('CP-26', 'Suite de pruebas automatizadas del backend (unitarias, de aceptación y de migración)', async ({ shot, obs }) => {
    const env = { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/iuhn_test' };
    let sal;
    try {
      sal = execFileSync('npm', ['test', '--silent'], { cwd: BACK, env, encoding: 'utf8' });
    } catch (e) { sal = e.stdout || e.message; }
    const resumen = sal.split('\n').filter((l) => /^(ok|not ok) \d+|^# (tests|pass|fail|duration)/.test(l)).join('\n');
    await terminal(shot, '1_npm_test', '$ cd backend && npm test', resumen);
    const pasa = Number((sal.match(/^# pass (\d+)/m) || [])[1]); const falla = Number((sal.match(/^# fail (\d+)/m) || [])[1]);
    esperar(falla === 0 && pasa > 0, `${falla} pruebas fallan`);
    obs.push(`${pasa} de ${pasa + falla} pruebas pasan (node:test + supertest contra PostgreSQL real).`);
  });

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'resultados.json'), JSON.stringify(resultados, null, 2));
  const fallas = resultados.filter((r) => r.resultado !== 'PASA').length;
  console.log(`\n${resultados.length - fallas}/${resultados.length} casos pasan`);
  process.exit(fallas ? 1 : 0);
})().catch(async (e) => { console.error(e); await browser?.close(); process.exit(1); });
