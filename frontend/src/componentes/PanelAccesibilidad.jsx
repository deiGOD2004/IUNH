// Botón fijo de accesibilidad (visible en todas las páginas, atajo Alt+A) y su panel:
// tema (claro, oscuro o automático) y tamaño de letra.
// El panel es un <dialog> modal: atrapa el foco, se cierra con Esc y devuelve el foco al botón.
import { useEffect, useRef, useState } from 'react';
import {
  TAMANO_MAX, TAMANO_MIN, TAMANO_PASO, useAccesibilidad,
} from '../accesibilidad.jsx';

const TEMAS = [['claro', 'Claro'], ['oscuro', 'Oscuro'], ['auto', 'Automático']];
function IconoAccesibilidad() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
      <circle cx="12" cy="4" r="2" fill="currentColor" />
      <path fill="currentColor" d="M20.5 7.6c-.2-.6-.8-.9-1.4-.7-2.3.7-4.6 1-7.1 1s-4.8-.3-7.1-1c-.6-.2-1.2.1-1.4.7-.2.6.1 1.2.7 1.4 1.8.6 3.7.9 5.6 1v3.1l-1.9 6.4c-.2.6.2 1.2.8 1.4.6.2 1.2-.2 1.4-.8L12 15.6l1.9 4.5c.2.6.8.9 1.4.8.6-.2 1-.8.8-1.4L14.2 13v-3c1.9-.1 3.8-.4 5.6-1 .6-.2.9-.8.7-1.4Z" />
    </svg>
  );
}

export default function PanelAccesibilidad() {
  const { prefs, cambiar, restablecer, estado } = useAccesibilidad();
  const dialogo = useRef(null);
  const [abierto, setAbierto] = useState(false);

  const abrir = () => { if (!dialogo.current.open) dialogo.current.showModal(); setAbierto(true); };
  const cerrar = () => dialogo.current.close();

  // Atajo Alt+A (se usa e.code para que funcione también con Option+A en Mac).
  useEffect(() => {
    const tecla = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyA') {
        e.preventDefault();
        if (dialogo.current.open) cerrar(); else abrir();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  return (
    <>
      <button
        type="button"
        className="boton-accesibilidad"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls="panel-accesibilidad"
        aria-keyshortcuts="Alt+A"
        title="Accesibilidad (Alt+A)"
      >
        <IconoAccesibilidad />
        <span className="solo-lector">Opciones de accesibilidad</span>
      </button>

      <dialog
        id="panel-accesibilidad"
        ref={dialogo}
        className="panel-accesibilidad"
        aria-labelledby="titulo-accesibilidad"
        onClose={() => setAbierto(false)}
        onClick={(e) => { if (e.target === dialogo.current) cerrar(); }}
      >
        <div className="panel-contenido">
          <div className="fila entre">
            <h2 id="titulo-accesibilidad">Accesibilidad</h2>
            <button type="button" className="boton secundario" onClick={cerrar}>Cerrar</button>
          </div>
          <p className="nota">Abre este panel en cualquier página con <kbd>Alt</kbd> + <kbd>A</kbd>.</p>

          <fieldset className="grupo-opciones">
            <legend>Tema</legend>
            <div className="segmentado">
              {TEMAS.map(([v, t]) => (
                <label key={v} className={prefs.tema === v ? 'sel' : ''}>
                  <input type="radio" name="tema" value={v} checked={prefs.tema === v} onChange={() => cambiar('tema', v)} />
                  {t}
                </label>
              ))}
            </div>
            {prefs.tema === 'auto' && <p className="nota">Sigue el modo claro u oscuro de tu sistema.</p>}
          </fieldset>

          <fieldset className="grupo-opciones">
            <legend>Tamaño de letra</legend>
            <div className="deslizador">
              <span aria-hidden="true" className="deslizador-min">A</span>
              <input
                type="range"
                id="tamano-letra"
                aria-label="Tamaño de letra"
                min={TAMANO_MIN}
                max={TAMANO_MAX}
                step={TAMANO_PASO}
                value={prefs.tamano}
                aria-valuetext={`${prefs.tamano} %`}
                onChange={(e) => cambiar('tamano', Number(e.target.value))}
              />
              <span aria-hidden="true" className="deslizador-max">A</span>
              <output htmlFor="tamano-letra" className="deslizador-valor">{prefs.tamano} %</output>
            </div>
            <p className="nota">De {TAMANO_MIN} % a {TAMANO_MAX} %. Usa las flechas del teclado para ajustarlo.</p>
          </fieldset>

          <p className="nota">Lectura en voz alta: usa el botón <strong>Escuchar</strong> en los artículos del blog y en los resultados de tus evaluaciones.</p>

          <div className="fila entre">
            <button type="button" className="boton secundario" onClick={restablecer}>Restablecer</button>
            <p className="nota" role="status" aria-live="polite">{estado}</p>
          </div>
        </div>
      </dialog>

    </>
  );
}
