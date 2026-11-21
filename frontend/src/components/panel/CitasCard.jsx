import { fecha } from '../../api';
import { CITA } from './textos.js';

export default function CitasCard({ citas, onConfirmar }) {
  return (
    <section className="panel-card panel-card--citas">
      <div className="panel-card-titulo">
        <span className="panel-icono" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="8" r="3.5" />
            <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
            <path d="M16 5.5a3 3 0 010 5.5M21 20c0-2.6-1.6-4.6-4-5.2" />
          </svg>
        </span>
        <h3>Citas</h3>
      </div>

      {citas.length === 0 ? (
        <p className="panel-vacio">Aún no tienes citas. Cuando un paciente reserve un horario, aparecerá aquí.</p>
      ) : (
        <ul className="panel-citas">
          {citas.map((c) => (
            <li key={c.id} className="panel-cita">
              <div className="panel-cita-datos">
                <strong>{c.paciente}</strong>
                <span className="nota">{fecha(c.inicio, c.zona_horaria)}</span>
              </div>
              <div className="panel-cita-acciones">
                <span className={`estado ${c.estado}`}>{CITA[c.estado] || c.estado}</span>
                {c.estado === 'PENDIENTE' && (
                  <button className="boton chico" onClick={() => onConfirmar(c)}>Confirmar</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
