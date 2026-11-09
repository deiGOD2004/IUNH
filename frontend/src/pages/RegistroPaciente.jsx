// CU-01 Registrarse con consentimiento expreso.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';

export default function RegistroPaciente() {
  const { entrar } = useAuth();
  const nav = useNavigate();
  const [aviso, setAviso] = useState(null);
  const [f, setF] = useState({ nombre: '', correo: '', contrasena: '', fecha_nacimiento: '', acepta_consentimiento: false });
  const [error, setError] = useState('');
  useEffect(() => { api('/auth/aviso-privacidad').then(setAviso).catch(() => {}); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const enviar = async (e) => {
    e.preventDefault(); setError('');
    try {
      const s = await api('/auth/registro/paciente', { method: 'POST', body: f });
      entrar(s); nav('/evaluacion');
    } catch (err) { setError(err.message); }
  };
  return (
    <form className="tarjeta angosta" onSubmit={enviar}>
      <h2>Crear cuenta de paciente</h2>
      <label>Nombre completo<input required value={f.nombre} onChange={set('nombre')} /></label>
      <label>Correo<input type="email" required value={f.correo} onChange={set('correo')} /></label>
      <label>Contraseña (mínimo 8 caracteres)<input type="password" minLength={8} required value={f.contrasena} onChange={set('contrasena')} /></label>
      <label>Fecha de nacimiento<input type="date" required value={f.fecha_nacimiento} onChange={set('fecha_nacimiento')} /></label>
      {aviso && <div className="aviso"><strong>Aviso de privacidad v{aviso.version}</strong><p>{aviso.texto}</p></div>}
      <label className="check"><input type="checkbox" checked={f.acepta_consentimiento} onChange={set('acepta_consentimiento')} />
        Acepto el tratamiento de mis datos de salud conforme al aviso de privacidad</label>
      {error && <p className="error">{error}</p>}
      <button className="boton" disabled={!f.acepta_consentimiento}>Crear cuenta</button>
      <p className="nota">¿Eres psicólogo(a)? <Link to="/registro/especialista">Regístrate como especialista</Link></p>
    </form>
  );
}
