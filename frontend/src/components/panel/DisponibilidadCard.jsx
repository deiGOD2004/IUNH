import { fecha } from '../../api';

export default function DisponibilidadCard({ zonaHoraria, horarios, h, setH, onAgregar }) {
  return (
    <section className="panel-card panel-card--disponibilidad">
      <div className="panel-card-titulo">
        <span className="panel-icono" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="5" width="16" height="15" rx="3" />
            <path d="M8 3v4M16 3v4M4 10h16" />
          </svg>
        </span>
        <h3>Disponibilidad</h3>
      </div>
      <p className="nota">Tus pacientes solo ven horarios libres y futuros, en tu zona horaria.</p>

      <form className="panel-form" onSubmit={onAgregar}>
        <label>Inicio
          <input type="datetime-local" required value={h.inicio} onChange={(e) => setH({ ...h, inicio: e.target.value })} />
        </label>
        <div className="fila">
          <label>Duración
            <select value={h.duracion} onChange={(e) => setH({ ...h, duracion: Number(e.target.value) })}>
              <option value={50}>50 min</option>
              <option value={60}>60 min</option>
            </select>
          </label>
          <button className="boton">Agregar horario</button>
        </div>
      </form>

      {horarios.length > 0 && (
        <>
          <p className="panel-subtitulo">Próximos horarios</p>
          <ul className="panel-horarios">
            {horarios.slice(0, 8).map((x) => {
                console.log('Horario recibido:', x.inicio, 'Zona:', zonaHoraria);
              const libre = x.estado === 'LIBRE';
              return (
                <li key={x.id} className={`panel-horario ${libre ? 'panel-horario--libre' : 'panel-horario--reservado'}`}>
                  <span>{fecha(x.inicio, zonaHoraria)}</span>
                  <span className={libre ? 'estado CONFIRMADA' : 'estado'}>{libre ? 'Libre' : 'Reservado'}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
