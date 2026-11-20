// Criterios de la comprobación automática por código QR (CU-04).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lectorQRCedula, resumenCriterios } = require('../src/services/verificacion');

const LIGA = 'https://cedulaprofesional.sep.gob.mx/cedula/presidencia/indexAvanzada.action?c=12345678';

test('QR: liga oficial, número de cédula y nombre en la página oficial', async () => {
  const original = lectorQRCedula.leerPagina;
  try {
    lectorQRCedula.leerPagina = async () => 'cedula 12345678 maria jose lopez diaz licenciatura en psicologia';
    let r = await lectorQRCedula.revisar('12345678', LIGA, 'María José López Díaz');
    assert.equal(r.coincide, true);
    assert.deepEqual(r.criterios.map((c) => c.ok), [true, true, true]);
    assert.match(resumenCriterios(r.criterios), /Nombre en la página oficial: sí/);

    // La página no se pudo leer: el nombre queda "sin dato" y no bloquea.
    lectorQRCedula.leerPagina = async () => null;
    r = await lectorQRCedula.revisar('12345678', LIGA, 'María José López Díaz');
    assert.equal(r.coincide, true);
    assert.equal(r.criterios[2].ok, null);

    // Otro número de cédula en el QR: no coincide.
    r = await lectorQRCedula.revisar('87654321', LIGA, 'María José López Díaz');
    assert.equal(r.coincide, false);
    assert.equal(r.criterios[1].ok, false);

    // Liga que no es de la SEP: no concluye y solo se revisa el dominio.
    r = await lectorQRCedula.revisar('12345678', 'https://sep.gob.mx.falso.com/12345678', 'X');
    assert.equal(r.coincide, null);
    assert.deepEqual(r.criterios.map((c) => c.ok), [false]);
  } finally {
    lectorQRCedula.leerPagina = original;
  }
});
