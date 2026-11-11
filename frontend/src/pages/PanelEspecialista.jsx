// CU-04 (lado especialista): solicitar verificación. También agenda y confirmación de citas.
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';

export default function PanelEspecialista() {
  const { llamar } = useAuth();
  const [perfil, setPerfil] = useState(null);
  const [solicitudes, setSolicitudes] = useState([]);
  const [citas, setCitas] = useState([]);
  const [sol, setSol] = useState({ metodo: 'CODIGO_QR', documento_url: '' });
  const [h, setH] = useState({ inicio: '', duracion: 60 });
  const [msg, setMsg] = useState('');
  const cargar = () => {
    llamar('/especialistas/yo/perfil').then(setPerfil);
    llamar('/verificacion/solicitudes/mias').then(setSolicitudes);
    llamar('/citas/mias').then(setCitas);
  };
  useEffect(cargar, []);
  const intentar = (fn) => async (e) => { e?.preventDefault(); setMsg(''); try { await fn(); cargar(); } catch (err) { setMsg(err.message); } };
  if (!perfil) return <p>Cargando…</p>;
  const pendiente = solicitudes.some((s) => s.estado === 'PENDIENTE');
  return (
    <section>
      <h2>Panel del especialista</h2>
      {msg && <p className="error">{msg}</p>}
      <div className="tarjeta">
        <h3>Verificación de cédula {perfil.cedula_profesional}: <span className={`estado ${perfil.estado_verificacion}`}>{perfil.estado_verificacion}</span></h3>
        {perfil.estado_verificacion !== 'VERIFICADO' && !pendiente && (
          <form onSubmit={intentar(() => llamar('/verificacion/solicitudes', { method: 'POST', body: sol }))}>
            <label>Método
              <select value={sol.metodo} onChange={(e) => setSol({ ...sol, metodo: e.target.value })}>
                <option value="CODIGO_QR">Código QR de la cédula electrónica</option>
                <option value="CONSULTA_SEP">Consulta en el Registro Nacional de Profesionistas</option>
                <option value="MANUAL">Revisión manual de documento</option>
              </select>
            </label>
            {sol.metodo !== 'CONSULTA_SEP' && <label>Liga al documento o imagen<input type="url" required value={sol.documento_url} onChange={(e) => setSol({ ...sol, documento_url: e.target.value })} /></label>}
            <button className="boton">Enviar solicitud</button>
          </form>
        )}
        {pendiente && <p className="nota">Tu solicitud está en revisión.</p>}
        {solicitudes.filter((s) => s.estado === 'RECHAZADO').slice(0, 1).map((s) => <p key={s.id} className="error">Rechazada: {s.observaciones}</p>)}
      </div>
      <div className="tarjeta">
        <h3>Mi disponibilidad</h3>
        <form className="fila" onSubmit={intentar(() => {
          const inicio = new Date(h.inicio);
          const fin = new Date(inicio.getTime() + h.duracion * 60000);
          return llamar('/especialistas/yo/horarios', { method: 'POST', body: { inicio: inicio.toISOString(), fin: fin.toISOString() } });
        })}>
          <input type="datetime-local" required value={h.inicio} onChange={(e) => setH({ ...h, inicio: e.target.value })} />
          <select value={h.duracion} onChange={(e) => setH({ ...h, duracion: Number(e.target.value) })}><option value={50}>50 min</option><option value={60}>60 min</option></select>
          <button className="boton">Agregar horario</button>
        </form>
        <p className="nota">{perfil.horarios.filter((x) => x.estado === 'LIBRE').length} horarios libres · {perfil.horarios.filter((x) => x.estado === 'RESERVADO').length} reservados</p>
      </div>
      <div className="tarjeta">
        <h3>Citas</h3>
        {citas.length === 0 ? <p className="nota">Sin citas.</p> : (
          <table className="tabla"><tbody>{citas.map((c) => (
            <tr key={c.id}><td>{fecha(c.inicio, c.zona_horaria)}</td><td>{c.paciente}</td><td><span className={`estado ${c.estado}`}>{c.estado}</span></td>
              <td>{c.estado === 'PENDIENTE' && <button className="enlace" onClick={intentar(() => llamar(`/citas/${c.id}/confirmar`, { method: 'PATCH' }))}>Confirmar</button>}</td></tr>
          ))}</tbody></table>
        )}
      </div>
    </section>
  );
}
