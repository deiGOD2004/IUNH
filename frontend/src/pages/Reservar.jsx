// CU-05 Reservar cita.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';

export default function Reservar() {
  const { id } = useParams();
  const { state } = useLocation();
  const { llamar } = useAuth();
  const nav = useNavigate();
  const [horarios, setHorarios] = useState(null);
  const [error, setError] = useState('');
  const cargar = () => llamar(`/especialistas/${id}/horarios`).then(setHorarios).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, [id]);
  const reservar = async (h) => {
    setError('');
    try {
      await llamar('/citas', { method: 'POST', body: { horario_id: h.id } });
      nav('/citas', { state: { ok: true } });
    } catch (err) { setError(err.message); cargar(); }
  };
  return (
    <section className="tarjeta">
      <h2>Horarios de {state?.nombre || 'el especialista'}</h2>
      {error && <p className="error">{error}</p>}
      {!horarios ? <p>Cargando…</p> : horarios.length === 0 ? <p className="nota">No hay horarios libres.</p> : (
        <div className="horarios">
          {horarios.map((h) => <button key={h.id} className="horario" onClick={() => reservar(h)}>{fecha(h.inicio, h.zona_horaria)}</button>)}
        </div>
      )}
    </section>
  );
}
