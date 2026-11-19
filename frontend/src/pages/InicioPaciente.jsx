import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { NIVEL, fecha } from '../api';

export default function InicioPaciente() {
  const { llamar, usuario } = useAuth();
  const [evals, setEvals] = useState([]);
  const [consent, setConsent] = useState(null);
  const [msg, setMsg] = useState('');
  const cargarConsent = () => llamar('/auth/consentimiento').then(setConsent).catch(() => {});
  useEffect(() => { llamar('/evaluaciones/mias').then(setEvals).catch(() => {}); cargarConsent(); }, []);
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
      <h2>Hola, {usuario.nombre.split(' ')[0]}</h2>
      <div className="fila">
        <Link className="boton" to="/evaluacion">Contestar evaluación</Link>
        <Link className="boton secundario" to="/buscar">Buscar especialistas</Link>
      </div>
      <h3>Mis evaluaciones</h3>
      {evals.length === 0 ? <p className="nota">Aún no tienes evaluaciones.</p> : (
        <ul className="lista">
          {evals.map((e) => (
            <li key={e.id}><Link to={`/evaluaciones/${e.id}`}>{fecha(e.fecha)} · {NIVEL[e.nivel_orientativo]}</Link></li>
          ))}
        </ul>
      )}
      <div className="tarjeta">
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
