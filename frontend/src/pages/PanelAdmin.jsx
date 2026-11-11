// CU-04 Verificar especialista (lado administrador): consultar solicitudes,
// ejecutar verificar(servicio), y aprobar o rechazar con motivo.
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';

export default function PanelAdmin() {
  const { llamar } = useAuth();
  const [lista, setLista] = useState([]);
  const [obs, setObs] = useState({});
  const [msg, setMsg] = useState('');
  const [chequeo, setChequeo] = useState({});
  const cargar = () => llamar('/verificacion/admin/solicitudes').then(setLista);
  useEffect(() => { cargar(); }, []);
  const verificar = async (s) => {
    setMsg('');
    try {
      const r = await llamar(`/verificacion/admin/solicitudes/${s.id}/verificar`, { method: 'POST' });
      setChequeo({ ...chequeo, [s.id]: r });
    } catch (err) { setMsg(err.message); }
  };
  const resolver = async (s, aprobar) => {
    setMsg('');
    try {
      await llamar(`/verificacion/admin/solicitudes/${s.id}`, { method: 'PATCH', body: { aprobar, observaciones: obs[s.id] || null } });
      cargar();
    } catch (err) { setMsg(err.message); }
  };
  return (
    <section>
      <h2>Solicitudes de verificación pendientes</h2>
      {msg && <p className="error">{msg}</p>}
      {lista.length === 0 ? <p className="nota">No hay solicitudes pendientes.</p> : lista.map((s) => (
        <div key={s.id} className="tarjeta">
          <h3>{s.nombre} · cédula {s.cedula_profesional}</h3>
          <p>{s.metodo} · {fecha(s.fecha)} {s.documento_url && <a href={s.documento_url} target="_blank" rel="noreferrer">Ver documento</a>}</p>
          {s.observaciones && <p className="nota">{s.observaciones}</p>}
          <button className="boton secundario" onClick={() => verificar(s)}>Verificar cédula</button>
          {chequeo[s.id] && (
            <p className={chequeo[s.id].coincide === false ? 'error' : chequeo[s.id].coincide ? 'exito' : 'nota'}>{chequeo[s.id].detalle}</p>
          )}
          <input placeholder="Observaciones (obligatorias si rechazas)" value={obs[s.id] || ''} onChange={(e) => setObs({ ...obs, [s.id]: e.target.value })} />
          <div className="fila">
            <button className="boton" onClick={() => resolver(s, true)}>Aprobar</button>
            <button className="boton peligro" onClick={() => resolver(s, false)}>Rechazar</button>
          </div>
        </div>
      ))}
    </section>
  );
}
