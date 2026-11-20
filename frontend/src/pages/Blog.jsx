// RF-11 Visualización del blog: artículos publicados, del más reciente al más antiguo.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, soloFecha } from '../api';
import Prueba from '../componentes/Prueba.jsx';

export default function Blog() {
  const [articulos, setArticulos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/articulos').then(setArticulos).catch((e) => setError(e.message)); }, []);
  return (
    <section>
      <h2>Blog de salud emocional</h2>
      <p className="nota">Artículos escritos por especialistas verificados y revisados antes de publicarse.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!articulos ? <p>Cargando…</p> : articulos.length === 0 ? <p className="nota">Aún no hay artículos publicados.</p> : (
        <div className="rejilla">
          {articulos.map((a) => (
            <article key={a.id} className="tarjeta articulo">
              <h3><Link to={`/blog/${a.id}`}>{a.titulo}</Link></h3>
              <p className="nota">{soloFecha(a.fecha_publicacion)} · {a.autor} <Prueba si={a.cuenta_prueba} /></p>
              <p className="extracto">{a.extracto}{a.extracto.length >= 200 ? '…' : ''}</p>
              <Link to={`/blog/${a.id}`}>Leer</Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
