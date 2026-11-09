// Instrumento de evaluación (protocolo, sección 2.2).
// Los textos deben cotejarse contra las versiones publicadas antes del piloto:
// el equipo no crea ni modifica instrumentos clínicos.

const OPCIONES_CESD7 = [
  { valor: 0, texto: 'Rara vez o nunca (menos de un día)' },
  { valor: 1, texto: 'Pocas veces o alguna vez (1-2 días)' },
  { valor: 2, texto: 'Un número de veces considerable (3-4 días)' },
  { valor: 3, texto: 'Todo el tiempo o la mayoría del tiempo (5-7 días)' },
];

const OPCIONES_2SEMANAS = [
  { valor: 0, texto: 'Ningún día' },
  { valor: 1, texto: 'Varios días' },
  { valor: 2, texto: 'Más de la mitad de los días' },
  { valor: 3, texto: 'Casi todos los días' },
];

const CESD7 = {
  codigo: 'CESD7',
  instrucciones: 'Durante la última semana, ¿con qué frecuencia…',
  opciones: OPCIONES_CESD7,
  items: [
    { numero: 1, texto: '…sentía como si no pudiera quitarse de encima la tristeza?' },
    { numero: 2, texto: '…le costaba concentrarse en lo que estaba haciendo?' },
    { numero: 3, texto: '…se sintió deprimido(a)?' },
    { numero: 4, texto: '…le parecía que todo lo que hacía era un esfuerzo?' },
    { numero: 5, texto: '…no durmió bien?' },
    { numero: 6, texto: '…disfrutó de la vida?', inverso: true },
    { numero: 7, texto: '…se sintió triste?' },
  ],
  puntoCorte: 9, // Salinas-Rodríguez et al., 2013
};

const PHQ9_I9 = {
  codigo: 'PHQ9_I9',
  instrucciones: 'Durante las últimas 2 semanas, ¿con qué frecuencia ha tenido…',
  opciones: OPCIONES_2SEMANAS,
  items: [{ numero: 9, texto: '…pensamientos de que estaría mejor muerto(a) o de lastimarse de alguna manera?' }],
};

const GAD7 = {
  codigo: 'GAD7',
  instrucciones: 'Durante las últimas 2 semanas, ¿con qué frecuencia ha sentido molestias por los siguientes problemas?',
  opciones: OPCIONES_2SEMANAS.map((o) => (o.valor === 0 ? { ...o, texto: 'Nunca' } : o)),
  items: [
    { numero: 1, texto: 'Sentirse nervioso(a), ansioso(a) o con los nervios de punta' },
    { numero: 2, texto: 'No poder dejar de preocuparse o no poder controlar la preocupación' },
    { numero: 3, texto: 'Preocuparse demasiado por diferentes cosas' },
    { numero: 4, texto: 'Dificultad para relajarse' },
    { numero: 5, texto: 'Estar tan inquieto(a) que es difícil permanecer sentado(a) tranquilamente' },
    { numero: 6, texto: 'Molestarse o ponerse irritable fácilmente' },
    { numero: 7, texto: 'Sentir miedo como si algo terrible fuera a pasar' },
  ],
  puntoCorte: 10, // Spitzer et al., 2006; Gaitán-Rossi et al., 2021
  puntoLeve: 5, // banda "leve" publicada por Spitzer et al., 2006
};

const ALERTA_URGENCIA = {
  mensaje: 'Si estás pensando en hacerte daño, no estás solo(a). Busca ayuda ahora.',
  lineas: [
    { nombre: 'Línea de la Vida', telefono: '800 911 2000' },
    { nombre: 'Emergencias', telefono: '911' },
  ],
};

function validarRespuestas(valores, n, nombre) {
  if (!Array.isArray(valores) || valores.length !== n) {
    return `${nombre} requiere ${n} respuestas`;
  }
  if (!valores.every((v) => Number.isInteger(v) && v >= 0 && v <= 3)) {
    return `${nombre}: cada respuesta debe ser un entero de 0 a 3`;
  }
  return null;
}

const puntajeCESD7 = (valores) =>
  valores.reduce((s, v, i) => s + (CESD7.items[i].inverso ? 3 - v : v), 0);

const puntajeGAD7 = (valores) => valores.reduce((s, v) => s + v, 0);

// Cualquier respuesta distinta de "Ningún día" es riesgo.
const riesgoPositivo = (valor) => valor > 0;

// Nivel orientativo: solo puntos de corte publicados, sin etiquetas clínicas.
function nivelOrientativo({ cesd7, gad7, riesgo }) {
  if (riesgo || cesd7 >= CESD7.puntoCorte || (gad7 !== null && gad7 >= GAD7.puntoCorte)) {
    return 'SE_RECOMIENDA_APOYO';
  }
  if (gad7 !== null && gad7 >= GAD7.puntoLeve) return 'SINTOMAS_LEVES';
  return 'SIN_SINTOMAS_RELEVANTES';
}

module.exports = {
  CESD7, GAD7, PHQ9_I9, ALERTA_URGENCIA,
  validarRespuestas, puntajeCESD7, puntajeGAD7, riesgoPositivo, nivelOrientativo,
};
