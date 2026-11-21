import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { supabase } from './supabase';

const Ctx = createContext(null);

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
    // Limpia la sesión antigua basada en localStorage.
    try { localStorage.removeItem('iuhn_sesion'); } catch { /* sin almacenamiento */ }

    if (!supabase) { setCargando(false); return undefined; }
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

  const entrar = async (correo, contrasena) => {
    if (!supabase) throw new Error('Supabase no está configurado en el frontend');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: correo,
      password: contrasena,
    });
    if (error) {
      const msg = String(error.message || '').toLowerCase();
      if (msg.includes('invalid login credentials')) throw new Error('Correo o contraseña incorrectos');
      if (msg.includes('email not confirmed')) throw new Error('Confirma tu correo antes de iniciar sesión');
      throw new Error('No se pudo iniciar sesión. Intenta de nuevo.');
    }
    return cargarPerfil(data.session.access_token);
  };

  // Se usa después del registro: el backend ya creó la cuenta en Supabase Auth.
  const entrarConSesion = async ({ token: accessToken, refresh_token: refreshToken, usuario: u }) => {
    if (!supabase || !refreshToken) {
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
