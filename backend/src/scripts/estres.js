// Prueba de concurrencia y tiempo de respuesta (RNF-09 y RNF-01) sin dependencias.
// Lanza N solicitudes simultáneas (100 por defecto) a cada endpoint crítico de una
// API en ejecución y verifica: 0 errores y percentil 95 < 2 s.
//   BASE_URL=http://localhost:3000 CONCURRENCIA=100 npm run estres
// Requiere datos de demostración (npm run db:seed) para iniciar sesión como paciente.
require('dotenv').config();

const BASE = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
const N = Number(process.env.CONCURRENCIA || 100);
const LIMITE_MS = 2000;

const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.ceil((p / 100) * arr.length) - 1)];

async function ronda(nombre, ruta, token) {
  const tiempos = [];
  let errores = 0;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: N }, async () => {
    const ini = performance.now();
    try {
      const r = await fetch(BASE + ruta, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      await r.arrayBuffer();
      if (!r.ok) errores += 1;
    } catch { errores += 1; }
    tiempos.push(performance.now() - ini);
  }));
  const total = performance.now() - t0;
  tiempos.sort((a, b) => a - b);
  return {
    endpoint: nombre, solicitudes: N, errores,
    p50_ms: Math.round(pct(tiempos, 50)), p95_ms: Math.round(pct(tiempos, 95)), max_ms: Math.round(tiempos.at(-1)),
    total_ms: Math.round(total), ok: errores === 0 && pct(tiempos, 95) < LIMITE_MS,
  };
}

(async () => {
  const login = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo: process.env.ESTRES_CORREO || 'paciente@demo.iuhn.mx', contrasena: process.env.ESTRES_CONTRASENA || 'Iuhn2026!' }),
  });
  const { token } = await login.json();
  if (!token) throw new Error('No se pudo iniciar sesión con la cuenta de demostración');
  // La búsqueda necesita una evaluación previa del paciente.
  await fetch(`${BASE}/api/evaluaciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ preferencias: {}, cesd7: [1, 1, 1, 1, 1, 2, 1], riesgo: 0, gad7: [1, 1, 1, 1, 1, 1, 1] }),
  });
  const resultados = [];
  resultados.push(await ronda('GET /api/especialistas (directorio)', '/api/especialistas'));
  resultados.push(await ronda('GET /api/especialistas/buscar (motor)', '/api/especialistas/buscar', token));
  resultados.push(await ronda('GET /api/articulos (blog)', '/api/articulos'));
  resultados.push(await ronda('GET /api/evaluaciones/mias (PEE)', '/api/evaluaciones/mias', token));
  console.table(resultados);
  console.log(JSON.stringify(resultados));
  process.exit(resultados.every((r) => r.ok) ? 0 : 1);
})().catch((e) => { console.error(e.message); process.exit(1); });
