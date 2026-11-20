// Panel de evaluaciones del inicio del paciente: KPI, evolución por escala,
// distribución por nivel y recomendación. Los datos vienen de /evaluaciones/mias/panel.
// Gráficas en SVG propio (sin dependencias). Cada escala tiene siempre el mismo color.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { NIVEL } from '../api';

const ZONA = 'America/Mexico_City';
const ESCALAS = [
  { clave: 'cesd7', nombre: 'CESD-7', mide: 'síntomas depresivos', clase: 'serie-cesd' },
  { clave: 'gad7', nombre: 'GAD-7', mide: 'ansiedad', clase: 'serie-gad' },
];
const BANDAS_CESD7 = [
  { clave: 'BAJO_CORTE', etiqueta: 'Bajo el corte' },
  { clave: 'SOBRE_CORTE', etiqueta: 'Sobre el corte' },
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

// Gráfica de línea: puntaje (0–21) en el tiempo, una línea por escala, con sus puntos de corte.
// Se dibuja al ancho real del contenedor para que el texto conserve su tamaño en el teléfono.
const MARGEN = { izq: 30, der: 74, arr: 14, aba: 30 };

function useAncho(inicial) {
  const ref = useRef(null);
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, ancho];
}

function GraficaEvolucion({ p }) {
  const [activo, setActivo] = useState(null);
  const [ref, ancho] = useAncho(640);
  const G = { ...MARGEN, ancho, alto: ancho < 480 ? 220 : 260 };
  const { serie, cortes } = p;
  const t = serie.map((s) => new Date(s.fecha).getTime());
  const [t0, t1] = [Math.min(...t), Math.max(...t)];
  const anchoUtil = G.ancho - G.izq - G.der;
  const altoUtil = G.alto - G.arr - G.aba;
  const x = (i) => (t1 === t0 ? G.izq + anchoUtil / 2 : G.izq + ((t[i] - t0) / (t1 - t0)) * anchoUtil);
  const y = (v) => G.arr + altoUtil - (v / cortes.maximo) * altoUtil;

  // Trazos que se cortan donde falta el dato (GAD-7 no se aplica si hubo riesgo).
  const trazo = (clave) => serie.reduce((d, s, i) => {
    if (s[clave] === null) return `${d} `;
    const salto = i === 0 || serie[i - 1][clave] === null || d.endsWith(' ');
    return `${d}${salto ? 'M' : 'L'}${x(i).toFixed(1)},${y(s[clave]).toFixed(1)}`;
  }, '').trim();

  // Etiquetas directas al final de cada línea, separadas si quedan encimadas.
  const finales = ESCALAS.map((e) => {
    const i = serie.map((s) => s[e.clave]).findLastIndex((v) => v !== null);
    return i < 0 ? null : { ...e, i, v: serie[i][e.clave], yy: y(serie[i][e.clave]) };
  }).filter(Boolean);
  if (finales.length === 2 && Math.abs(finales[0].yy - finales[1].yy) < 16) {
    const [a, b] = finales[0].yy <= finales[1].yy ? finales : [finales[1], finales[0]];
    const medio = (a.yy + b.yy) / 2;
    a.yy = medio - 8; b.yy = medio + 8;
  }

  // Una etiqueta de fecha cada ~70 px como máximo.
  const maxTicks = Math.max(2, Math.floor(anchoUtil / 70) + 1);
  const nTicks = Math.min(serie.length, maxTicks);
  const ticksX = nTicks <= 1 ? [0]
    : [...new Set(Array.from({ length: nTicks }, (_, k) => Math.round((k * (serie.length - 1)) / (nTicks - 1))))];
  const anchoZona = serie.length > 1 ? anchoUtil / (serie.length - 1) : anchoUtil;
  const sel = activo !== null ? serie[activo] : null;

  return (
    <figure className="grafica" aria-labelledby="titulo-evolucion">
      <figcaption>
        <h4 id="titulo-evolucion">Evolución de tus puntajes</h4>
        <ul className="leyenda">
          {ESCALAS.map((e) => <li key={e.clave}><span className={`muestra ${e.clase}`} aria-hidden="true" />{e.nombre} ({e.mide})</li>)}
          <li><span className="muestra corte" aria-hidden="true" />Punto de corte (CESD-7 {cortes.cesd7}, GAD-7 {cortes.gad7})</li>
        </ul>
      </figcaption>
      <div className="lienzo" ref={ref}>
        <svg viewBox={`0 0 ${G.ancho} ${G.alto}`} role="group" aria-label={`Puntajes de CESD-7 y GAD-7 en ${serie.length} evaluaciones. La tabla debajo tiene los valores.`}
          onMouseLeave={() => setActivo(null)}>
          {[0, 7, 14, 21].map((v) => (
            <g key={v} className="eje">
              <line x1={G.izq} x2={G.ancho - G.der} y1={y(v)} y2={y(v)} />
              <text x={G.izq - 8} y={y(v)} dy="0.32em" textAnchor="end">{v}</text>
            </g>
          ))}
          {ticksX.map((i) => (
            <text key={i} className="eje-x" x={x(i)} y={G.alto - 8} textAnchor="middle">{fechaCorta(serie[i].fecha)}</text>
          ))}
          {ESCALAS.map((e) => (
            <line key={e.clave} className={`linea-corte ${e.clase}`} x1={G.izq} x2={G.ancho - G.der} y1={y(cortes[e.clave])} y2={y(cortes[e.clave])} />
          ))}
          {sel && <line className="cruz" x1={x(activo)} x2={x(activo)} y1={G.arr} y2={G.arr + altoUtil} />}
          {ESCALAS.map((e) => <path key={e.clave} className={`linea ${e.clase}`} d={trazo(e.clave)} />)}
          {ESCALAS.map((e) => serie.map((s, i) => (s[e.clave] === null ? null : (
            <circle key={`${e.clave}-${s.id}`} className={`punto ${e.clase}`} cx={x(i)} cy={y(s[e.clave])} r={activo === i ? 6 : 4} />
          ))))}
          {finales.map((f) => (
            <text key={f.clave} className="etiqueta-directa" x={x(f.i) + 10} y={f.yy} dy="0.32em">{f.nombre} {f.v}</text>
          ))}
          {serie.map((s, i) => (
            <rect key={s.id} className="zona" x={x(i) - anchoZona / 2} y={G.arr} width={anchoZona} height={altoUtil}
              tabIndex={0} role="img" aria-label={`${fechaLarga(s.fecha)}: CESD-7 ${s.cesd7 ?? 'sin dato'}, GAD-7 ${s.gad7 ?? 'sin dato'}`}
              onMouseEnter={() => setActivo(i)} onFocus={() => setActivo(i)} onBlur={() => setActivo(null)} />
          ))}
        </svg>
        {sel && (
          <div className={`tooltip ${x(activo) > G.ancho * 0.6 ? 'izquierda' : ''}`} style={{ left: `${(x(activo) / G.ancho) * 100}%` }} role="status">
            <strong>{fechaLarga(sel.fecha)}</strong>
            {ESCALAS.map((e) => (
              <span key={e.clave}><span className={`muestra ${e.clase}`} aria-hidden="true" />{e.nombre} <b>{sel[e.clave] ?? '—'}</b></span>
            ))}
            <span className="nota">{sel.riesgo_detectado ? 'Se detectó riesgo' : NIVEL[sel.nivel_orientativo]}</span>
          </div>
        )}
      </div>
      <details className="tabla-datos">
        <summary>Ver como tabla</summary>
        <table className="tabla">
          <thead><tr><th scope="col">Fecha</th><th scope="col">CESD-7</th><th scope="col">GAD-7</th><th scope="col">Resultado</th></tr></thead>
          <tbody>
            {[...serie].reverse().map((s) => (
              <tr key={s.id}>
                <td><Link to={`/evaluaciones/${s.id}`}>{fechaLarga(s.fecha)}</Link></td>
                <td>{s.cesd7 ?? '—'}</td>
                <td>{s.gad7 ?? '—'}</td>
                <td>{NIVEL[s.nivel_orientativo]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Barras({ titulo, clase, bandas, conteos, total }) {
  const max = Math.max(1, ...bandas.map((b) => conteos[b.clave]));
  return (
    <div className="barras" role="group" aria-label={titulo}>
      <h5>{titulo}</h5>
      {bandas.map((b) => {
        const n = conteos[b.clave];
        return (
          <div key={b.clave} className="barra-fila" title={`${b.etiqueta}: ${n} de ${total}`}>
            <span className="barra-etiqueta">{b.etiqueta}{b.rango && <small> {b.rango}</small>}</span>
            <span className="barra-pista">
              {n > 0 && <span className={`barra-relleno ${clase}`} style={{ width: `${(n / max) * 100}%` }} />}
            </span>
            <span className="barra-valor">{n}</span>
          </div>
        );
      })}
    </div>
  );
}

function Distribucion({ p }) {
  const totalGad = Object.values(p.distribucion.gad7).reduce((a, b) => a + b, 0);
  const totalCesd = Object.values(p.distribucion.cesd7).reduce((a, b) => a + b, 0);
  return (
    <figure className="grafica distribucion">
      <figcaption><h4>Distribución por nivel</h4></figcaption>
      <Barras titulo="GAD-7 (ansiedad)" clase="serie-gad" total={totalGad} conteos={p.distribucion.gad7}
        bandas={p.bandas_gad7.map((b) => ({ ...b, rango: `${b.min}–${b.max}` }))} />
      <Barras titulo="CESD-7 (síntomas depresivos)" clase="serie-cesd" total={totalCesd} conteos={p.distribucion.cesd7}
        bandas={BANDAS_CESD7.map((b) => ({ ...b, rango: b.clave === 'BAJO_CORTE' ? `0–${p.cortes.cesd7 - 1}` : `${p.cortes.cesd7}–21` }))} />
      <p className="nota">
        Bandas publicadas del GAD-7 (Spitzer et al., 2006). El CESD-7 solo tiene un punto de corte validado en México,
        por eso no se divide en leve, moderado o severo. <Link to="/evaluacion/acerca">Más información</Link>
      </p>
    </figure>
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
      <div className="graficas no-leer">
        <GraficaEvolucion p={panel} />
        <Distribucion p={panel} />
      </div>
    </div>
  );
}
