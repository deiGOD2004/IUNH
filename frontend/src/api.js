const BASE = import.meta.env.VITE_API_BASE || '/api';

export async function api(ruta, { method = 'GET', body, token } = {}) {
  const res = await fetch(BASE + ruta, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Ocurrió un error');
    error.status = res.status;
    throw error;
  }
  return data;
}

// En api.js
export const fecha = (d, tz) => {
  // Si la fecha viene sin zona horaria (ej. "2026-12-02T08:00:00"), 
  // la mostramos tal cual, sin convertir.
  // Para ello, formateamos manualmente o usamos un truco:
  const date = new Date(d);
  
  // Si no hay tz, o queremos forzar la hora tal cual está en el string:
  // Extraemos los componentes del string original en lugar de usar Date()
  if (typeof d === 'string' && !d.includes('Z') && !d.includes('+')) {
    // Es un string sin zona horaria, lo mostramos literal
    const [fechaParte, horaParte] = d.split('T');
    const [año, mes, dia] = fechaParte.split('-');
    const [hora, minuto] = horaParte.split(':');
    return `${dia}/${mes}/${año} ${hora}:${minuto}`;
  }
  
  // Si tiene zona horaria (Z o +), usamos toLocaleString normal
  return date.toLocaleString('es-MX', { 
    timeZone: tz || 'America/Mexico_City', 
    weekday: 'short', 
    day: 'numeric', 
    month: 'short', 
    hour: '2-digit', 
    minute: '2-digit' 
  });
};
export const dinero = (n) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

export const MODALIDAD = { EN_LINEA: 'En línea', PRESENCIAL: 'Presencial', AMBAS: 'En línea y presencial' };
export const NIVEL = {
  SIN_SINTOMAS_RELEVANTES: 'Sin síntomas relevantes',
  SINTOMAS_LEVES: 'Síntomas leves',
  SE_RECOMIENDA_APOYO: 'Se recomienda buscar apoyo',
};
