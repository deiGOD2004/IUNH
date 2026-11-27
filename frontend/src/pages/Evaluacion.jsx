// CU-02 Evaluación de 3 pasos. El ítem de riesgo interrumpe y muestra la alerta.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Alerta from './Alerta.jsx';

function Escala({ escala, valores, onChange }) {
  return (
    <div className="escala">
      <p className="instr">{escala.instrucciones}</p>
      {escala.items.map((it, i) => (
        <div className="item" key={it.numero}>
          <p id={`p-${escala.codigo}-${it.numero}`}>{it.texto}</p>
          <div className="opciones" role="radiogroup" aria-labelledby={`p-${escala.codigo}-${it.numero}`}>
            {escala.opciones.map((o) => (
              <label key={o.valor} className={valores[i] === o.valor ? 'sel' : ''}>
                <input type="radio" name={`${escala.codigo}-${it.numero}`} checked={valores[i] === o.valor} onChange={() => onChange(i, o.valor)} />
                {o.texto}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const vacio = (n) => Array(n).fill(null);

export default function Evaluacion() {
  const { llamar } = useAuth();
  const nav = useNavigate();
  const [inst, setInst] = useState(null);
  const [paso, setPaso] = useState(1);
  const [pref, setPref] = useState({ modalidad: '', presupuesto_max: '' });
  const [cesd7, setCesd] = useState(vacio(7));
  const [riesgo, setRiesgo] = useState([null]);
  const [gad7, setGad] = useState(vacio(7));
  const [alerta, setAlerta] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    llamar('/evaluaciones/instrumento').then(setInst);
  }, []);
  if (!inst) return <p>Cargando…</p>;
  const [CESD7, PHQ9] = inst.pasos[1].escalas; const [GAD7] = inst.pasos[2].escalas;
  const upd = (arr, set) => (i, v) => { const c = [...arr]; c[i] = v; set(c); };
  const completo = (arr) => arr.every((v) => v !== null);

  const enviar = async (sinGad) => {
    setError('');
    try {
      const r = await llamar('/evaluaciones', {
        method: 'POST',
        body: {
          preferencias: { modalidad: pref.modalidad || null, presupuesto_max: pref.presupuesto_max === '' ? null : Number(pref.presupuesto_max) },
          cesd7, riesgo: riesgo[0], ...(sinGad ? {} : { gad7 }),
        },
      });
      if (r.alerta) setAlerta({ ...r.alerta, evaluacionId: r.evaluacion.id });
      else nav(`/evaluaciones/${r.evaluacion.id}`);
    } catch (err) { setError(err.message); }
  };

  if (alerta) return <Alerta alerta={alerta} onSeguir={() => nav(`/evaluaciones/${alerta.evaluacionId}`)} />;

  return (
    <section className="tarjeta">
      <p className="nota">Evaluación orientativa, no es un diagnóstico. <Link to="/evaluacion/acerca">¿Qué escalas usa y por qué?</Link></p>
      <ol className="pasos">{['Preferencias', 'Estado de ánimo', 'Ansiedad'].map((t, i) => <li key={t} className={paso === i + 1 ? 'activo' : ''}>{i + 1}. {t}</li>)}</ol>
      {paso === 1 && (
        <>
          <label>Modalidad de atención
            <select value={pref.modalidad} onChange={(e) => setPref({ ...pref, modalidad: e.target.value })}>
              <option value="">Me da igual</option><option value="EN_LINEA">En línea</option><option value="PRESENCIAL">Presencial</option>
            </select>
          </label>
          <label>Presupuesto máximo por sesión (opcional, MXN)
            <input type="number" min="0" value={pref.presupuesto_max} onChange={(e) => setPref({ ...pref, presupuesto_max: e.target.value })} />
          </label>
          <button className="boton" onClick={() => setPaso(2)}>Siguiente</button>
        </>
      )}
      {paso === 2 && (
        <>
          <Escala escala={CESD7} valores={cesd7} onChange={upd(cesd7, setCesd)} />
          <Escala escala={PHQ9} valores={riesgo} onChange={upd(riesgo, setRiesgo)} />
          <div className="fila">
            <button className="boton secundario" onClick={() => setPaso(1)}>Atrás</button>
            <button className="boton" disabled={!completo(cesd7) || !completo(riesgo)}
              onClick={() => (riesgo[0] > 0 ? enviar(true) : setPaso(3))}>Siguiente</button>
          </div>
        </>
      )}
      {paso === 3 && (
        <>
          <Escala escala={GAD7} valores={gad7} onChange={upd(gad7, setGad)} />
          <div className="fila">
            <button className="boton secundario" onClick={() => setPaso(2)}>Atrás</button>
            <button className="boton" disabled={!completo(gad7)} onClick={() => enviar(false)}>Ver mi resultado</button>
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
