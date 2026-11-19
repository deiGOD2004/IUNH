// CU-07: reportar a la otra persona de una cita (RF-12).
import { useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function Reportar({ usuarioId, nombre }) {
  const { llamar } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState(null);
  const enviar = async (e) => {
    e.preventDefault();
    try {
      await llamar('/reportes', { method: 'POST', body: { reportado_id: usuarioId, motivo } });
      setMsg({ ok: true, t: 'Reporte enviado. El administrador lo revisará.' }); setAbierto(false); setMotivo('');
    } catch (err) { setMsg({ ok: false, t: err.message }); }
  };
  return (
    <div className="reportar">
      {!abierto && <button className="enlace" onClick={() => { setAbierto(true); setMsg(null); }}>Reportar a {nombre.split(' ')[0]}</button>}
      {abierto && (
        <form onSubmit={enviar}>
          <label>¿Qué ocurrió?
            <textarea rows={3} required minLength={10} maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </label>
          <div className="fila">
            <button className="boton peligro">Enviar reporte</button>
            <button type="button" className="boton secundario" onClick={() => setAbierto(false)}>Cancelar</button>
          </div>
        </form>
      )}
      {msg && <p className={msg.ok ? 'exito' : 'error'}>{msg.t}</p>}
    </div>
  );
}
