// ServicioVerificacionCedula. La consulta automática al Registro Nacional de
// Profesionistas no tiene API pública estable; en esta versión el adaptador
// devuelve null ("no se pudo confirmar") y la solicitud pasa a revisión manual
// del administrador (respaldo descrito en el protocolo, RNF-05).

const consultaSEP = {
  async consultarCedula(/* cedula */) {
    return null;
  },
};

const METODOS = ['CONSULTA_SEP', 'CODIGO_QR', 'MANUAL'];

module.exports = { consultaSEP, METODOS };
