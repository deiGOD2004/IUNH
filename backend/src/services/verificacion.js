// ServicioVerificacionCedula (CU-04 Verificar especialista).
//
// - ConsultaSEP: el Registro Nacional de Profesionistas no tiene API pública
//   estable; el adaptador devuelve null ("no se pudo confirmar").
// - LectorQRCedula: el QR de la cédula electrónica apunta a una liga oficial
//   de la SEP (*.sep.gob.mx) que contiene el número de cédula. Si la liga del
//   documento cumple eso, el resultado es "coincide"; si no, no concluye.
// - MANUAL: no hay comprobación automática.
// En todos los casos la decisión final es del administrador (RNF-05).

const consultaSEP = {
  async consultarCedula(/* cedula */) {
    return null;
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

// SolicitudVerificacion.verificar(servicio)
async function verificar(solicitud, cedula) {
  let coincide = null;
  if (solicitud.metodo === 'CONSULTA_SEP') coincide = await consultaSEP.consultarCedula(cedula);
  if (solicitud.metodo === 'CODIGO_QR') coincide = await lectorQRCedula.consultarCedula(cedula, solicitud.documento_url);
  const detalle = {
    true: 'La cédula coincide con el registro oficial',
    false: 'La cédula NO coincide con el documento enviado',
    null: 'No se pudo confirmar automáticamente; coteja la cédula en el Registro Nacional de Profesionistas',
  }[String(coincide)];
  return { metodo: solicitud.metodo, coincide, detalle };
}

module.exports = { consultaSEP, lectorQRCedula, verificar, METODOS };
