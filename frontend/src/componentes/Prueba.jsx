// Etiqueta visible para la cuenta de especialista de prueba (cédula PRUEBA-SIN-CEDULA).
export default function Prueba({ si }) {
  return si ? <span className="etiqueta prueba">Cuenta de prueba</span> : null;
}
