// Panel del especialista: perfil y foto (RF-07), verificación de cédula (CU-04,
// con lectura del QR en el navegador), disponibilidad (RF-08) y citas.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import {
  ESTADO_CITA, MODALIDAD, api, descargar, fecha,
} from '../api';
import Avatar from '../componentes/Avatar.jsx';
import Prueba from '../componentes/Prueba.jsx';
import Reportar from '../componentes/Reportar.jsx';

// Lee el QR de la imagen de la cédula con la API BarcodeDetector (si el navegador la tiene).
async function leerQR(archivo) {
  if (!('BarcodeDetector' in window)) return null;
  const det = new window.BarcodeDetector({ formats: ['qr_code'] });
  const bmp = await createImageBitmap(archivo);
  const [codigo] = await det.detect(bmp);
  return codigo?.rawValue || null;
}

export default function PanelEspecialista() {
  const { llamar, token } = useAuth();
  const [perfil, setPerfil] = useState(null);
  const [enfoques, setEnfoques] = useState([]);
  const [edicion, setEdicion] = useState(null);
  const [solicitudes, setSolicitudes] = useState([]);
  const [citas, setCitas] = useState([]);
  const [sol, setSol] = useState({ metodo: 'CODIGO_QR', documento_url: '' });
  const [h, setH] = useState({ inicio: '', duracion: 60 });
  const [motivos, setMotivos] = useState({});
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const [qrNota, setQrNota] = useState('');
  const cargar = () => {
    llamar('/especialistas/yo/perfil').then(setPerfil);
    llamar('/verificacion/solicitudes/mias').then(setSolicitudes);
    llamar('/citas/mias').then(setCitas);
  };
  useEffect(() => { cargar(); api('/especialistas/enfoques').then(setEnfoques); }, []);
  const intentar = (fn, exito = '') => async (e) => {
    e?.preventDefault(); setMsg(''); setOk('');
    try { await fn(); setOk(exito); cargar(); } catch (err) { setMsg(err.message); }
  };
  if (!perfil) return <p>Cargando…</p>;
  const pendiente = solicitudes.some((s) => s.estado === 'PENDIENTE');
  const ultima = solicitudes[0];

  const subirFoto = intentar(async () => {
    const archivo = document.getElementById('foto').files[0];
    if (!archivo) throw new Error('Elige una foto JPG o PNG');
    const form = new FormData(); form.append('foto', archivo);
    await llamar('/especialistas/yo/foto', { method: 'POST', form });
  }, 'Foto actualizada.');

  const elegirQR = async (e) => {
    setQrNota('');
    const archivo = e.target.files[0];
    if (!archivo) return;
    try {
      const liga = await leerQR(archivo);
      if (liga) { setSol({ ...sol, documento_url: liga }); setQrNota('QR leído: se llenó la liga automáticamente.'); } else setQrNota('Tu navegador no puede leer el QR de la imagen. Pega la liga que aparece al escanearlo con tu celular.');
    } catch { setQrNota('No se pudo leer el QR. Pega la liga manualmente.'); }
  };

  return (
    <section>
      <h2>Panel del especialista</h2>
      {msg && <p className="error">{msg}</p>}
      {ok && <p className="exito">{ok}</p>}

      <div className="tarjeta perfil">
        <Avatar nombre={perfil.nombre} foto={perfil.foto_url} tam={88} />
        <div className="cuerpo">
          <h3>{perfil.nombre} <Prueba si={perfil.cuenta_prueba} /></h3>
          <p>{MODALIDAD[perfil.modalidad]} · ${Number(perfil.tarifa)} MXN {perfil.tarifa_social && <span className="etiqueta">Tarifa social</span>}</p>
          <form className="fila" onSubmit={subirFoto}>
            <input id="foto" type="file" accept="image/jpeg,image/png" />
            <button className="boton secundario">Subir foto</button>
          </form>
          <p className="nota">JPG o PNG de máximo 2 MB.</p>
          {!edicion ? <button className="enlace" onClick={() => setEdicion({ modalidad: perfil.modalidad, tarifa: perfil.tarifa, tarifa_social: perfil.tarifa_social, enfoques: perfil.enfoques })}>Editar perfil</button> : (
            <form onSubmit={intentar(async () => { await llamar('/especialistas/yo/perfil', { method: 'PUT', body: edicion }); setEdicion(null); }, 'Perfil actualizado.')}>
              <div className="fila">
                <label>Modalidad<select value={edicion.modalidad} onChange={(e) => setEdicion({ ...edicion, modalidad: e.target.value })}>
                  {Object.entries(MODALIDAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Tarifa (MXN)<input type="number" min="0" value={edicion.tarifa} onChange={(e) => setEdicion({ ...edicion, tarifa: e.target.value })} /></label>
              </div>
              <label className="check"><input type="checkbox" checked={edicion.tarifa_social} onChange={(e) => setEdicion({ ...edicion, tarifa_social: e.target.checked })} />Ofrezco tarifa social o pro-bono (más visibilidad a igual compatibilidad)</label>
              <div className="opciones">{enfoques.map((en) => (
                <label key={en.id} className={edicion.enfoques.includes(en.id) ? 'sel' : ''}>
                  <input type="checkbox" checked={edicion.enfoques.includes(en.id)} onChange={() => setEdicion({ ...edicion, enfoques: edicion.enfoques.includes(en.id) ? edicion.enfoques.filter((x) => x !== en.id) : [...edicion.enfoques, en.id] })} />{en.nombre}
                </label>))}</div>
              <div className="fila"><button className="boton">Guardar</button><button type="button" className="boton secundario" onClick={() => setEdicion(null)}>Cancelar</button></div>
            </form>
          )}
        </div>
      </div>

      <div className="tarjeta">
        <h3>Verificación de cédula {perfil.cuenta_prueba ? '' : perfil.cedula_profesional}: <span className={`estado ${perfil.estado_verificacion}`}>{perfil.estado_verificacion}</span></h3>
        {perfil.estado_verificacion !== 'VERIFICADO' && !pendiente && (
          <form onSubmit={intentar(() => llamar('/verificacion/solicitudes', { method: 'POST', body: sol }), 'Solicitud enviada. El sistema hizo una comprobación automática; el administrador dará el último paso.')}>
            <label>Método
              <select value={sol.metodo} onChange={(e) => setSol({ ...sol, metodo: e.target.value })}>
                <option value="CODIGO_QR">Código QR de la cédula electrónica</option>
                <option value="CONSULTA_SEP">Consulta en el Registro Nacional de Profesionistas</option>
                <option value="MANUAL">Revisión manual de documento</option>
              </select>
            </label>
            {sol.metodo === 'CODIGO_QR' && (
              <label>Imagen del QR (opcional: se lee en tu navegador)<input type="file" accept="image/*" onChange={elegirQR} /></label>
            )}
            {qrNota && <p className="nota">{qrNota}</p>}
            {sol.metodo !== 'CONSULTA_SEP' && <label>Liga al documento o liga del QR<input type="url" required value={sol.documento_url} onChange={(e) => setSol({ ...sol, documento_url: e.target.value })} /></label>}
            <button className="boton">Enviar solicitud</button>
          </form>
        )}
        {pendiente && <p className="nota">Tu solicitud está en revisión. {ultima?.observaciones}</p>}
        {ultima?.estado === 'RECHAZADO' && <p className="error">Rechazada: {ultima.observaciones}</p>}
      </div>

      <div className="tarjeta">
        <h3>Mi disponibilidad</h3>
        <form className="fila" onSubmit={intentar(() => {
          const inicio = new Date(h.inicio);
          const fin = new Date(inicio.getTime() + h.duracion * 60000);
          return llamar('/especialistas/yo/horarios', { method: 'POST', body: { inicio: inicio.toISOString(), fin: fin.toISOString() } });
        }, 'Horario agregado.')}>
          <input type="datetime-local" required value={h.inicio} onChange={(e) => setH({ ...h, inicio: e.target.value })} />
          <select value={h.duracion} onChange={(e) => setH({ ...h, duracion: Number(e.target.value) })}><option value={50}>50 min</option><option value={60}>60 min</option></select>
          <button className="boton">Agregar horario</button>
        </form>
        <p className="nota">{perfil.horarios.filter((x) => x.estado === 'LIBRE').length} horarios libres · {perfil.horarios.filter((x) => x.estado === 'RESERVADO').length} reservados</p>
        <div className="horarios">
          {perfil.horarios.slice(0, 12).map((x) => (
            <div key={x.id} className={`horario ${x.estado}`}>
              {fecha(x.inicio, perfil.zona_horaria)}
              {x.estado === 'LIBRE' ? <button className="enlace" aria-label="Quitar horario" onClick={intentar(() => llamar(`/especialistas/yo/horarios/${x.id}`, { method: 'DELETE' }), 'Horario retirado.')}>Quitar</button> : <small> · reservado</small>}
            </div>
          ))}
        </div>
      </div>

      <div className="tarjeta">
        <div className="fila entre"><h3>Citas</h3><Link to="/especialista/articulos">Mis artículos del blog →</Link></div>
        {citas.length === 0 ? <p className="nota">Sin citas.</p> : (
          <table className="tabla"><thead><tr><th>Fecha</th><th>Paciente</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{citas.map((c) => (
            <tr key={c.id}>
              <td>{fecha(c.inicio, c.zona_horaria)}</td>
              <td>{c.paciente}{c.evaluacion_id && <><br /><Link to={`/especialista/evaluaciones/${c.evaluacion_id}`}>Ver evaluación</Link></>}</td>
              <td><span className={`estado ${c.estado}`}>{ESTADO_CITA[c.estado]}</span></td>
              <td className="acciones">
                {c.estado === 'POR_CONFIRMAR' && <button className="boton" onClick={intentar(() => llamar(`/citas/${c.id}/confirmar`, { method: 'PATCH' }), 'Cita confirmada.')}>Confirmar</button>}
                {c.estado === 'CONFIRMADA' && new Date(c.inicio) < new Date() && <button className="boton secundario" onClick={intentar(() => llamar(`/citas/${c.id}/completar`, { method: 'PATCH' }), 'Cita completada.')}>Completada</button>}
                {c.estado === 'CONFIRMADA' && <button className="enlace" onClick={() => descargar(`/citas/${c.id}/ics`, token, `cita-iuhn-${c.id}.ics`)}>.ics</button>}
                {c.puede_cancelar && (
                  <span className="fila">
                    <input placeholder="Motivo (opcional)" value={motivos[c.id] || ''} onChange={(e) => setMotivos({ ...motivos, [c.id]: e.target.value })} />
                    <button className="enlace" onClick={intentar(() => llamar(`/citas/${c.id}/cancelar`, { method: 'PATCH', body: { motivo: motivos[c.id] || '' } }), 'Cita cancelada; se avisó al paciente.')}>Cancelar</button>
                  </span>
                )}
                {!c.proxima && <Reportar usuarioId={c.paciente_id} nombre={c.paciente} />}
              </td>
            </tr>
          ))}</tbody></table>
        )}
      </div>
    </section>
  );
}
