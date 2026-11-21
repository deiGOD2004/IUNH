// Resultado orientativo (CU-02) y recomendaciones (CU-04).
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { MODALIDAD, NIVEL, dinero } from '../api';

export default function Resultado() {
  const { id } = useParams();
  const { llamar } = useAuth();
  const [ev, setEv] = useState(null);
  const [recs, setRecs] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    llamar(`/evaluaciones/${id}`).then(setEv).catch((e) => setError(e.message));
    llamar(`/evaluaciones/${id}/recomendaciones`).then(setRecs).catch((e) => setError(e.message));
  }, [id]);
  if (error) return <p className="error">{error}</p>;
  if (!ev) return <p>Cargando…</p>;
  return (
    <section>
      <div className={`tarjeta nivel ${ev.nivel_orientativo}`}>
        <p className="nota">Resultado orientativo (no es un diagnóstico)</p>
        <h2>{NIVEL[ev.nivel_orientativo]}</h2>
        {ev.riesgo_detectado && <p>Línea de la Vida: <strong>800 911 2000</strong> · Emergencias: <strong>911</strong></p>}
      </div>
      <h3>Especialistas recomendados</h3>
      {!recs ? <p>Cargando…</p> : recs.length === 0 ? <p className="nota">No hay especialistas que cumplan tus filtros. Prueba sin presupuesto máximo.</p> : (
        <div className="rejilla">
          {recs.map((r) => (
            <article key={r.especialista_id} className="tarjeta especialista">
              <div className="pct" style={{ '--p': Math.round(Number(r.compatibilidad_pct)) }}>{Number(r.compatibilidad_pct).toFixed(0)}%</div>
              <h4>{r.posicion}. {r.nombre}</h4>
              <p>{MODALIDAD[r.modalidad]} · {dinero(r.tarifa)} {r.tarifa_social && <span className="etiqueta">Tarifa social</span>}</p>
              <p className="nota">{r.enfoques.join(', ')}</p>
              <Link className="boton" to={`/especialistas/${r.especialista_id}/reservar`} state={{ nombre: r.nombre }}>Ver horarios</Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
