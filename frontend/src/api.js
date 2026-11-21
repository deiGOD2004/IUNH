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

export const fecha = (d, tz = 'America/Mexico_City') =>
  new Date(d).toLocaleString('es-MX', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const dinero = (n) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

export const MODALIDAD = { EN_LINEA: 'En línea', PRESENCIAL: 'Presencial', AMBAS: 'En línea y presencial' };
export const NIVEL = {
  SIN_SINTOMAS_RELEVANTES: 'Sin síntomas relevantes',
  SINTOMAS_LEVES: 'Síntomas leves',
  SE_RECOMIENDA_APOYO: 'Se recomienda buscar apoyo',
};
