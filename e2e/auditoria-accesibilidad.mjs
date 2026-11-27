// Auditoría de accesibilidad (WCAG 2.1 AA) con Lighthouse y axe-core en las páginas
// principales, en tema claro y oscuro. Requiere (cd e2e && npm ci).
//   WEB_URL=http://localhost:5173 API_URL=http://localhost:3000/api node e2e/auditoria-accesibilidad.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import lighthouse from 'lighthouse';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

const WEB = process.env.WEB_URL || 'http://localhost:5173';
const API = process.env.API_URL || 'http://localhost:3000/api';
const PUERTO = 9333;
const json = async (ruta, opts = {}) => (await fetch(API + ruta, opts)).json();

const sesion = await json('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ correo: 'paciente@demo.iuhn.mx', contrasena: 'Iuhn2026!' }) });
const auth = { headers: { Authorization: `Bearer ${sesion.token}` } };
const evId = (await json('/evaluaciones/mias/panel', auth)).serie.at(-1).id;
const espId = (await json('/especialistas/buscar', auth)).resultados[0].especialista_id;
const articulo = (await json('/articulos'))[0].id;

const PAGINAS = [
  ['Inicio', '/', false],
  ['Login', '/login', false],
  ['Evaluaciones (panel)', '/paciente', true],
  ['Evaluación', '/evaluacion', true],
  ['Resultado', `/evaluaciones/${evId}`, true],
  ['Citas: calendario', `/especialistas/${espId}/reservar`, true],
  ['Mis citas', '/citas', true],
  ['Blog', '/blog', false],
  ['Artículo', `/blog/${articulo}`, false],
];

const browser = await chromium.launch({ args: [`--remote-debugging-port=${PUERTO}`] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const resultados = [];
let falla = false;
for (const tema of ['claro', 'oscuro']) {
  for (const [nombre, ruta, conSesion] of PAGINAS) {
    await page.goto(WEB + '/login');
    await page.evaluate(([s, a, t]) => {
      localStorage.setItem('iuhn_accesibilidad', JSON.stringify({ tema: t }));
      if (a) localStorage.setItem('iuhn_sesion', JSON.stringify(s)); else localStorage.removeItem('iuhn_sesion');
    }, [sesion, conSesion, tema]);
    // Con sesión, las preferencias del perfil mandan sobre las locales.
    if (conSesion) await fetch(`${API}/accesibilidad`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...auth.headers }, body: JSON.stringify({ tema }) });
    const { lhr } = await lighthouse(WEB + ruta, {
      port: PUERTO, onlyCategories: ['accessibility'], output: 'json', logLevel: 'error',
      disableStorageReset: true, formFactor: 'desktop', screenEmulation: { disabled: true },
    });
    const puntos = Math.round(lhr.categories.accessibility.score * 100);
    await page.goto(WEB + ruta); await page.waitForLoadState('networkidle');
    const aplicado = await page.evaluate(() => document.documentElement.dataset.tema);
    if (aplicado !== tema) throw new Error(`${ruta}: se esperaba tema ${tema} y se aplicó ${aplicado}`);
    const violaciones = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
    if (puntos < 90 || violaciones.length) falla = true;
    resultados.push({ tema, pagina: nombre, ruta, lighthouse: puntos, axe: violaciones.map((v) => v.id) });
    console.log(`${tema.padEnd(7)} ${nombre.padEnd(22)} Lighthouse ${String(puntos).padStart(3)}   axe ${violaciones.length}${violaciones.length ? ` (${violaciones.map((v) => v.id).join(', ')})` : ''}`);
  }
}
await browser.close();
if (process.env.SALIDA) fs.writeFileSync(process.env.SALIDA, JSON.stringify(resultados, null, 2));
console.log(falla ? '\nHay páginas por debajo de 90 o con violaciones.' : `\n${resultados.length} auditorías: todas ≥ 90 en Lighthouse y sin violaciones de axe (WCAG 2.1 A/AA).`);
process.exit(falla ? 1 : 0);
