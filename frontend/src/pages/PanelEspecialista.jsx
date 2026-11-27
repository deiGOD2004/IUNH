// CU-03 (lado especialista): solicitar verificación. CU-09 disponibilidad. CU-10 panel con citas.
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import PanelHero from '../components/panel/PanelHero.jsx';
import ResumenPanel from '../components/panel/ResumenPanel.jsx';
import VerificacionCard from '../components/panel/VerificacionCard.jsx';
import DisponibilidadCard from '../components/panel/DisponibilidadCard.jsx';
import CitasCard from '../components/panel/CitasCard.jsx';
import '../components/panel/panel.css';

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

  const intentar = (fn) => async (e) => {
    e?.preventDefault(); setMsg('');
    try { await fn(); cargar(); } catch (err) { setMsg(err.message); }
  };

  if (!perfil) return <p className="nota">Cargando tu panel…</p>;

  const pendiente = solicitudes.some((s) => s.estado === 'PENDIENTE');
  const rechazada = solicitudes.find((s) => s.estado === 'RECHAZADO');
  const porConfirmar = citas.filter((c) => c.estado === 'PENDIENTE').length;
  const proximas = citas.filter((c) => ['PENDIENTE', 'CONFIRMADA'].includes(c.estado)).length;
  const libres = perfil.horarios.filter((x) => x.estado === 'LIBRE').length;

  const enviarSolicitud = intentar(() => llamar('/verificacion/solicitudes', { method: 'POST', body: sol }));
  const agregarHorario = intentar(() => {
  // h.inicio es "2026-12-02T08:00"
  // Forzamos la interpretación como hora de México (UTC-6)
  // Construimos el string ISO con el offset -06:00
  const inicioStr = `${h.inicio}:00-06:00`; // "2026-12-02T08:00:00-06:00"
  
  // Calcular fin sumando duración
  const [fechaStr, horaStr] = h.inicio.split('T');
  const [hh, mm] = horaStr.split(':').map(Number);
  const totalMin = hh * 60 + mm + h.duracion;
  const finHora = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
  const finMin = String(totalMin % 60).padStart(2, '0');
  const finStr = `${fechaStr}T${finHora}:${finMin}:00-06:00`;

  return llamar('/especialistas/yo/horarios', { 
    method: 'POST', 
    body: { inicio: inicioStr, fin: finStr } 
  });
});
  const confirmar = (c) => intentar(() => llamar(`/citas/${c.id}/confirmar`, { method: 'PATCH' }))();

  return (
    <section className="panel">
      <PanelHero nombre={perfil.nombre} />
      <ResumenPanel porConfirmar={porConfirmar} proximas={proximas} libres={libres} />
      {msg && <p className="error" role="alert">{msg}</p>}
      <div className="panel-cols">
        <div className="panel-col">
          <VerificacionCard
            perfil={perfil}
            pendiente={pendiente}
            rechazada={rechazada}
            sol={sol}
            setSol={setSol}
            onEnviar={enviarSolicitud}
          />
          <DisponibilidadCard
            zonaHoraria={perfil.zona_horaria}
            horarios={perfil.horarios}
            h={h}
            setH={setH}
            onAgregar={agregarHorario}
          />
        </div>
        <CitasCard citas={citas} onConfirmar={confirmar} />
      </div>
    </section>
  );
}
