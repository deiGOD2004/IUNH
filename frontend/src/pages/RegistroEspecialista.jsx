import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { AuthLayout, Campo, CampoContrasena } from '../components/auth.jsx';

export default function RegistroEspecialista() {
  const { entrarConSesion } = useAuth();
  const nav = useNavigate();
  
  const [enfoques, setEnfoques] = useState([]);
  const [cargandoEnfoques, setCargandoEnfoques] = useState(true);
  const [errorEnfoques, setErrorEnfoques] = useState('');
  
  const [f, setF] = useState({ 
    nombre: '', 
    correo: '', 
    contrasena: '', 
    cedula_profesional: '', 
    modalidad: 'EN_LINEA', 
    tarifa: '', 
    tarifa_social: false, 
    enfoques: [] 
  });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => { 
    api('/especialistas/enfoques')
      .then((data) => {
        console.log('✅ Enfoques recibidos del backend:', data);
        setEnfoques(data);
      })
      .catch((err) => {
        console.error('❌ Error cargando enfoques:', err);
        setErrorEnfoques('No se pudieron cargar los enfoques. Revisa la consola del navegador (F12).');
      })
      .finally(() => {
        setCargandoEnfoques(false);
      });
  }, []);

  const set = (k) => (e) => setF({ 
    ...f, 
    [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value 
  });
  
  const toggle = (id) => setF({ 
    ...f, 
    enfoques: f.enfoques.includes(id) ? f.enfoques.filter((x) => x !== id) : [...f.enfoques, id] 
  });
  
  const enviar = async (e) => {
    e.preventDefault(); 
    setError(''); 
    setEnviando(true);
    try {
      const s = await api('/auth/registro/especialista', { 
        method: 'POST', 
        body: { ...f, tarifa: Number(f.tarifa) } 
      });
      await entrarConSesion(s); 
      nav('/especialista');
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  return (
    <AuthLayout
      titulo="Registro de especialista"
      subtitulo="Tu perfil se publica cuando un administrador verifica tu cédula profesional."
      pie={<>
        <span>¿Buscas atención? <Link to="/registro" data-dir="retroceso" viewTransition>Crear cuenta de paciente</Link></span>
        <span>¿Ya tienes cuenta? <Link to="/login" data-dir="retroceso" viewTransition>Inicia sesión</Link></span>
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
          <h3>Perfil profesional</h3>
          <Campo id="cedula" etiqueta="Cédula profesional" ayuda="De 7 u 8 dígitos.">
            <input id="cedula" inputMode="numeric" required pattern="\d{7,8}" value={f.cedula_profesional}
              onChange={set('cedula_profesional')} />
          </Campo>
          <div className="auth-fila">
            <Campo id="modalidad" etiqueta="Modalidad de atención">
              <select id="modalidad" value={f.modalidad} onChange={set('modalidad')}>
                <option value="EN_LINEA">En línea</option>
                <option value="PRESENCIAL">Presencial</option>
                <option value="AMBAS">En línea y presencial</option>
              </select>
            </Campo>
            <Campo id="tarifa" etiqueta="Tarifa por sesión (MXN)">
              <input id="tarifa" type="number" min="0" required value={f.tarifa} onChange={set('tarifa')} />
            </Campo>
          </div>
          <label className="auth-check">
            <input type="checkbox" checked={f.tarifa_social} onChange={set('tarifa_social')} />
            <span>Ofrezco tarifa social o pro-bono</span>
          </label>
        </div>

        <fieldset className="auth-enfoques">
          <legend>Enfoques terapéuticos</legend>
          <p className="auth-ayuda">Elige al menos uno.</p>
          
          {cargandoEnfoques ? (
            <p>Cargando enfoques...</p>
          ) : errorEnfoques ? (
            <p className="auth-error" style={{ color: 'red', fontSize: '0.9em' }}>{errorEnfoques}</p>
          ) : (
            <div className="auth-chips">
              {enfoques.map((e) => {
                const sel = f.enfoques.includes(e.id);
                return (
                  <label key={e.id} className={`auth-chip${sel ? ' sel' : ''}`}>
                    <input type="checkbox" checked={sel} onChange={() => toggle(e.id)} />
                    {e.nombre}
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-boton" disabled={enviando || f.enfoques.length === 0}>
          {enviando ? 'Enviando registro…' : 'Registrarme'}
        </button>
      </form>
    </AuthLayout>
  );
}