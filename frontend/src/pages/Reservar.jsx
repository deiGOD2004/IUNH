// CU-05 Reservar cita (RF-08 disponibilidad de agenda): vista semanal tipo
// calendario (columnas por día, filas por hora) en la zona horaria del especialista.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { MODALIDAD, dinero, fecha } from '../api';
import Avatar from '../componentes/Avatar.jsx';
import Prueba from '../componentes/Prueba.jsx';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Fecha (AAAA-MM-DD), hora y minuto de un instante en la zona indicada.
function partes(d, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour), min: p.minute };
}
const sumarDias = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const lunes = (iso) => sumarDias(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
const etiquetaDia = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short' });

export default function Reservar() {
  const { id } = useParams();
  const { llamar } = useAuth();
  const nav = useNavigate();
  const [perfil, setPerfil] = useState(null);
  const [horarios, setHorarios] = useState(null);
  const [semana, setSemana] = useState(null);
  const [elegido, setElegido] = useState(null);
  const [error, setError] = useState('');
  const cargar = () => llamar(`/especialistas/${id}/horarios`).then(setHorarios).catch((e) => setError(e.message));
  useEffect(() => { llamar(`/especialistas/${id}`).then(setPerfil).catch((e) => setError(e.message)); cargar(); }, [id]);

  const tz = perfil?.zona_horaria || horarios?.[0]?.zona_horaria || 'America/Mexico_City';
  const celdas = useMemo(() => (horarios || []).map((h) => ({ ...h, ...partes(h.inicio, tz) })), [horarios, tz]);
  useEffect(() => {
    if (semana === null && celdas.length) setSemana(lunes(celdas[0].dia));
    if (semana === null && horarios && !celdas.length) setSemana(lunes(partes(new Date(), tz).dia));
  }, [celdas, horarios]);

  const reservar = async () => {
    setError('');
    try {
      await llamar('/citas', { method: 'POST', body: { horario_id: elegido.id } });
      nav('/citas', { state: { ok: true } });
    } catch (err) { setError(err.message); setElegido(null); cargar(); }
  };

  if (!horarios || !semana) return <section className="tarjeta">{error ? <p className="error" role="alert">{error}</p> : <p>Cargando…</p>}</section>;
  const dias = DIAS.map((_, i) => sumarDias(semana, i));
  const enSemana = celdas.filter((c) => c.dia >= dias[0] && c.dia <= dias[6]);
  const horas = enSemana.length
    ? Array.from({ length: Math.max(...enSemana.map((c) => c.hora)) - Math.min(...enSemana.map((c) => c.hora)) + 1 }, (_, i) => Math.min(...enSemana.map((c) => c.hora)) + i)
    : [];
  const hayDespues = celdas.some((c) => c.dia > dias[6]);
  const hayAntes = celdas.some((c) => c.dia < dias[0]);

  return (
    <section>
      {perfil && (
        <div className="tarjeta perfil">
          <Avatar nombre={perfil.nombre} foto={perfil.foto_url} tam={72} />
          <div>
            <h2>{perfil.nombre} <Prueba si={perfil.cuenta_prueba} /></h2>
            <p>{MODALIDAD[perfil.modalidad]} · {dinero(perfil.tarifa)} {perfil.tarifa_social && <span className="etiqueta">Tarifa social</span>}</p>
          </div>
        </div>
      )}
      <div className="tarjeta">
        <div className="fila entre">
          <button className="boton secundario" disabled={!hayAntes} onClick={() => setSemana(sumarDias(semana, -7))}>← Semana anterior</button>
          <strong>Semana del {etiquetaDia(dias[0])} al {etiquetaDia(dias[6])}</strong>
          <button className="boton secundario" disabled={!hayDespues} onClick={() => setSemana(sumarDias(semana, 7))}>Semana siguiente →</button>
        </div>
        <p className="nota">Horarios en la zona del especialista ({tz.replace('_', ' ')}). Elige un espacio libre.</p>
        {error && <p className="error" role="alert">{error}</p>}
        {!enSemana.length ? <p className="nota">No hay horarios libres esta semana.</p> : (
          <div className="semana" role="group" aria-label="Horarios libres de la semana">
            <div className="celda cabecera" />
            {dias.map((d, i) => <div key={d} className="celda cabecera">{DIAS[i]}<br /><small>{etiquetaDia(d)}</small></div>)}
            {horas.map((h) => (
              <div key={h} style={{ display: 'contents' }}>
                <div className="celda hora">{String(h).padStart(2, '0')}:00</div>
                {dias.map((d) => {
                  const libres = enSemana.filter((c) => c.dia === d && c.hora === h);
                  return (
                    <div key={d + h} className="celda">
                      {libres.map((c) => (
                        <button key={c.id} className={`ranura ${elegido?.id === c.id ? 'sel' : ''}`} aria-pressed={elegido?.id === c.id} aria-label={`${fecha(c.inicio, tz)}, libre`} onClick={() => setElegido(c)}>
                          {String(c.hora).padStart(2, '0')}:{c.min}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        {elegido && (
          <div className="confirmar">
            <p>¿Reservar el <strong>{fecha(elegido.inicio, tz)}</strong>?</p>
            <div className="fila">
              <button className="boton" onClick={reservar}>Confirmar reserva</button>
              <button className="boton secundario" onClick={() => setElegido(null)}>Elegir otro</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
