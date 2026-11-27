// Panel del administrador: indicadores del piloto, CU-04 Verificar especialista
// (el sistema ya comprobó la cédula; el administrador da el último paso) y
// CU-06 artículos en revisión. Los reportes (CU-07) están en /admin/reportes.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';
import Prueba from '../componentes/Prueba.jsx';

const coincide = (s) => (s.observaciones || '').startsWith('[AUTO] Coincide');

// Resultado de la comprobación automática: resumen y, si los hay, los criterios revisados.
function Observaciones({ s }) {
  const [resumen, criterios] = s.observaciones.split('. Criterios: ');
  return (
    <>
      <p className={coincide(s) ? 'exito' : 'nota'}>{resumen}</p>
      {criterios && (
        <ul className="criterios">
          {criterios.split(' · ').map((c) => <li key={c}>{c}</li>)}
        </ul>
      )}
    </>
  );
}

function Metricas({ m }) {
  if (!m) return null;
  const items = [
    ['Pacientes', m.pacientes], ['Especialistas verificados', `${m.especialistas_verificados} de ${m.especialistas}`],
    ['Reserva tras evaluación', `${m.pct_reserva_tras_evaluacion} %`, 'Meta ≥ 60 %'], ['Citas', m.citas],
    ['Artículos publicados', m.articulos_publicados], ['Reportes abiertos', m.reportes_abiertos],
  ];
  return (
    <div className="metricas">
      {items.map(([t, v, n]) => <div key={t} className="tarjeta metrica"><span>{t}</span><strong>{v}</strong>{n && <small>{n}</small>}</div>)}
    </div>
  );
}

export default function PanelAdmin() {
  const { llamar } = useAuth();
  const [lista, setLista] = useState([]);
  const [articulos, setArticulos] = useState([]);
  const [metricas, setMetricas] = useState(null);
  const [obs, setObs] = useState({});
  const [motivo, setMotivo] = useState({});
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const [chequeo, setChequeo] = useState({});
  const cargar = () => {
    llamar('/verificacion/admin/solicitudes').then(setLista);
    llamar('/articulos/admin/pendientes').then(setArticulos);
    llamar('/admin/metricas').then(setMetricas);
  };
  useEffect(() => { cargar(); }, []);
  const intentar = (fn, exito) => async () => {
    setMsg(''); setOk('');
    try { await fn(); setOk(exito); cargar(); } catch (err) { setMsg(err.message); }
  };
  const verificar = async (s) => {
    setMsg('');
    try { setChequeo({ ...chequeo, [s.id]: await llamar(`/verificacion/admin/solicitudes/${s.id}/verificar`, { method: 'POST' }) }); } catch (err) { setMsg(err.message); }
  };
  const resolver = (s, aprobar) => intentar(
    () => llamar(`/verificacion/admin/solicitudes/${s.id}`, { method: 'PATCH', body: { aprobar, observaciones: obs[s.id] || null } }),
    aprobar ? `${s.nombre} quedó verificado.` : 'Solicitud rechazada.',
  );
  const revisar = (a, aprobar) => intentar(
    () => llamar(`/articulos/admin/${a.id}`, { method: 'PATCH', body: { aprobar, motivo: motivo[a.id] || '' } }),
    aprobar ? 'Artículo publicado.' : 'Artículo regresado a borrador.',
  );
  return (
    <section>
      <div className="fila entre"><h2>Panel de administración</h2><Link to="/admin/reportes">Reportes y anomalías →</Link></div>
      <Metricas m={metricas} />
      {msg && <p className="error" role="alert">{msg}</p>}
      {ok && <p className="exito" role="status">{ok}</p>}

      <h3>Solicitudes de verificación pendientes</h3>
      {lista.length === 0 ? <p className="nota">No hay solicitudes pendientes.</p> : lista.map((s) => (
        <div key={s.id} className={`tarjeta ${coincide(s) ? 'destacada' : ''}`}>
          <h4>{s.nombre} · cédula {s.cedula_profesional} <Prueba si={s.cedula_profesional === 'PRUEBA-SIN-CEDULA'} /></h4>
          <p>{s.metodo} · {fecha(s.fecha)} {s.documento_url && <a href={s.documento_url} target="_blank" rel="noreferrer">Ver documento</a>}</p>
          {s.observaciones && <Observaciones s={s} />}
          {!coincide(s) && <button className="boton secundario" onClick={() => verificar(s)}>Volver a verificar</button>}
          {chequeo[s.id] && <p className={chequeo[s.id].coincide === false ? 'error' : chequeo[s.id].coincide ? 'exito' : 'nota'}>{chequeo[s.id].detalle}</p>}
          <p className="nota">La comprobación automática orienta; la verificación solo se aplica cuando tú la confirmas.</p>
          <input aria-label="Observaciones (obligatorias si rechazas)" placeholder="Observaciones (obligatorias si rechazas)" value={obs[s.id] || ''} onChange={(e) => setObs({ ...obs, [s.id]: e.target.value })} />
          <div className="fila">
            {coincide(s)
              ? <button className="boton grande" onClick={resolver(s, true)}>Confirmar verificación</button>
              : <button className="boton" onClick={resolver(s, true)}>Aprobar</button>}
            <button className="boton peligro" onClick={resolver(s, false)}>Rechazar</button>
          </div>
        </div>
      ))}

      <h3>Artículos en revisión</h3>
      {articulos.length === 0 ? <p className="nota">No hay artículos en revisión.</p> : articulos.map((a) => (
        <div key={a.id} className="tarjeta">
          <h4>{a.titulo}</h4>
          <p className="nota">{a.autor} <Prueba si={a.cuenta_prueba} /></p>
          <div className="contenido recuadro">{a.contenido}</div>
          <input aria-label="Motivo (obligatorio si lo regresas)" placeholder="Motivo (obligatorio si lo regresas)" value={motivo[a.id] || ''} onChange={(e) => setMotivo({ ...motivo, [a.id]: e.target.value })} />
          <div className="fila">
            <button className="boton" onClick={revisar(a, true)}>Publicar</button>
            <button className="boton peligro" onClick={revisar(a, false)}>Regresar</button>
          </div>
        </div>
      ))}
    </section>
  );
}
