// CU-06 Publicar artículo (lado especialista): crear, editar, borrar y enviar a revisión.
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { ESTADO_ARTICULO, soloFecha } from '../api';

const VACIO = { id: null, titulo: '', contenido: '' };

export default function MisArticulos() {
  const { llamar } = useAuth();
  const [lista, setLista] = useState([]);
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const cargar = () => llamar('/articulos/yo/mios').then(setLista).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, []);
  const accion = (fn, msg) => async (e) => {
    e?.preventDefault(); setError(''); setOk('');
    try { await fn(); setOk(msg); cargar(); } catch (err) { setError(err.message); }
  };
  const guardar = accion(async () => {
    const body = { titulo: form.titulo, contenido: form.contenido };
    if (form.id) await llamar(`/articulos/${form.id}`, { method: 'PUT', body });
    else await llamar('/articulos', { method: 'POST', body });
    setForm(VACIO);
  }, 'Artículo guardado como borrador.');
  return (
    <section>
      <h2>Mis artículos</h2>
      <form className="tarjeta" onSubmit={guardar}>
        <h3>{form.id ? 'Editar borrador' : 'Nuevo artículo'}</h3>
        <label>Título (5 a 200 caracteres)
          <input value={form.titulo} maxLength={200} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
        </label>
        <label>Contenido (al menos 50 caracteres)
          <textarea rows={10} value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} />
        </label>
        <p className="nota">{form.contenido.trim().length} caracteres. El administrador revisa cada artículo antes de publicarlo.</p>
        <div className="fila">
          <button className="boton">{form.id ? 'Guardar cambios' : 'Guardar borrador'}</button>
          {form.id && <button type="button" className="boton secundario" onClick={() => setForm(VACIO)}>Cancelar</button>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {ok && <p className="exito" role="status">{ok}</p>}
      </form>
      {lista.length === 0 ? <p className="nota">Aún no tienes artículos.</p> : lista.map((a) => (
        <div key={a.id} className="tarjeta">
          <h3>{a.titulo} <span className={`estado ${a.estado}`}>{ESTADO_ARTICULO[a.estado]}</span></h3>
          {a.fecha_publicacion && <p className="nota">Publicado el {soloFecha(a.fecha_publicacion)}</p>}
          <p className="extracto">{a.contenido.slice(0, 180)}{a.contenido.length > 180 ? '…' : ''}</p>
          {a.estado === 'BORRADOR' && (
            <div className="fila">
              <button className="boton secundario" onClick={() => { setForm({ id: a.id, titulo: a.titulo, contenido: a.contenido }); window.scrollTo(0, 0); }}>Editar</button>
              <button className="boton" onClick={accion(() => llamar(`/articulos/${a.id}/enviar`, { method: 'POST' }), 'Artículo enviado a revisión.')}>Enviar a revisión</button>
              <button className="boton peligro" onClick={accion(() => llamar(`/articulos/${a.id}`, { method: 'DELETE' }), 'Artículo borrado.')}>Borrar</button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
