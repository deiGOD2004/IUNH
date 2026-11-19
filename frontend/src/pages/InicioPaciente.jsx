import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import PanelEvaluaciones from '../componentes/PanelEvaluaciones.jsx';

export default function InicioPaciente() {
  const { llamar, usuario } = useAuth();
  const [panel, setPanel] = useState(null);
  const [errorPanel, setErrorPanel] = useState('');
  const [consent, setConsent] = useState(null);
  const [msg, setMsg] = useState('');
  const cargarConsent = () => llamar('/auth/consentimiento').then(setConsent).catch(() => {});
  useEffect(() => {
    llamar('/evaluaciones/mias/panel').then(setPanel).catch((e) => setErrorPanel(e.message));
    cargarConsent();
  }, []);
  const cambiar = async (otorgar) => {
    setMsg('');
    try {
      if (otorgar) await llamar('/auth/consentimiento', { method: 'POST', body: { acepta_consentimiento: true } });
      else await llamar('/auth/consentimiento/revocar', { method: 'POST' });
      cargarConsent();
    } catch (e) { setMsg(e.message); }
  };
  return (
    <section>
      <div className="fila entre encabezado-inicio">
        <h2>Hola, {usuario.nombre.split(' ')[0]}</h2>
        <div className="fila">
          <Link className="boton" to="/evaluacion">Nueva evaluación</Link>
          <Link className="boton secundario" to="/buscar">Buscar especialistas</Link>
        </div>
      </div>
      <h3>Mis evaluaciones</h3>
      {errorPanel && <p className="error">{errorPanel}</p>}
      {!panel && !errorPanel && <p className="nota" aria-live="polite">Cargando tus evaluaciones…</p>}
      {panel && <PanelEvaluaciones panel={panel} />}
      <div className="tarjeta privacidad">
        <h3>Privacidad de mis datos de salud</h3>
        {consent && (consent.vigente ? (
          <><p>Tu consentimiento está <strong>vigente</strong>. Solo tú y el especialista con quien tengas cita ven tus respuestas.</p>
            <button className="boton peligro" onClick={() => cambiar(false)}>Revocar consentimiento</button></>
        ) : (
          <><p>Revocaste tu consentimiento: no se guardarán nuevas evaluaciones.</p>
            <button className="boton" onClick={() => cambiar(true)}>Otorgar de nuevo</button></>
        ))}
        {msg && <p className="error">{msg}</p>}
      </div>
    </section>
  );
}
