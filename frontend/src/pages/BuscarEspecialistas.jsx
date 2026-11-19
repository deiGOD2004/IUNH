// CU-03 Buscar especialistas: filtros → API → MotorRecomendacion → lista ordenada o mensaje sin resultados.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { MODALIDAD, dinero } from '../api';
import Avatar from '../componentes/Avatar.jsx';
import Prueba from '../componentes/Prueba.jsx';

export default function BuscarEspecialistas() {
  const { llamar } = useAuth();
  const [enfoques, setEnfoques] = useState([]);
  const [filtros, setFiltros] = useState({ modalidad: '', enfoques: [], presupuesto_max: '' });
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => { llamar('/especialistas/enfoques').then(setEnfoques).catch(() => {}); }, []);

  const buscar = async (e) => {
    e?.preventDefault();
    setError(''); setCargando(true);
    const q = new URLSearchParams();
    if (filtros.modalidad) q.append('modalidad', filtros.modalidad);
    filtros.enfoques.forEach((id) => q.append('enfoque', id));
    if (filtros.presupuesto_max !== '') q.append('presupuesto_max', filtros.presupuesto_max);
    try {
      setRes(await llamar(`/especialistas/buscar?${q}`));
    } catch (err) { setRes(null); setError(err.message); }
    setCargando(false);
  };
  useEffect(() => { buscar(); }, []);

  const alternar = (id) => setFiltros((f) => ({
    ...f, enfoques: f.enfoques.includes(id) ? f.enfoques.filter((x) => x !== id) : [...f.enfoques, id],
  }));

  return (
    <section>
      <h2>Buscar especialistas</h2>
      <form className="tarjeta" onSubmit={buscar}>
        <div className="fila">
          <label>Modalidad
            <select value={filtros.modalidad} onChange={(e) => setFiltros({ ...filtros, modalidad: e.target.value })}>
              <option value="">Cualquiera</option>
              {Object.entries(MODALIDAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Presupuesto máximo (MXN)
            <input type="number" min="0" value={filtros.presupuesto_max} onChange={(e) => setFiltros({ ...filtros, presupuesto_max: e.target.value })} placeholder="Opcional" />
          </label>
        </div>
        <fieldset>
          <legend>Enfoques</legend>
          <div className="opciones">
            {enfoques.map((en) => (
              <label key={en.id} className={filtros.enfoques.includes(en.id) ? 'sel' : ''}>
                <input type="checkbox" checked={filtros.enfoques.includes(en.id)} onChange={() => alternar(en.id)} />{en.nombre}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="boton" disabled={cargando}>{cargando ? 'Buscando…' : 'Buscar'}</button>
      </form>

      {error && (
        <p className="error">{error} {error.includes('evaluación') && <Link to="/evaluacion">Contestar evaluación</Link>}</p>
      )}
      {res && (res.resultados.length === 0 ? <p className="nota">{res.mensaje}</p> : (
        <div className="rejilla">
          {res.resultados.map((r) => (
            <article key={r.especialista_id} className="tarjeta especialista">
              <div className="pct">{Number(r.compatibilidad_pct).toFixed(0)}%</div>
              <Avatar nombre={r.nombre} foto={r.foto_url} />
              <h4>{r.posicion}. {r.nombre} <Prueba si={r.cuenta_prueba} /></h4>
              <p>{MODALIDAD[r.modalidad]} · {dinero(r.tarifa)} {r.tarifa_social && <span className="etiqueta">Tarifa social</span>}</p>
              <p className="nota">{r.enfoques.join(', ')}</p>
              <Link className="boton" to={`/especialistas/${r.especialista_id}/reservar`} state={{ nombre: r.nombre }}>Ver horarios</Link>
            </article>
          ))}
        </div>
      ))}
    </section>
  );
}
