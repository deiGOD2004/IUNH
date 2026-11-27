// Panel de evaluaciones del inicio del paciente: KPI, serie por escala,
// distribución por nivel y una recomendación breve según la tendencia.
//
// Niveles: solo se usan bandas publicadas.
// - CESD-7 solo tiene un punto de corte (≥ 9, Salinas-Rodríguez et al., 2013):
//   se reporta "bajo el corte" o "en o sobre el corte".
// - GAD-7 tiene bandas publicadas (Spitzer et al., 2006): mínima 0–4, leve 5–9,
//   moderada 10–14, severa 15–21.
// El nivel orientativo del PEE no cambia (ver escalas.js).
const E = require('./escalas');

const ZONA = 'America/Mexico_City';
// Diferencia en puntos a partir de la cual el panel habla de "subió" o "bajó".
// Es un umbral de la interfaz para no reaccionar a variaciones de 1-2 puntos, no un criterio clínico.
const UMBRAL_CAMBIO = 3;
// Se sugiere volver a contestar a partir de estos días.
const DIAS_REEVALUAR = 14;

const BANDAS_GAD7 = [
  { clave: 'MINIMA', etiqueta: 'Mínima', min: 0, max: 4 },
  { clave: 'LEVE', etiqueta: 'Leve', min: 5, max: 9 },
  { clave: 'MODERADA', etiqueta: 'Moderada', min: 10, max: 14 },
  { clave: 'SEVERA', etiqueta: 'Severa', min: 15, max: 21 },
];

const bandaGAD7 = (p) => (p === null || p === undefined ? null : BANDAS_GAD7.find((b) => p >= b.min && p <= b.max).clave);
const bandaCESD7 = (p) => {
  if (p === null || p === undefined) return null;
  return p >= E.CESD7.puntoCorte ? 'SOBRE_CORTE' : 'BAJO_CORTE';
};

// Fecha del calendario en Ciudad de México como número de días (para restar fechas).
function diaLocal(d) {
  const [a, m, dia] = new Date(d).toLocaleDateString('en-CA', { timeZone: ZONA }).split('-').map(Number);
  return Date.UTC(a, m - 1, dia) / 86400000;
}

const delta = (actual, anterior) => (actual === null || anterior === null ? null : actual - anterior);

function tendencia(cambio) {
  const ds = [cambio.cesd7, cambio.gad7].filter((d) => d !== null);
  if (!ds.length) return null;
  if (ds.some((d) => d >= UMBRAL_CAMBIO)) return 'EMPEORA';
  if (ds.some((d) => d <= -UMBRAL_CAMBIO)) return 'MEJORA';
  return 'ESTABLE';
}

const NUEVA = { texto: 'Hacer una nueva evaluación', ruta: '/evaluacion' };
const BUSCAR = { texto: 'Buscar especialistas', ruta: '/buscar' };

function recomendar({ ultima, tendencia: t, dias, total }) {
  if (ultima.riesgo_detectado) {
    return {
      tipo: 'URGENTE',
      titulo: 'Busca apoyo hoy',
      texto: 'En tu última evaluación indicaste pensamientos de hacerte daño. No estás solo(a): llama a la Línea de la Vida (800 911 2000) o al 911 y considera agendar con un especialista.',
      acciones: [BUSCAR, NUEVA],
    };
  }
  if (ultima.nivel_orientativo === 'SE_RECOMIENDA_APOYO') {
    return {
      tipo: 'APOYO',
      titulo: t === 'MEJORA' ? 'Vas mejorando; el apoyo puede ayudarte a seguir' : 'Te recomendamos hablar con un especialista',
      texto: t === 'MEJORA'
        ? 'Tus puntajes bajaron respecto a la evaluación anterior, pero al menos una escala sigue en su punto de corte o por encima. Un especialista puede acompañarte.'
        : 'Al menos una escala está en su punto de corte o por encima. Esto no es un diagnóstico, pero hablar con un especialista puede ayudarte.',
      acciones: [BUSCAR, NUEVA],
    };
  }
  if (t === 'EMPEORA') {
    return {
      tipo: 'ATENCION',
      titulo: 'Tus puntajes subieron',
      texto: 'Siguen por debajo de los puntos de corte, pero aumentaron desde la última vez. Observa cómo te sientes y vuelve a evaluarte en unos días; si el malestar sigue, busca apoyo.',
      acciones: [NUEVA, BUSCAR],
    };
  }
  if (total === 1) {
    return {
      tipo: 'SEGUIMIENTO',
      titulo: 'Empezaste tu seguimiento',
      texto: `Contesta otra evaluación en unas ${DIAS_REEVALUAR / 7} semanas para ver cómo cambian tus puntajes.`,
      acciones: [NUEVA],
    };
  }
  return {
    tipo: 'BIEN',
    titulo: t === 'MEJORA' ? 'Vas mejorando' : 'Tus puntajes se mantienen estables',
    texto: dias >= DIAS_REEVALUAR
      ? `Han pasado ${dias} días desde tu última evaluación. Es un buen momento para contestar otra.`
      : 'Sigue cuidando tus rutinas de descanso y convivencia. Te sugerimos evaluarte cada dos semanas.',
    acciones: [NUEVA],
  };
}

// evaluaciones: filas de evaluacion_emocional del paciente (cualquier orden).
function resumir(evaluaciones, ahora = new Date()) {
  const orden = [...evaluaciones].sort((a, b) => new Date(a.fecha) - new Date(b.fecha) || a.id - b.id);
  const total = orden.length;
  const distribucion = {
    cesd7: { BAJO_CORTE: 0, SOBRE_CORTE: 0 },
    gad7: Object.fromEntries(BANDAS_GAD7.map((b) => [b.clave, 0])),
  };
  const serie = orden.map((e) => {
    const bc = bandaCESD7(e.puntaje_cesd7);
    const bg = bandaGAD7(e.puntaje_gad7);
    if (bc) distribucion.cesd7[bc] += 1;
    if (bg) distribucion.gad7[bg] += 1;
    return {
      id: e.id,
      fecha: e.fecha,
      cesd7: e.puntaje_cesd7,
      gad7: e.puntaje_gad7,
      banda_cesd7: bc,
      banda_gad7: bg,
      nivel_orientativo: e.nivel_orientativo,
      riesgo_detectado: e.riesgo_detectado,
    };
  });
  const base = {
    total,
    cortes: { cesd7: E.CESD7.puntoCorte, gad7: E.GAD7.puntoCorte, maximo: 21 },
    bandas_gad7: BANDAS_GAD7,
    serie,
    distribucion,
  };
  if (!total) return { ...base, ultima: null, cambio: null, tendencia: null, dias_desde_ultima: null, recomendacion: null };

  const ultima = serie[total - 1];
  const anterior = total > 1 ? serie[total - 2] : null;
  const cambio = anterior
    ? { cesd7: delta(ultima.cesd7, anterior.cesd7), gad7: delta(ultima.gad7, anterior.gad7) }
    : null;
  const t = cambio ? tendencia(cambio) : null;
  const dias = Math.max(0, diaLocal(ahora) - diaLocal(ultima.fecha));
  return {
    ...base,
    ultima,
    cambio,
    tendencia: t,
    dias_desde_ultima: dias,
    recomendacion: recomendar({ ultima, tendencia: t, dias, total }),
  };
}

module.exports = { resumir, bandaGAD7, bandaCESD7, tendencia, BANDAS_GAD7, UMBRAL_CAMBIO, DIAS_REEVALUAR };
