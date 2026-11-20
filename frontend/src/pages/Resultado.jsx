// Resultado orientativo (CU-02 Evaluar PEE) y recomendaciones iniciales.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { NIVEL } from '../api';
import TarjetaEspecialista from '../componentes/TarjetaEspecialista.jsx';
import LeerEnVozAlta from '../componentes/LeerEnVozAlta.jsx';

export default function Resultado() {
  const { id } = useParams();
  const { llamar } = useAuth();
  const [ev, setEv] = useState(null);
  const [recs, setRecs] = useState(null);
  const [error, setError] = useState('');
  const lectura = useRef(null);
  useEffect(() => {
    llamar(`/evaluaciones/${id}`).then(setEv).catch((e) => setError(e.message));
    llamar(`/evaluaciones/${id}/recomendaciones`).then(setRecs).catch((e) => setError(e.message));
  }, [id]);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!ev) return <p>Cargando…</p>;
  return (
    <section>
      <div className={`tarjeta nivel ${ev.nivel_orientativo}`} ref={lectura}>
        <p className="nota">Resultado orientativo (no es un diagnóstico)</p>
        <h2>{NIVEL[ev.nivel_orientativo]}</h2>
        <p className="nota"><Link to="/evaluacion/acerca">¿Cómo se calcula este resultado?</Link></p>
        {ev.riesgo_detectado && <p>Línea de la Vida: <strong>800 911 2000</strong> · Emergencias: <strong>911</strong></p>}
        <LeerEnVozAlta objetivo={lectura} etiqueta="Escuchar resultado" />
      </div>
      <h3>Especialistas recomendados</h3>
      <p className="nota">Primero quienes atienden en la modalidad que elegiste; después, quien tiene un horario libre más pronto.</p>
      {!recs ? <p>Cargando…</p> : recs.length === 0 ? <p className="nota">No hay especialistas que cumplan tus filtros. Prueba sin presupuesto máximo o <Link to="/buscar">busca en el directorio</Link>.</p> : (
        <div className="rejilla">
          {recs.map((r) => <TarjetaEspecialista key={r.especialista_id} e={r} />)}
        </div>
      )}
    </section>
  );
}
