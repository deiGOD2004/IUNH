// CU-01 Registrarse con consentimiento expreso.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { AuthLayout, Campo, CampoContrasena } from '../components/auth.jsx';

export default function RegistroPaciente() {
  const { entrarConSesion } = useAuth();
  const nav = useNavigate();
  const [aviso, setAviso] = useState(null);
  const [f, setF] = useState({ nombre: '', correo: '', contrasena: '', fecha_nacimiento: '', acepta_consentimiento: false });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { api('/auth/aviso-privacidad').then(setAviso).catch(() => {}); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const enviar = async (e) => {
    e.preventDefault(); setError(''); setEnviando(true);
    try {
      const s = await api('/auth/registro/paciente', { method: 'POST', body: f });
      await entrarConSesion(s); nav('/evaluacion');
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };
  return (
    <AuthLayout
      titulo="Crear cuenta de paciente"
      subtitulo="Solo te pedimos lo necesario para empezar tu evaluación."
      pie={<>
        <span>¿Ya tienes cuenta? <Link to="/login" data-dir="retroceso" viewTransition>Inicia sesión</Link></span>
        <span>¿Eres psicólogo(a)? <Link to="/registro/especialista" data-dir="avance" viewTransition>Regístrate como especialista</Link></span>
      </>}
    >
      <form className="auth-form" onSubmit={enviar}>
        <div className="auth-bloque">
          <h3>Tu cuenta</h3>
          <Campo id="nombre" etiqueta="Nombre completo">
            <input id="nombre" autoComplete="name" required value={f.nombre} onChange={set('nombre')} />
          </Campo>
          <Campo id="correo" etiqueta="Correo electrónico">
            <input id="correo" type="email" autoComplete="email" required value={f.correo} onChange={set('correo')} />
          </Campo>
          <CampoContrasena id="contrasena" etiqueta="Contraseña" ayuda="Mínimo 8 caracteres."
            autoComplete="new-password" minLength={8} required value={f.contrasena} onChange={set('contrasena')} />
        </div>

        <div className="auth-bloque">
          <h3>Sobre ti</h3>
          <Campo id="nacimiento" etiqueta="Fecha de nacimiento" ayuda="IUHN es para personas mayores de 18 años.">
            <input id="nacimiento" type="date" autoComplete="bday" required value={f.fecha_nacimiento} onChange={set('fecha_nacimiento')} />
          </Campo>
        </div>

        {aviso && (
          <div className="auth-aviso-box">
            <strong>Aviso de privacidad (versión {aviso.version})</strong>
            <p>{aviso.texto}</p>
          </div>
        )}
        <label className="auth-check">
          <input type="checkbox" checked={f.acepta_consentimiento} onChange={set('acepta_consentimiento')} />
          <span>Acepto el tratamiento de mis datos de salud conforme al aviso de privacidad.</span>
        </label>

        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-boton" disabled={!f.acepta_consentimiento || enviando}>
          {enviando ? 'Creando tu cuenta…' : 'Crear mi cuenta'}
        </button>
        {!f.acepta_consentimiento && <p className="auth-ayuda">Acepta el aviso de privacidad para continuar.</p>}
      </form>
    </AuthLayout>
  );
}
