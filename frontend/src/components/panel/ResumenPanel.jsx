export default function ResumenPanel({ porConfirmar, proximas, libres }) {
  return (
    <div className="panel-resumen">
      <div className="panel-stat panel-stat--ambar">
        <span className="panel-stat-valor">{porConfirmar}</span>
        <span className="panel-stat-etiqueta">Por confirmar</span>
      </div>
      <div className="panel-stat panel-stat--salvia">
        <span className="panel-stat-valor">{proximas}</span>
        <span className="panel-stat-etiqueta">Citas próximas</span>
      </div>
      <div className="panel-stat panel-stat--teal">
        <span className="panel-stat-valor">{libres}</span>
        <span className="panel-stat-etiqueta">Horarios libres</span>
      </div>
    </div>
  );
}
