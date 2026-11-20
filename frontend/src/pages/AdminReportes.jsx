// CU-07 Gestionar reportes (RF-12): incidencias de usuarios con opción a sanción y anomalías.
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { ESTADO_REPORTE, fecha } from '../api';

export default function AdminReportes() {
  const { llamar } = useAuth();
  const [reportes, setReportes] = useState([]);
  const [anomalias, setAnomalias] = useState([]);
  const [form, setForm] = useState({});
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const cargar = () => {
    llamar('/reportes/admin').then(setReportes);
    llamar('/reportes/admin/anomalias').then(setAnomalias);
  };
  useEffect(() => { cargar(); }, []);
  const intentar = (fn, exito) => async () => {
    setMsg(''); setOk('');
    try { await fn(); setOk(exito); cargar(); } catch (err) { setMsg(err.message); }
  };
  const f = (id) => form[id] || { sancion: 'NINGUNA', resolucion: '' };
  const set = (id, campo, v) => setForm({ ...form, [id]: { ...f(id), [campo]: v } });
  return (
    <section>
      <h2>Reportes de usuarios</h2>
      {msg && <p className="error" role="alert">{msg}</p>}
      {ok && <p className="exito" role="status">{ok}</p>}
      {reportes.length === 0 ? <p className="nota">No hay reportes.</p> : reportes.map((r) => (
        <div key={r.id} className="tarjeta">
          <div className="fila entre">
            <h4>{r.reportante} reportó a {r.reportado} <small className="nota">({r.rol_reportado?.toLowerCase()}, {r.total_reportes} reporte{r.total_reportes === 1 ? '' : 's'})</small></h4>
            <span className={`estado ${r.estado}`}>{ESTADO_REPORTE[r.estado]}</span>
          </div>
          <p>{r.motivo}</p>
          <p className="nota">{fecha(r.fecha)} · Cuenta del reportado: <strong>{r.estado_cuenta_reportado}</strong>
            {r.estado_cuenta_reportado !== 'ACTIVA' && <> · <button className="enlace" onClick={intentar(() => llamar(`/reportes/admin/usuarios/${r.reportado_id}/reactivar`, { method: 'PATCH' }), 'Cuenta reactivada.')}>Reactivar cuenta</button></>}</p>
          {r.estado === 'CERRADO' ? <p className="nota">Resolución: {r.resolucion} · Sanción: {r.sancion || 'NINGUNA'}</p> : (
            <>
              {r.estado === 'ABIERTO' && <button className="boton secundario" onClick={intentar(() => llamar(`/reportes/admin/${r.id}`, { method: 'PATCH', body: { estado: 'EN_REVISION' } }), 'Reporte en revisión.')}>Tomar en revisión</button>}
              <div className="fila">
                <input aria-label="Resolución (obligatoria para cerrar)" placeholder="Resolución (obligatoria para cerrar)" value={f(r.id).resolucion} onChange={(e) => set(r.id, 'resolucion', e.target.value)} />
                <select aria-label="Sanción" value={f(r.id).sancion} onChange={(e) => set(r.id, 'sancion', e.target.value)}>
                  <option value="NINGUNA">Sin sanción</option><option value="SUSPENDIDA">Suspender cuenta</option><option value="BLOQUEADA">Bloquear cuenta</option>
                </select>
                <button className="boton" onClick={intentar(() => llamar(`/reportes/admin/${r.id}`, { method: 'PATCH', body: { estado: 'CERRADO', ...f(r.id) } }), 'Reporte cerrado.')}>Cerrar reporte</button>
              </div>
            </>
          )}
        </div>
      ))}
      <h3>Anomalías detectadas</h3>
      <p className="nota">Usuarios con 3 o más cancelaciones en los últimos 30 días.</p>
      {anomalias.length === 0 ? <p className="nota">Sin anomalías.</p> : (
        <table className="tabla"><thead><tr><th>Usuario</th><th>Cancelaciones</th><th>Cuenta</th></tr></thead>
          <tbody>{anomalias.map((a) => <tr key={a.id}><td>{a.nombre}</td><td>{a.cancelaciones}</td><td>{a.estado_cuenta}</td></tr>)}</tbody></table>
      )}
    </section>
  );
}
