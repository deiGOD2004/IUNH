// ServicioVerificacionCedula (CU-04 Verificar especialista).
//
// - ConsultaSEP: el Registro Nacional de Profesionistas no publica una API
//   oficial estable. Si existe SEP_CONSULTA_URL, se consulta ese servicio
//   (GET <url>?cedula=NNNNNNN, respuesta JSON con "cedula" y "nombre", o un
//   arreglo de ellos) con tiempo límite de 8 s y 1 reintento, y se compara el
//   número de cédula y el nombre (sin acentos ni mayúsculas). Sin URL, con
//   error o con tiempo agotado el resultado es "sin respuesta" (null).
// - LectorQRCedula: el QR de la cédula electrónica apunta a una liga oficial
//   de la SEP (*.sep.gob.mx) que contiene el número de cédula. Si la liga del
//   documento cumple eso, el resultado es "coincide"; si no, no concluye.
// - MANUAL: no hay comprobación automática.
// La verificación automática se ejecuta al crear la solicitud y su resultado
// se guarda en observaciones ([AUTO] …). La solicitud queda PENDIENTE: la
// decisión final siempre es del administrador (RNF-05).

const TIEMPO_LIMITE_MS = 8000;

const normalizar = (t) => String(t || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

async function pedirConLimite(url, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

const consultaSEP = {
  tiempoLimiteMs: TIEMPO_LIMITE_MS,
  async consultarCedula(cedula, nombre) {
    const base = process.env.SEP_CONSULTA_URL;
    if (!base) return null;
    const url = `${base}${base.includes('?') ? '&' : '?'}cedula=${encodeURIComponent(cedula)}`;
    let datos = null;
    for (let intento = 0; intento < 2 && datos === null; intento += 1) { // 1 reintento
      try {
        datos = await pedirConLimite(url, this.tiempoLimiteMs);
      } catch {
        datos = null;
      }
    }
    if (datos === null) return null;
    const lista = Array.isArray(datos) ? datos : [datos];
    if (!lista.length) return false;
    return lista.some((d) => String(d.cedula ?? d.numCedula ?? '') === String(cedula)
      && (!nombre || normalizar([d.nombre, d.paterno, d.materno].filter(Boolean).join(' ')) === normalizar(nombre)));
  },
};

const lectorQRCedula = {
  leerQR(documentoUrl) {
    try {
      const url = new URL(documentoUrl);
      return url.protocol === 'https:' ? url : null;
    } catch {
      return null;
    }
  },
  async consultarCedula(cedula, documentoUrl) {
    const url = this.leerQR(documentoUrl || '');
    if (!url) return null;
    const oficial = url.hostname === 'sep.gob.mx' || url.hostname.endsWith('.sep.gob.mx');
    if (!oficial) return null;
    return url.href.includes(String(cedula));
  },
};

const METODOS = ['CONSULTA_SEP', 'CODIGO_QR', 'MANUAL'];

const DETALLE = {
  true: 'La cédula coincide con el registro oficial',
  false: 'La cédula NO coincide con el documento enviado',
  null: 'No se pudo confirmar automáticamente; coteja la cédula en el Registro Nacional de Profesionistas',
};
const PREFIJO = { true: '[AUTO] Coincide', false: '[AUTO] No coincide', null: '[AUTO] Sin respuesta' };

// SolicitudVerificacion.verificar(servicio)
async function verificar(solicitud, cedula, nombre) {
  let coincide = null;
  if (solicitud.metodo === 'CONSULTA_SEP') coincide = await consultaSEP.consultarCedula(cedula, nombre);
  if (solicitud.metodo === 'CODIGO_QR') coincide = await lectorQRCedula.consultarCedula(cedula, solicitud.documento_url);
  return {
    metodo: solicitud.metodo, coincide, detalle: DETALLE[String(coincide)], observacion: PREFIJO[String(coincide)],
  };
}

module.exports = {
  consultaSEP, lectorQRCedula, verificar, METODOS, normalizar,
};
