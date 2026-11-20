const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recomendar, coincideModalidad, MAX_RESULTADOS } = require('../src/services/motorRecomendacion');
const { leerPreferencias, MODALIDADES } = require('../src/services/busqueda');
const E = require('../src/services/escalas');

const esp = (usuario_id, extra = {}) => ({
  usuario_id, modalidad: 'EN_LINEA', tarifa: 500, tarifa_social: false, proximo_horario: null, horarios_libres: 0, ...extra,
});

test('sin porcentaje de compatibilidad: el resultado solo trae la posición', () => {
  const [e] = recomendar({ modalidad: 'EN_LINEA' }, [esp(1)]);
  assert.equal(e.posicion, 1);
  assert.equal('compatibilidad_pct' in e, false);
});

test('orden: modalidad elegida (AMBAS coincide), luego quien tiene horario libre más pronto', () => {
  const lista = recomendar({ modalidad: 'PRESENCIAL' }, [
    esp(1, { modalidad: 'EN_LINEA', proximo_horario: '2026-11-19T15:00:00Z', horarios_libres: 30 }),
    esp(2, { modalidad: 'PRESENCIAL', proximo_horario: null }),
    esp(3, { modalidad: 'AMBAS', proximo_horario: '2026-11-21T15:00:00Z', horarios_libres: 3 }),
    esp(4, { modalidad: 'PRESENCIAL', proximo_horario: '2026-11-20T15:00:00Z', horarios_libres: 1 }),
  ]);
  assert.deepEqual(lista.map((e) => e.usuario_id), [4, 3, 2, 1], 'la otra modalidad va al final, no se excluye');
  assert.deepEqual(lista.map((e) => e.posicion), [1, 2, 3, 4]);
});

test('desempates: más horarios libres, tarifa social, tarifa más baja, id', () => {
  const t = '2026-11-19T15:00:00Z';
  const lista = recomendar({ modalidad: null }, [
    esp(5, { proximo_horario: t, horarios_libres: 4, tarifa: 300 }),
    esp(4, { proximo_horario: t, horarios_libres: 4, tarifa: 300 }),
    esp(3, { proximo_horario: t, horarios_libres: 4, tarifa: 900 }),
    esp(2, { proximo_horario: t, horarios_libres: 4, tarifa: 900, tarifa_social: true }),
    esp(1, { proximo_horario: t, horarios_libres: 9 }),
  ]);
  assert.deepEqual(lista.map((e) => e.usuario_id), [1, 2, 4, 5, 3]);
});

test('presupuesto: filtra por tarifa, pero la tarifa social siempre pasa', () => {
  const lista = recomendar({ modalidad: null, presupuesto_max: 400 }, [
    esp(1, { tarifa: 300 }), esp(2, { tarifa: 800 }), esp(3, { tarifa: 900, tarifa_social: true }),
  ]);
  assert.deepEqual(lista.map((e) => e.usuario_id).sort(), [1, 3]);
});

test('máximo 10 resultados y no modifica la lista recibida', () => {
  const candidatos = Array.from({ length: 12 }, (_, i) => esp(12 - i));
  assert.equal(recomendar({ modalidad: null }, candidatos).length, MAX_RESULTADOS);
  assert.equal(candidatos[0].usuario_id, 12, 'no ordena en el lugar');
});

test('preferencias: modalidad y presupuesto; ya no hay enfoques', () => {
  assert.deepEqual(MODALIDADES, ['EN_LINEA', 'PRESENCIAL', 'AMBAS']);
  assert.equal(coincideModalidad('EN_LINEA', 'AMBAS'), true);
  assert.equal(coincideModalidad('AMBAS', 'PRESENCIAL'), true);
  assert.equal(coincideModalidad('EN_LINEA', 'PRESENCIAL'), false);
  assert.equal(coincideModalidad(null, 'PRESENCIAL'), true);
  assert.throws(() => leerPreferencias({ modalidad: 'TELEPATIA' }), /Modalidad inválida/);
  assert.throws(() => leerPreferencias({ presupuesto_max: -1 }), /Presupuesto inválido/);
  assert.deepEqual(leerPreferencias({ modalidad: 'EN_LINEA', enfoques: [1], presupuesto_max: '500' }), { modalidad: 'EN_LINEA', presupuesto_max: 500 });
  assert.deepEqual(leerPreferencias(undefined), { modalidad: null, presupuesto_max: null });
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
