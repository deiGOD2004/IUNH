// CU-03 Buscar especialistas: filtros → API → MotorRecomendacion → lista ordenada o mensaje sin resultados.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { MODALIDAD } from '../api';
import TarjetaEspecialista from '../componentes/TarjetaEspecialista.jsx';

export default function BuscarEspecialistas() {
  const { llamar } = useAuth();
  const [filtros, setFiltros] = useState({ modalidad: '', presupuesto_max: '' });
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const buscar = async (e) => {
    e?.preventDefault();
    setError(''); setCargando(true);
    const q = new URLSearchParams();
    if (filtros.modalidad) q.append('modalidad', filtros.modalidad);
    if (filtros.presupuesto_max !== '') q.append('presupuesto_max', filtros.presupuesto_max);
    try {
      setRes(await llamar(`/especialistas/buscar?${q}`));
    } catch (err) { setRes(null); setError(err.message); }
    setCargando(false);
  };
  useEffect(() => { buscar(); }, []);

  return (
    <section>
      <h2>Buscar especialistas</h2>
      <form className="tarjeta" onSubmit={buscar}>
        <div className="fila filtros">
          <label>Modalidad
            <select value={filtros.modalidad} onChange={(e) => setFiltros({ ...filtros, modalidad: e.target.value })}>
              <option value="">Cualquiera</option>
              {Object.entries(MODALIDAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Presupuesto máximo (MXN)
            <input type="number" min="0" value={filtros.presupuesto_max} onChange={(e) => setFiltros({ ...filtros, presupuesto_max: e.target.value })} placeholder="Opcional" />
          </label>
          <button className="boton" disabled={cargando}>{cargando ? 'Buscando…' : 'Buscar'}</button>
        </div>
        <p className="nota">Ordenados por disponibilidad: primero quien tiene un horario libre más pronto.</p>
      </form>

      {error && (
        <p className="error">{error} {error.includes('evaluación') && <Link to="/evaluacion">Contestar evaluación</Link>}</p>
      )}
      {res && (res.resultados.length === 0 ? <p className="nota">{res.mensaje}</p> : (
        <div className="rejilla">
          {res.resultados.map((r) => <TarjetaEspecialista key={r.especialista_id} e={r} />)}
        </div>
      ))}
    </section>
  );
}
