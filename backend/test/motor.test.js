const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recomendar } = require('../src/services/motorRecomendacion');
const E = require('../src/services/escalas');

test('a igual compatibilidad gana quien tiene tarifa social', () => {
  const pref = { modalidad: 'EN_LINEA', enfoques: [1], presupuesto_max: null };
  const lista = recomendar(pref, [
    { usuario_id: 1, modalidad: 'EN_LINEA', tarifa: 300, tarifa_social: false, enfoques: [1] },
    { usuario_id: 2, modalidad: 'EN_LINEA', tarifa: 800, tarifa_social: true, enfoques: [1] },
  ]);
  assert.deepEqual(lista.map((e) => e.usuario_id), [2, 1]);
});

test('compatibilidad: 70 % enfoque + 30 % modalidad', () => {
  const pref = { modalidad: 'PRESENCIAL', enfoques: [1, 2], presupuesto_max: null };
  const [e] = recomendar(pref, [{ usuario_id: 1, modalidad: 'EN_LINEA', tarifa: 1, tarifa_social: false, enfoques: [1] }]);
  assert.equal(e.compatibilidad_pct, 35);
});

test('nivel orientativo usa solo puntos de corte publicados', () => {
  assert.equal(E.nivelOrientativo({ cesd7: 8, gad7: 4, riesgo: false }), 'SIN_SINTOMAS_RELEVANTES');
  assert.equal(E.nivelOrientativo({ cesd7: 8, gad7: 5, riesgo: false }), 'SINTOMAS_LEVES');
  assert.equal(E.nivelOrientativo({ cesd7: 9, gad7: 0, riesgo: false }), 'SE_RECOMIENDA_APOYO');
  assert.equal(E.nivelOrientativo({ cesd7: 0, gad7: 10, riesgo: false }), 'SE_RECOMIENDA_APOYO');
  assert.equal(E.nivelOrientativo({ cesd7: 0, gad7: null, riesgo: true }), 'SE_RECOMIENDA_APOYO');
});

test('CESD-7 invierte el ítem 6', () => {
  assert.equal(E.puntajeCESD7([0, 0, 0, 0, 0, 3, 0]), 0);
  assert.equal(E.puntajeCESD7([3, 3, 3, 3, 3, 0, 3]), 21);
});
