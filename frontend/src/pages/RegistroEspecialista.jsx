import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';

export default function RegistroEspecialista() {
  const { entrar } = useAuth();
  const nav = useNavigate();
  const [enfoques, setEnfoques] = useState([]);
  const [f, setF] = useState({ nombre: '', correo: '', contrasena: '', cedula_profesional: '', modalidad: 'EN_LINEA', direccion: '', tarifa: '', tarifa_social: false, enfoques: [] });
  const [error, setError] = useState('');
  useEffect(() => { api('/especialistas/enfoques').then(setEnfoques); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const toggle = (id) => setF({ ...f, enfoques: f.enfoques.includes(id) ? f.enfoques.filter((x) => x !== id) : [...f.enfoques, id] });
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
      <label>Nombre completo<input required value={f.nombre} onChange={set('nombre')} /></label>
      <label>Correo<input type="email" required value={f.correo} onChange={set('correo')} /></label>
      <label>Contraseña<input type="password" minLength={8} required value={f.contrasena} onChange={set('contrasena')} /></label>
      <label>Cédula profesional<input required pattern="\d{7,8}" value={f.cedula_profesional} onChange={set('cedula_profesional')} /></label>
      <label>Modalidad
        <select value={f.modalidad} onChange={set('modalidad')}>
          <option value="EN_LINEA">En línea</option><option value="PRESENCIAL">Presencial</option><option value="AMBAS">Ambas</option>
        </select>
      </label>
      {f.modalidad !== 'EN_LINEA' && <label>Dirección del consultorio<input required value={f.direccion} onChange={set('direccion')} /></label>}
      <label>Tarifa por sesión (MXN)<input type="number" min="0" required value={f.tarifa} onChange={set('tarifa')} /></label>
      <label className="check"><input type="checkbox" checked={f.tarifa_social} onChange={set('tarifa_social')} />Ofrezco tarifa social o pro-bono</label>
      <fieldset><legend>Enfoques</legend>
        {enfoques.map((e) => <label key={e.id} className="check"><input type="checkbox" checked={f.enfoques.includes(e.id)} onChange={() => toggle(e.id)} />{e.nombre}</label>)}
      </fieldset>
      {error && <p className="error">{error}</p>}
      <button className="boton">Registrarme</button>
      <p className="nota">Tu perfil será visible cuando un administrador verifique tu cédula.</p>
    </form>
  );
}
