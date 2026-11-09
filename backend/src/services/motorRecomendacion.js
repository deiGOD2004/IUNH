// MotorRecomendacion (RF-06 y RF-07).
// compatibilidad = 70 % afinidad de enfoque + 30 % modalidad.
// El presupuesto es un filtro opcional; a igual compatibilidad va primero
// quien ofrece tarifa social.

const PESO_ENFOQUE = 0.7;
const PESO_MODALIDAD = 0.3;
const MAX_RESULTADOS = 10;

function afinidadEnfoque(enfoquesPaciente, enfoquesEspecialista) {
  if (!enfoquesPaciente.length) return 1;
  const comunes = enfoquesPaciente.filter((e) => enfoquesEspecialista.includes(e)).length;
  return comunes / enfoquesPaciente.length;
}

function afinidadModalidad(pref, modalidadEspecialista) {
  if (!pref || modalidadEspecialista === 'AMBAS' || pref === 'AMBAS') return 1;
  return pref === modalidadEspecialista ? 1 : 0;
}

function calcularCompatibilidad(preferencias, especialista) {
  const v = PESO_ENFOQUE * afinidadEnfoque(preferencias.enfoques, especialista.enfoques)
    + PESO_MODALIDAD * afinidadModalidad(preferencias.modalidad, especialista.modalidad);
  return Math.round(v * 10000) / 100; // porcentaje con 2 decimales
}

function pasaPresupuesto(presupuestoMax, especialista) {
  if (presupuestoMax === null || presupuestoMax === undefined) return true;
  return especialista.tarifa_social || Number(especialista.tarifa) <= Number(presupuestoMax);
}

function recomendar(preferencias, candidatos) {
  return candidatos
    .filter((e) => pasaPresupuesto(preferencias.presupuesto_max, e))
    .map((e) => ({ ...e, compatibilidad_pct: calcularCompatibilidad(preferencias, e) }))
    .filter((e) => e.compatibilidad_pct > 0)
    .sort((a, b) => b.compatibilidad_pct - a.compatibilidad_pct
      || Number(b.tarifa_social) - Number(a.tarifa_social)
      || Number(a.tarifa) - Number(b.tarifa)
      || a.usuario_id - b.usuario_id)
    .slice(0, MAX_RESULTADOS)
    .map((e, i) => ({ ...e, posicion: i + 1 }));
}

module.exports = { recomendar, calcularCompatibilidad, afinidadEnfoque, afinidadModalidad };
