import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { supabase } from './supabase';

const Ctx = createContext(null);

function guardarLocal(token) {
  try {
    if (token) localStorage.setItem('iuhn_sesion', JSON.stringify({ token }));
    else localStorage.removeItem('iuhn_sesion');
  } catch { /* sin almacenamiento */ }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [token, setToken] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cargarPerfil = async (accessToken) => {
    const u = await api('/auth/yo', { token: accessToken });
    setUsuario(u);
    setToken(accessToken);
    return u;
  };

  useEffect(() => {
    if (!supabase) {
      // Sin Supabase (desarrollo con AUTH_PROVIDER=local): el token del backend se guarda en localStorage.
      let guardado = null;
      try { guardado = JSON.parse(localStorage.getItem('iuhn_sesion'))?.token || null; } catch { /* sin almacenamiento */ }
      if (guardado) cargarPerfil(guardado).catch(() => guardarLocal(null)).finally(() => setCargando(false));
      else setCargando(false);
      return undefined;
    }
    // Con Supabase la sesión la guarda su cliente; se borra la sesión antigua.
    try { localStorage.removeItem('iuhn_sesion'); } catch { /* sin almacenamiento */ }
    let activo = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!activo) return;
      if (data.session) {
        cargarPerfil(data.session.access_token).catch(() => supabase.auth.signOut());
      }
      setCargando(false);
    });

    // Supabase refresca el token automáticamente; aquí solo sincronizamos el perfil.
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, sesion) => {
      if (!activo) return;
      if (sesion) {
        cargarPerfil(sesion.access_token).catch(() => supabase.auth.signOut());
      } else {
        setUsuario(null);
        setToken(null);
      }
    });

    return () => {
      activo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // El login pasa por el backend: valida con Supabase Auth (o el modo local) y
  // comprueba que la cuenta exista y esté ACTIVA antes de abrir la sesión.
  const entrar = async (correo, contrasena) => {
    const s = await api('/auth/login', { method: 'POST', body: { correo, contrasena } });
    return entrarConSesion(s);
  };

  // Se usa después del registro: el backend ya creó la cuenta en Supabase Auth.
  const entrarConSesion = async ({ token: accessToken, refresh_token: refreshToken, usuario: u }) => {
    if (!supabase || !refreshToken) {
      guardarLocal(accessToken);
      setUsuario(u);
      setToken(accessToken);
      return u;
    }
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw new Error('No se pudo iniciar la sesión');
    return cargarPerfil(accessToken);
  };

  const salir = async () => {
    if (supabase) await supabase.auth.signOut();
    guardarLocal(null);
    setUsuario(null);
    setToken(null);
  };

  const llamar = async (ruta, opts = {}) => {
    let t = token;
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      t = data.session?.access_token || t;
    }
    try {
      return await api(ruta, { ...opts, token: t });
    } catch (err) {
      if (err.status === 401) await salir();
      throw err;
    }
  };

  const valor = {
    usuario, token, cargando, entrar, entrarConSesion, salir, llamar,
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
