// ServicioVerificacionCedula (CU-04 Verificar especialista).
//
// - ConsultaSEP: el Registro Nacional de Profesionistas no publica una API
//   oficial estable. Si existe SEP_CONSULTA_URL, se consulta ese servicio
//   (GET <url>?cedula=NNNNNNN, respuesta JSON con "cedula" y "nombre", o un
//   arreglo de ellos) con tiempo límite de 8 s y 1 reintento, y se compara el
//   número de cédula y el nombre (sin acentos ni mayúsculas). Sin URL, con
//   error o con tiempo agotado el resultado es "sin respuesta" (null).
// - LectorQRCedula: el QR de la cédula electrónica apunta a una liga oficial
//   de la SEP (*.sep.gob.mx) que contiene el número de cédula. Criterios:
//   liga oficial, número de cédula igual al registrado y, si la página oficial
//   se puede leer, el nombre. Con liga oficial y número correcto: "coincide".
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

// Lee la página oficial a la que apunta el QR (solo *.sep.gob.mx) y busca el nombre.
// Si la página no responde o no muestra el nombre en el HTML, el criterio queda "sin dato".
async function leerPaginaSEP(url, ms = 5000) {
  if (process.env.SEP_LEER_QR === '0') return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'manual' });
    if (!r.ok) return null;
    return normalizar((await r.text()).replace(/<[^>]+>/g, ' '));
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const lectorQRCedula = {
  leerPagina: leerPaginaSEP,
  leerQR(documentoUrl) {
    try {
      const url = new URL(documentoUrl);
      return url.protocol === 'https:' ? url : null;
    } catch {
      return null;
    }
  },
  // Criterios: 1) liga oficial de la SEP con HTTPS, 2) el número de cédula del QR es el registrado,
  // 3) el nombre de la página oficial coincide (si se pudo leer). Devuelve { coincide, criterios }.
  async revisar(cedula, documentoUrl, nombre) {
    const url = this.leerQR(documentoUrl || '');
    const oficial = !!url && (url.hostname === 'sep.gob.mx' || url.hostname.endsWith('.sep.gob.mx'));
    const criterios = [{ criterio: 'Liga oficial de la SEP (https, sep.gob.mx)', ok: oficial }];
    if (!oficial) return { coincide: null, criterios };
    const numero = url.href.includes(String(cedula));
    criterios.push({ criterio: 'Número de cédula del QR igual al registrado', ok: numero });
    let nombreOk = null;
    if (numero && nombre) {
      const pagina = await this.leerPagina(url.href);
      if (pagina && pagina.includes(normalizar(nombre))) nombreOk = true;
    }
    criterios.push({ criterio: 'Nombre en la página oficial', ok: nombreOk });
    return { coincide: numero, criterios };
  },
  async consultarCedula(cedula, documentoUrl, nombre) {
    return (await this.revisar(cedula, documentoUrl, nombre)).coincide;
  },
};

const TEXTO_OK = { true: 'sí', false: 'no', null: 'sin dato' };
const resumenCriterios = (criterios) => criterios.map((c) => `${c.criterio}: ${TEXTO_OK[String(c.ok)]}`).join(' · ');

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
  let criterios = [];
  if (solicitud.metodo === 'CONSULTA_SEP') coincide = await consultaSEP.consultarCedula(cedula, nombre);
  if (solicitud.metodo === 'CODIGO_QR') ({ coincide, criterios } = await lectorQRCedula.revisar(cedula, solicitud.documento_url, nombre));
  const detalle = solicitud.metodo === 'CODIGO_QR' && coincide === true
    ? 'El QR apunta a la SEP y trae el número de cédula registrado'
    : DETALLE[String(coincide)];
  return {
    metodo: solicitud.metodo, coincide, criterios, detalle, observacion: PREFIJO[String(coincide)],
  };
}

module.exports = {
  consultaSEP, lectorQRCedula, verificar, resumenCriterios, METODOS, normalizar,
};
