import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';

export default function RegistroEspecialista() {
  const { entrar } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ nombre: '', correo: '', contrasena: '', cedula_profesional: '', modalidad: 'EN_LINEA', tarifa: '', tarifa_social: false });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const enviar = async (e) => {
    e.preventDefault(); setError('');
    try {
      const s = await api('/auth/registro/especialista', { method: 'POST', body: { ...f, tarifa: Number(f.tarifa) } });
      entrar(s); nav('/especialista');
    } catch (err) { setError(err.message); }
  };
  return (
    <form className="tarjeta angosta" onSubmit={enviar}>
      <h2>Registro de especialista</h2>
      <label>Nombre completo<input autoComplete="name" required value={f.nombre} onChange={set('nombre')} /></label>
      <label>Correo<input type="email" autoComplete="email" required value={f.correo} onChange={set('correo')} /></label>
      <label>Contraseña<input type="password" autoComplete="new-password" minLength={8} required value={f.contrasena} onChange={set('contrasena')} /></label>
      <label>Cédula profesional<input required pattern="\d{7,8}" value={f.cedula_profesional} onChange={set('cedula_profesional')} /></label>
      <label>Modalidad
        <select value={f.modalidad} onChange={set('modalidad')}>
          <option value="EN_LINEA">En línea</option><option value="PRESENCIAL">Presencial</option><option value="AMBAS">Ambas</option>
        </select>
      </label>
      <label>Tarifa por sesión (MXN)<input type="number" min="0" required value={f.tarifa} onChange={set('tarifa')} /></label>
      <label className="check"><input type="checkbox" checked={f.tarifa_social} onChange={set('tarifa_social')} />Ofrezco tarifa social o pro-bono</label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton">Registrarme</button>
      <p className="nota">Tu perfil será visible cuando un administrador verifique tu cédula.</p>
    </form>
  );
}
