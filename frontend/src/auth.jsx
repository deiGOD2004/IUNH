import { createContext, useContext, useState } from 'react';
import { api } from './api';

const Ctx = createContext(null);

function leer() {
  try { return JSON.parse(localStorage.getItem('iuhn_sesion')) || null; } catch { return null; }
}

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(leer);
  const guardar = (s) => {
    setSesion(s);
    try { if (s) localStorage.setItem('iuhn_sesion', JSON.stringify(s)); else localStorage.removeItem('iuhn_sesion'); } catch { /* sin almacenamiento */ }
  };
  const valor = {
    usuario: sesion?.usuario || null,
    token: sesion?.token || null,
    entrar: guardar,
    salir: () => guardar(null),
    llamar: (ruta, opts = {}) => api(ruta, { ...opts, token: sesion?.token }),
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
