// MotorRecomendacion (RF-06 y RF-07).
// Ya no se calcula un porcentaje de compatibilidad. El orden es explicable con
// datos que el paciente ve en cada tarjeta:
//   1. Atiende en la modalidad que eligió el paciente (AMBAS coincide con cualquiera).
//   2. Tiene horarios libres antes que quien no tiene.
//   3. Su próximo horario libre es más pronto.
//   4. Tiene más horarios libres en los próximos 14 días.
//   5. Ofrece tarifa social, luego tarifa más baja y, al final, el id (orden estable).
// El presupuesto sigue siendo un filtro opcional (la tarifa social siempre pasa).

const MAX_RESULTADOS = 10;

function coincideModalidad(pref, modalidadEspecialista) {
  if (!pref || pref === 'AMBAS' || modalidadEspecialista === 'AMBAS') return true;
  return pref === modalidadEspecialista;
}

function pasaPresupuesto(presupuestoMax, especialista) {
  if (presupuestoMax === null || presupuestoMax === undefined) return true;
  return especialista.tarifa_social || Number(especialista.tarifa) <= Number(presupuestoMax);
}

const tiempo = (d) => (d ? new Date(d).getTime() : Infinity);

function comparar(pref) {
  return (a, b) => Number(coincideModalidad(pref, b.modalidad)) - Number(coincideModalidad(pref, a.modalidad))
    || tiempo(a.proximo_horario) - tiempo(b.proximo_horario)
    || Number(b.horarios_libres || 0) - Number(a.horarios_libres || 0)
    || Number(b.tarifa_social) - Number(a.tarifa_social)
    || Number(a.tarifa) - Number(b.tarifa)
    || a.usuario_id - b.usuario_id;
}

// En la evaluación, quien no coincide en modalidad aparece después (no se excluye);
// en el directorio, el filtro de modalidad ya se aplicó antes de llamar aquí.
function recomendar(preferencias, candidatos) {
  const pref = preferencias || {};
  return candidatos
    .filter((e) => pasaPresupuesto(pref.presupuesto_max, e))
    .sort(comparar(pref.modalidad || null))
    .slice(0, MAX_RESULTADOS)
    .map((e, i) => ({ ...e, posicion: i + 1 }));
}

module.exports = { recomendar, coincideModalidad, pasaPresupuesto, MAX_RESULTADOS };
