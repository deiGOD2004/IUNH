import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';

export default function MisCitas() {
  const { llamar } = useAuth();
  const { state } = useLocation();
  const [citas, setCitas] = useState([]);
  const cargar = () => llamar('/citas/mias').then(setCitas);
  useEffect(() => { cargar(); }, []);
  const cancelar = async (c) => { await llamar(`/citas/${c.id}/cancelar`, { method: 'PATCH' }); cargar(); };
  return (
    <section>
      <h2>Mis citas</h2>
      {state?.ok && <p className="exito">Cita solicitada. Te avisaremos por correo cuando el especialista la confirme.</p>}
      {citas.length === 0 ? <p className="nota">No tienes citas.</p> : (
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Especialista</th><th>Estado</th><th /></tr></thead>
          <tbody>{citas.map((c) => (
            <tr key={c.id}><td>{fecha(c.inicio, c.zona_horaria)}</td><td>{c.especialista}</td><td><span className={`estado ${c.estado}`}>{c.estado}</span></td>
              <td>{['PENDIENTE', 'CONFIRMADA'].includes(c.estado) && <button className="enlace" onClick={() => cancelar(c)}>Cancelar</button>}</td></tr>
          ))}</tbody>
        </table>
      )}
    </section>
  );
}
