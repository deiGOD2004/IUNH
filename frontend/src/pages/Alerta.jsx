export default function Alerta({ alerta, onSeguir }) {
  return (
    <section className="tarjeta alerta" role="alert">
      <h2>{alerta.mensaje}</h2>
      {alerta.lineas.map((l) => (
        <a key={l.telefono} className="telefono" href={`tel:${l.telefono.replace(/\s/g, '')}`}>{l.nombre}: {l.telefono}</a>
      ))}
      <button className="boton secundario" onClick={onSeguir}>Ver especialistas disponibles</button>
    </section>
  );
}
