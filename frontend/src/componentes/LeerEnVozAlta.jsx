// Lectura en voz alta con la Web Speech API (voz en español de México si existe).
// Lee el texto visible del elemento referido por `objetivo`, sin incluir botones.
import { useEffect, useState } from 'react';

const disponible = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

function vozEspanol() {
  const voces = window.speechSynthesis.getVoices();
  return voces.find((v) => v.lang === 'es-MX') || voces.find((v) => v.lang?.startsWith('es')) || null;
}

function textoDe(el) {
  const copia = el.cloneNode(true);
  copia.querySelectorAll('button, svg, [aria-hidden="true"], .no-leer, details').forEach((n) => n.remove());
  // Lo que tiene una etiqueta accesible se lee como la etiqueta (por ejemplo, "bajó 3 puntos").
  copia.querySelectorAll('span[aria-label]').forEach((n) => { n.textContent = ` ${n.getAttribute('aria-label')} `; });
  // Separa bloques para que la voz haga pausas.
  copia.querySelectorAll('h1, h2, h3, h4, h5, p, li, div').forEach((n) => n.append('. '));
  return copia.innerText || copia.textContent || '';
}

export default function LeerEnVozAlta({ objetivo, etiqueta = 'Escuchar' }) {
  const [leyendo, setLeyendo] = useState(false);
  useEffect(() => () => { if (disponible()) window.speechSynthesis.cancel(); }, []);
  if (!disponible()) return null;

  const alternar = () => {
    const synth = window.speechSynthesis;
    if (leyendo) { synth.cancel(); setLeyendo(false); return; }
    const el = objetivo?.current;
    if (!el) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(textoDe(el).replace(/\s+/g, ' ').replace(/(\.\s*){2,}/g, '. ').replace(/:\s*\./g, ':').trim());
    u.lang = 'es-MX';
    const voz = vozEspanol();
    if (voz) u.voice = voz;
    u.rate = 0.95;
    u.onend = () => setLeyendo(false);
    u.onerror = () => setLeyendo(false);
    setLeyendo(true);
    synth.speak(u);
  };

  return (
    <button type="button" className="boton secundario leer-voz" onClick={alternar} aria-pressed={leyendo}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3Zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-9v2.1a7 7 0 0 1 0 13.8V21a9 9 0 0 0 0-18Z" />
      </svg>
      {leyendo ? 'Detener lectura' : etiqueta}
    </button>
  );
}
