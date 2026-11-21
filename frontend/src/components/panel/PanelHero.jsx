export default function PanelHero({ nombre }) {
  const hoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <header className="panel-hero">
      <div>
        <h2>Hola, {nombre.split(' ')[0]}</h2>
        <p>Tu agenda y tu verificación, en un solo lugar.</p>
      </div>
      <span className="panel-fecha">{hoy}</span>
    </header>
  );
}
