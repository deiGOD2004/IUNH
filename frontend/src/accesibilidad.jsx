// Preferencias de accesibilidad: se aplican como atributos data-* en <html>, se guardan en
// localStorage y, si hay sesión, también en el perfil (/api/accesibilidad, migración 009).
// index.html aplica lo guardado antes de que cargue React para evitar destellos.
import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import { useAuth } from './auth.jsx';

export const CLAVE = 'iuhn_accesibilidad';
export const TAMANOS = [100, 115, 130, 150];
export const PREDETERMINADAS = {
  tema: 'auto',
  tamano: 100,
  altoContraste: false,
  dislexia: false,
  reducirMovimiento: false,
  resaltarEnlaces: false,
  cursorGrande: false,
  guiaLectura: false,
  modoCalma: false,
};

// Atributo de <html> que activa cada opción booleana en styles.css.
const ATRIBUTOS = {
  altoContraste: 'data-alto-contraste',
  dislexia: 'data-dislexia',
  reducirMovimiento: 'data-reducir-movimiento',
  resaltarEnlaces: 'data-resaltar-enlaces',
  cursorGrande: 'data-cursor-grande',
  modoCalma: 'data-calma',
};

function normalizar(p) {
  const r = { ...PREDETERMINADAS };
  if (!p || typeof p !== 'object') return r;
  if (['claro', 'oscuro', 'auto'].includes(p.tema)) r.tema = p.tema;
  if (TAMANOS.includes(p.tamano)) r.tamano = p.tamano;
  for (const k of Object.keys(PREDETERMINADAS)) if (typeof PREDETERMINADAS[k] === 'boolean' && typeof p[k] === 'boolean') r[k] = p[k];
  return r;
}

function leerLocal() {
  try { return normalizar(JSON.parse(localStorage.getItem(CLAVE))); } catch { return { ...PREDETERMINADAS }; }
}

function guardarLocal(p) {
  try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacenamiento */ }
}

const prefiereOscuro = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

function aplicar(p) {
  const html = document.documentElement;
  const oscuro = p.tema === 'oscuro' || (p.tema === 'auto' && prefiereOscuro());
  html.dataset.tema = oscuro ? 'oscuro' : 'claro';
  html.style.colorScheme = oscuro ? 'dark' : 'light';
  html.style.fontSize = `${p.tamano}%`;
  for (const [k, attr] of Object.entries(ATRIBUTOS)) {
    if (p[k]) html.setAttribute(attr, ''); else html.removeAttribute(attr);
  }
}

const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const Ctx = createContext(null);

export function AccesibilidadProvider({ children }) {
  const { token, llamar } = useAuth();
  const [prefs, setPrefs] = useState(leerLocal);
  const [estado, setEstado] = useState('');
  const sincronizado = useRef(null); // token con el que ya se leyó el perfil
  const temporizador = useRef(null);

  useEffect(() => { aplicar(prefs); guardarLocal(prefs); }, [prefs]);

  // Modo automático: sigue el tema del sistema en vivo.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq || prefs.tema !== 'auto') return undefined;
    const cambio = () => aplicar(prefs);
    mq.addEventListener('change', cambio);
    return () => mq.removeEventListener('change', cambio);
  }, [prefs]);

  // Al iniciar sesión: si el perfil tiene preferencias, mandan; si no, se suben las locales.
  useEffect(() => {
    if (!token) { sincronizado.current = null; return; }
    if (sincronizado.current === token) return;
    sincronizado.current = token;
    llamar('/accesibilidad').then((remotas) => {
      if (remotas) setPrefs(normalizar(remotas));
      else if (!iguales(leerLocal(), PREDETERMINADAS)) llamar('/accesibilidad', { method: 'PUT', body: leerLocal() }).catch(() => {});
    }).catch(() => {});
  }, [token]);

  const guardarRemoto = useCallback((p) => {
    if (!token) { setEstado('Guardado en este dispositivo.'); return; }
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      llamar('/accesibilidad', { method: 'PUT', body: p })
        .then(() => setEstado('Guardado en tu perfil y en este dispositivo.'))
        .catch(() => setEstado('Guardado en este dispositivo. No se pudo guardar en tu perfil.'));
    }, 400);
  }, [token, llamar]);

  const cambiar = (clave, valor) => {
    const nuevas = { ...prefs, [clave]: valor };
    setPrefs(nuevas);
    guardarRemoto(nuevas);
  };
  const restablecer = () => {
    setPrefs({ ...PREDETERMINADAS });
    guardarRemoto({ ...PREDETERMINADAS });
  };

  return <Ctx.Provider value={{ prefs, cambiar, restablecer, estado }}>{children}</Ctx.Provider>;
}

export const useAccesibilidad = () => useContext(Ctx);
