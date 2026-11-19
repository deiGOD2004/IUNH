const BASE = import.meta.env.VITE_API_BASE || '/api';
// Las fotos se sirven en /uploads del mismo servidor de la API.
const ORIGEN = BASE.endsWith('/api') ? BASE.slice(0, -4) : '';

export async function api(ruta, { method = 'GET', body, token, form } = {}) {
  const res = await fetch(BASE + ruta, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ocurrió un error');
  return data;
}

// Descarga un archivo protegido (por ejemplo, el .ics de una cita).
export async function descargar(ruta, token, nombre) {
  const res = await fetch(BASE + ruta, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('No se pudo descargar el archivo');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  URL.revokeObjectURL(url);
}

export const urlFoto = (f) => (f ? ORIGEN + f : null);

export const fecha = (d, tz = 'America/Mexico_City') =>
  new Date(d).toLocaleString('es-MX', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const soloFecha = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

export const dinero = (n) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

export const MODALIDAD = { EN_LINEA: 'En línea', PRESENCIAL: 'Presencial', AMBAS: 'En línea y presencial' };
export const NIVEL = {
  SIN_SINTOMAS_RELEVANTES: 'Sin síntomas relevantes',
  SINTOMAS_LEVES: 'Síntomas leves',
  SE_RECOMIENDA_APOYO: 'Se recomienda buscar apoyo',
};
export const ESTADO_CITA = {
  POR_CONFIRMAR: 'Por confirmar', CONFIRMADA: 'Confirmada', CANCELADA: 'Cancelada', COMPLETADA: 'Completada',
};
export const ESTADO_ARTICULO = { BORRADOR: 'Borrador', EN_REVISION: 'En revisión', PUBLICADO: 'Publicado' };
export const ESTADO_REPORTE = { ABIERTO: 'Abierto', EN_REVISION: 'En revisión', CERRADO: 'Cerrado' };
