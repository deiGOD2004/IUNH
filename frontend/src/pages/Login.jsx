import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';

const INICIO = { PACIENTE: '/paciente', ESPECIALISTA: '/especialista', ADMINISTRADOR: '/admin' };

export default function Login() {
  const { entrar } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ correo: '', contrasena: '' });
  const [error, setError] = useState('');
  const enviar = async (e) => {
    e.preventDefault(); setError('');
    try {
      const s = await api('/auth/login', { method: 'POST', body: f });
      entrar(s); nav(INICIO[s.usuario.rol]);
    } catch (err) { setError(err.message); }
  };
  return (
    <form className="tarjeta angosta" onSubmit={enviar} aria-describedby={error ? 'error-login' : undefined}>
      <h2>Iniciar sesión</h2>
      <label>Correo<input type="email" autoComplete="email" required aria-invalid={Boolean(error)} aria-describedby={error ? 'error-login' : undefined} value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} /></label>
      <label>Contraseña<input type="password" autoComplete="current-password" required aria-invalid={Boolean(error)} aria-describedby={error ? 'error-login' : undefined} value={f.contrasena} onChange={(e) => setF({ ...f, contrasena: e.target.value })} /></label>
      {error && <p className="error" role="alert" id="error-login">{error}</p>}
      <button className="boton">Entrar</button>
      <p className="nota">¿No tienes cuenta? <Link to="/registro">Regístrate</Link></p>
    </form>
  );
}
