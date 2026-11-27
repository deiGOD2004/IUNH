// Notificaciones de la cuenta (citas, verificación, blog y reportes).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { fecha } from '../api';

export default function Notificaciones() {
  const { llamar, usuario } = useAuth();
  const [lista, setLista] = useState(null);
  const cargar = () => llamar('/notificaciones').then(setLista);
  useEffect(() => { cargar(); }, []);
  const leer = async (n) => { if (!n.leida) { await llamar(`/notificaciones/${n.id}/leida`, { method: 'PATCH' }); cargar(); } };
  const destinoCita = usuario.rol === 'PACIENTE' ? '/citas' : '/especialista';
  if (!lista) return <p>Cargando…</p>;
  return (
    <section>
      <div className="fila entre">
        <h2>Notificaciones</h2>
        {lista.some((n) => !n.leida) && (
          <button className="boton secundario" onClick={async () => { await llamar('/notificaciones/leidas', { method: 'PATCH' }); cargar(); }}>Marcar todas como leídas</button>
        )}
      </div>
      {lista.length === 0 ? <p className="nota">No tienes notificaciones.</p> : (
        <ul className="notificaciones">
          {lista.map((n) => (
            <li key={n.id} className={n.leida ? 'leida' : ''}>
              <strong>{n.titulo}</strong>
              <p>{n.mensaje}</p>
              <p className="nota">{fecha(n.fecha)} {n.cita_id && <> · <Link to={destinoCita} onClick={() => leer(n)}>Ver cita</Link></>}
                {!n.leida && <> · <button className="enlace" onClick={() => leer(n)}>Marcar como leída</button></>}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
