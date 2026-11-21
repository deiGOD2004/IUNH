import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { AuthLayout, Campo, CampoContrasena } from '../components/auth.jsx';

const INICIO = { PACIENTE: '/paciente', ESPECIALISTA: '/especialista', ADMINISTRADOR: '/admin' };

export default function Login() {
  const { entrar } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ correo: '', contrasena: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e) => {
    e.preventDefault(); setError(''); setEnviando(true);
    try {
      const u = await entrar(f.correo, f.contrasena);
      nav(INICIO[u.rol]);
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };
  return (
    <AuthLayout
      titulo="Iniciar sesión"
      subtitulo="Ingresa para ver tus especialistas, citas y evaluaciones."
      pie={<>¿Aún no tienes cuenta? <Link to="/registro" data-dir="avance" viewTransition>Crear cuenta</Link></>}
    >
      <form className="auth-form" onSubmit={enviar}>
        <Campo id="correo" etiqueta="Correo electrónico">
          <input id="correo" type="email" autoComplete="email" required value={f.correo}
            onChange={(e) => setF({ ...f, correo: e.target.value })} />
        </Campo>
        <CampoContrasena id="contrasena" etiqueta="Contraseña" autoComplete="current-password" required
          value={f.contrasena} onChange={(e) => setF({ ...f, contrasena: e.target.value })} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-boton" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Iniciar sesión'}
        </button>
      </form>
    </AuthLayout>
  );
}
