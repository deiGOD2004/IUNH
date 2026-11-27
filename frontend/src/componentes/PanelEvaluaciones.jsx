// Panel de evaluaciones del inicio del paciente: KPI y recomendación.
// Los datos vienen de /evaluaciones/mias/panel.
import { Link } from 'react-router-dom';
import { NIVEL } from '../api';

const ZONA = 'America/Mexico_City';
const ESCALAS = [
  { clave: 'cesd7', nombre: 'CESD-7', mide: 'síntomas depresivos', clase: 'serie-cesd' },
  { clave: 'gad7', nombre: 'GAD-7', mide: 'ansiedad', clase: 'serie-gad' },
];

const fechaCorta = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: ZONA, day: 'numeric', month: 'short' });
const fechaLarga = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric' });
const puntos = (n) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`;

function Cambio({ nombre, valor }) {
  if (valor === null || valor === undefined) return <li><span>{nombre}</span><span className="nota">sin dato</span></li>;
  const dir = valor < 0 ? 'baja' : valor > 0 ? 'sube' : 'igual';
  const texto = valor < 0 ? `bajó ${puntos(valor)}` : valor > 0 ? `subió ${puntos(valor)}` : 'sin cambio';
  return (
    <li>
      <span>{nombre}</span>
      <span className={`cambio ${dir}`} aria-label={`${nombre} ${texto}`}>
        <span aria-hidden="true">{valor < 0 ? '↓' : valor > 0 ? '↑' : '='}</span> {valor === 0 ? '0' : Math.abs(valor)}
      </span>
    </li>
  );
}

function Kpis({ p }) {
  const { ultima, cambio, cortes } = p;
  return (
    <div className="kpis">
      <div className="kpi">
        <span className="kpi-titulo">Evaluaciones</span>
        <strong className="kpi-valor">{p.total}</strong>
        <span className="nota">desde {fechaCorta(p.serie[0].fecha)}</span>
      </div>
      <div className="kpi">
        <span className="kpi-titulo">Último resultado</span>
        <span className={`nivel-etiqueta ${ultima.nivel_orientativo}`}>{NIVEL[ultima.nivel_orientativo]}</span>
        <span className="kpi-detalle">
          CESD-7 <strong>{ultima.cesd7 ?? '—'}</strong>/{cortes.maximo} · GAD-7 <strong>{ultima.gad7 ?? '—'}</strong>/{cortes.maximo}
        </span>
      </div>
      <div className="kpi">
        <span className="kpi-titulo">Cambio vs. la anterior</span>
        {cambio ? (
          <>
            <ul className="cambios">{ESCALAS.map((e) => <Cambio key={e.clave} nombre={e.nombre} valor={cambio[e.clave]} />)}</ul>
            <span className="nota">Un puntaje más bajo es mejor</span>
          </>
        ) : <span className="nota">Contesta otra evaluación para comparar.</span>}
      </div>
      <div className="kpi">
        <span className="kpi-titulo">Desde la última</span>
        <strong className="kpi-valor">{p.dias_desde_ultima}<small> {p.dias_desde_ultima === 1 ? 'día' : 'días'}</small></strong>
        <span className="nota">{fechaLarga(ultima.fecha)}</span>
      </div>
    </div>
  );
}

function Recomendacion({ r }) {
  return (
    <aside className={`tarjeta recomendacion ${r.tipo}`} aria-labelledby="titulo-recomendacion">
      <h4 id="titulo-recomendacion">{r.titulo}</h4>
      <p>{r.texto}</p>
      <div className="fila">
        {r.acciones.map((a, i) => (
          <Link key={a.ruta} className={`boton ${i ? 'secundario' : ''}`} to={a.ruta}>{a.texto}</Link>
        ))}
      </div>
      <p className="nota">Orientativo, no es un diagnóstico.</p>
    </aside>
  );
}

export function EstadoVacio() {
  return (
    <div className="tarjeta vacio">
      <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
        <rect x="8" y="10" width="48" height="44" rx="8" fill="var(--verde-claro)" />
        <path d="M18 42l9-10 7 6 12-14" fill="none" stroke="var(--verde)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h3>Aún no tienes evaluaciones</h3>
      <p>Contesta una evaluación breve (unos 5 minutos). Aquí verás cómo cambian tus puntajes con el tiempo y una recomendación según tu tendencia.</p>
      <Link className="boton" to="/evaluacion">Contestar mi primera evaluación</Link>
    </div>
  );
}

export default function PanelEvaluaciones({ panel }) {
  if (!panel.total) return <EstadoVacio />;
  return (
    <div className="panel-evaluaciones">
      <Kpis p={panel} />
      <Recomendacion r={panel.recomendacion} />
    </div>
  );
}
