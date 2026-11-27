// CU-05 Reservar cita.
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';

// Agrupa los horarios por día (clave: YYYY-MM-DD en la zona del especialista)
function agruparPorDia(horarios) {
  const mapa = new Map();
  for (const h of horarios) {
    const d = new Date(h.inicio);
    const clave = d.toLocaleDateString('es-ES', {
      weekday: 'long', day: '2-digit', month: 'long',
      timeZone: h.zona_horaria || undefined,
    });
    if (!mapa.has(clave)) mapa.set(clave, []);
    mapa.get(clave).push(h);
  }
  return [...mapa.entries()];
}

function horaCorta(iso, tz) {
  return new Date(iso).toLocaleTimeString('es-ES', {
    hour: '2-digit', minute: '2-digit', timeZone: tz || undefined,
  });
}

export default function Reservar() {
  const { id } = useParams();
  const { state } = useLocation();
  const { llamar } = useAuth();
  const nav = useNavigate();
  const [horarios, setHorarios] = useState(null);
  const [error, setError] = useState('');
  const [reservando, setReservando] = useState(null); // id del horario en curso

  const cargar = () =>
    llamar(`/especialistas/${id}/horarios`)
      .then(setHorarios)
      .catch((e) => setError(e.message));

  useEffect(() => { cargar(); }, [id]);

  const dias = useMemo(() => (horarios ? agruparPorDia(horarios) : []), [horarios]);

  const reservar = async (h) => {
    setError('');
    setReservando(h.id);
    try {
      await llamar('/citas', { method: 'POST', body: { horario_id: h.id } });
      nav('/citas', { state: { ok: true } });
    } catch (err) {
      setError(err.message);
      await cargar();
    } finally {
      setReservando(null);
    }
  };

  return (
    <section className="tarjeta">
      <header className="reservar-header">
        <h2>Horarios de {state?.nombre || 'el especialista'}</h2>
        <p className="nota">Elige el horario que mejor te venga.</p>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      {!horarios ? (
        <div className="skeleton-grid" aria-busy="true" aria-label="Cargando horarios">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton-chip" />)}
        </div>
      ) : horarios.length === 0 ? (
        <p className="nota">No hay horarios libres para este especialista.</p>
      ) : (
        <div className="dias">
          {dias.map(([dia, items]) => (
            <div key={dia} className="dia">
              <h3 className="dia-titulo">{dia}</h3>
              <div className="horarios" role="list">
                {items.map((h) => {
                  const cargando = reservando === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      role="listitem"
                      className={`horario${cargando ? ' horario--cargando' : ''}`}
                      onClick={() => reservar(h)}
                      disabled={!!reservando}
                      aria-label={`Reservar a las ${horaCorta(h.inicio, h.zona_horaria)}`}
                    >
                      <span className="horario__hora">{horaCorta(h.inicio, h.zona_horaria)}</span>
                      {cargando && <span className="horario__spinner" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Si ya usas `fecha()` para textos largos, puedes mantenerlo dentro de cada botón */}
      {/* <span className="sr-only">{fecha(h.inicio, h.zona_horaria)}</span> */}
    </section>
  );
}