import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { NIVEL, fecha } from '../api';

export default function InicioPaciente() {
  const { llamar, usuario } = useAuth();
  const [evals, setEvals] = useState([]);
  useEffect(() => { llamar('/evaluaciones/mias').then(setEvals).catch(() => {}); }, []);
  return (
    <section>
      <div className="tarjeta bienvenida">
        <h2>Hola, {usuario.nombre.split(' ')[0]}</h2>
        <p className="nota">¿Cómo te sientes hoy? Puedes repetir la evaluación cuando quieras.</p>
        <Link className="boton" to="/evaluacion">Contestar evaluación</Link>
      </div>
      <h3>Mis evaluaciones</h3>
      {evals.length === 0 ? <p className="nota">Aún no tienes evaluaciones.</p> : (
        <ul className="lista">
          {evals.map((e) => (
            <li key={e.id}><Link to={`/evaluaciones/${e.id}`}>{fecha(e.fecha)} · {NIVEL[e.nivel_orientativo]}</Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}
