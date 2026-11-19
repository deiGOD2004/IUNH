// RF-11: lectura de un artículo publicado (texto plano, sin HTML).
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, soloFecha } from '../api';
import Prueba from '../componentes/Prueba.jsx';

export default function Articulo() {
  const { id } = useParams();
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api(`/articulos/${id}`).then(setA).catch((e) => setError(e.message)); }, [id]);
  if (error) return <section className="tarjeta"><p className="error">{error}</p><Link to="/blog">Volver al blog</Link></section>;
  if (!a) return <p>Cargando…</p>;
  return (
    <article className="tarjeta lectura">
      <Link to="/blog">← Blog</Link>
      <h2>{a.titulo}</h2>
      <p className="nota">{soloFecha(a.fecha_publicacion)} · {a.autor} <Prueba si={a.cuenta_prueba} /></p>
      <div className="contenido">{a.contenido}</div>
      <p className="aviso">Contenido informativo; no sustituye la atención de un profesional.</p>
    </article>
  );
}
