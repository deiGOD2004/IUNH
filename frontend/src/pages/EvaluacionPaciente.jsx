// RNF-10: el especialista con una cita activa consulta la evaluación del paciente.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { NIVEL, fecha } from '../api';

const NOMBRE = { CESD7: 'CESD-7 (estado de ánimo)', GAD7: 'GAD-7 (ansiedad)', PHQ9_I9: 'Ítem 9 del PHQ-9 (riesgo)' };

export default function EvaluacionPaciente() {
  const { id } = useParams();
  const { llamar } = useAuth();
  const [ev, setEv] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { llamar(`/evaluaciones/${id}`).then(setEv).catch((e) => setError(e.message)); }, [id]);
  if (error) return <section className="tarjeta"><p className="error" role="alert">{error}</p><Link to="/especialista">Volver</Link></section>;
  if (!ev) return <p>Cargando…</p>;
  const porEscala = ev.respuestas.reduce((m, r) => ({ ...m, [r.escala]: [...(m[r.escala] || []), r] }), {});
  return (
    <section className="tarjeta">
      <Link to="/especialista">← Mi panel</Link>
      <h2>Evaluación del paciente</h2>
      <p className="nota">{fecha(ev.fecha)} · Solo tú (con cita activa) y el paciente pueden ver esta información.</p>
      <table className="tabla">
        <tbody>
          <tr><th>Nivel orientativo</th><td>{NIVEL[ev.nivel_orientativo]}</td></tr>
          <tr><th>CESD-7</th><td>{ev.puntaje_cesd7} / 21 (corte ≥ 9)</td></tr>
          <tr><th>GAD-7</th><td>{ev.puntaje_gad7 ?? 'No aplicado (riesgo detectado)'}{ev.puntaje_gad7 !== null && ' / 21 (corte ≥ 10)'}</td></tr>
          <tr><th>Ítem de riesgo</th><td className={ev.riesgo_detectado ? 'error' : ''}>{ev.riesgo_detectado ? 'Positivo: priorizar contacto' : 'Negativo'}</td></tr>
        </tbody>
      </table>
      {Object.entries(porEscala).map(([esc, rs]) => (
        <p key={esc} className="nota"><strong>{NOMBRE[esc]}:</strong> {rs.map((r) => `#${r.numero_item}=${r.valor}`).join(' · ')}</p>
      ))}
      <p className="aviso">Resultado de tamizaje, no diagnóstico. La interpretación clínica corresponde al especialista.</p>
    </section>
  );
}
