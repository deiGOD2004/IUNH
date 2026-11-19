// Mis citas del paciente: próximas y anteriores/canceladas, con datos del especialista,
// Google Calendar, .ics, cancelación con motivo y reporte (RF-12).
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import {
  ESTADO_CITA, MODALIDAD, descargar, dinero, fecha,
} from '../api';
import Avatar from '../componentes/Avatar.jsx';
import Reportar from '../componentes/Reportar.jsx';

function Tarjeta({ c, onCambio }) {
  const { llamar, token } = useAuth();
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const cancelar = async () => {
    try { await llamar(`/citas/${c.id}/cancelar`, { method: 'PATCH', body: { motivo } }); onCambio(); } catch (e) { setError(e.message); }
  };
  return (
    <article className="tarjeta cita">
      <Avatar nombre={c.especialista} foto={c.foto_url} />
      <div className="cuerpo">
        <div className="fila entre">
          <h3>{c.especialista}</h3>
          <span className={`estado ${c.estado}`}>{ESTADO_CITA[c.estado]}</span>
        </div>
        <p className="grande">{fecha(c.inicio, c.zona_horaria)}</p>
        <p>{c.enfoques.map((e) => <span key={e} className="etiqueta gris">{e}</span>)}</p>
        <p className="nota">{MODALIDAD[c.modalidad]} · {dinero(c.tarifa)}{c.tarifa_social ? ' · tarifa social' : ''}</p>
        <div className="fila">
          {c.google_calendar && <a className="boton secundario" href={c.google_calendar} target="_blank" rel="noreferrer">Agregar a Google Calendar</a>}
          {c.estado !== 'CANCELADA' && <button className="boton secundario" onClick={() => descargar(`/citas/${c.id}/ics`, token, `cita-iuhn-${c.id}.ics`)}>Descargar .ics</button>}
          {c.puede_cancelar && !cancelando && <button className="boton peligro" onClick={() => setCancelando(true)}>Cancelar</button>}
        </div>
        {cancelando && (
          <div className="confirmar">
            <label>Motivo (opcional)<input value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} /></label>
            <div className="fila"><button className="boton peligro" onClick={cancelar}>Confirmar cancelación</button><button className="boton secundario" onClick={() => setCancelando(false)}>Volver</button></div>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        {!c.proxima && <Reportar usuarioId={c.especialista_id} nombre={c.especialista} />}
      </div>
    </article>
  );
}

export default function MisCitas() {
  const { llamar } = useAuth();
  const { state } = useLocation();
  const [citas, setCitas] = useState(null);
  const cargar = () => llamar('/citas/mias').then(setCitas);
  useEffect(() => { cargar(); }, []);
  if (!citas) return <p>Cargando…</p>;
  const proximas = citas.filter((c) => c.proxima);
  const anteriores = citas.filter((c) => !c.proxima).reverse();
  return (
    <section>
      <h2>Mis citas</h2>
      {state?.ok && <p className="exito">Cita reservada. Queda "Por confirmar" hasta que el especialista la acepte; te avisaremos.</p>}
      {citas.length === 0 ? (
        <div className="tarjeta vacio"><p>Aún no tienes citas.</p><Link className="boton" to="/buscar">Buscar especialistas</Link></div>
      ) : (
        <>
          <h3>Próximas</h3>
          {proximas.length === 0 ? <p className="nota">No tienes citas próximas. <Link to="/buscar">Buscar especialistas</Link></p>
            : proximas.map((c) => <Tarjeta key={c.id} c={c} onCambio={cargar} />)}
          <h3>Anteriores y canceladas</h3>
          {anteriores.length === 0 ? <p className="nota">Sin citas anteriores.</p>
            : anteriores.map((c) => <Tarjeta key={c.id} c={c} onCambio={cargar} />)}
        </>
      )}
    </section>
  );
}
