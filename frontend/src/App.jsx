import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import RegistroPaciente from './pages/RegistroPaciente.jsx';
import RegistroEspecialista from './pages/RegistroEspecialista.jsx';
import Evaluacion from './pages/Evaluacion.jsx';
import Resultado from './pages/Resultado.jsx';
import Reservar from './pages/Reservar.jsx';
import MisCitas from './pages/MisCitas.jsx';
import PanelEspecialista from './pages/PanelEspecialista.jsx';
import PanelAdmin from './pages/PanelAdmin.jsx';
import InicioPaciente from './pages/InicioPaciente.jsx';

const INICIO = { PACIENTE: '/paciente', ESPECIALISTA: '/especialista', ADMINISTRADOR: '/admin' };

function Protegida({ rol, children }) {
  const { usuario, cargando } = useAuth();
  if (cargando) return <p className="nota">Cargando sesión…</p>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (rol && usuario.rol !== rol) return <Navigate to={INICIO[usuario.rol]} replace />;
  return children;
}

export default function App() {
  const { usuario, salir } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <header className="barra">
        <Link to={usuario ? INICIO[usuario.rol] : '/'} className="marca">
          <span className="marca-icono" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 2.9 4.9 6.5 4.7c2.1-.1 4 1 5.5 2.8 1.5-1.8 3.4-2.9 5.5-2.8 3.6.2 5.6 3.9 4.1 7.2C19.5 16.4 12 21 12 21z" /></svg>
          </span>
          IUHN
        </Link>
        <nav>
          {usuario?.rol === 'PACIENTE' && <><Link to="/paciente">Inicio</Link><Link to="/citas">Mis citas</Link></>}
          {usuario ? (
            <button className="enlace" onClick={() => { salir(); nav('/'); }}>Salir ({usuario.nombre.split(' ')[0]})</button>
          ) : (
            <><Link to="/login" data-dir="retroceso" viewTransition>Entrar</Link><Link to="/registro" data-dir="avance" viewTransition>Crear cuenta</Link></>
          )}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={usuario ? <Navigate to={INICIO[usuario.rol]} /> : <Portada />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<RegistroPaciente />} />
          <Route path="/registro/especialista" element={<RegistroEspecialista />} />
          <Route path="/paciente" element={<Protegida rol="PACIENTE"><InicioPaciente /></Protegida>} />
          <Route path="/evaluacion" element={<Protegida rol="PACIENTE"><Evaluacion /></Protegida>} />
          <Route path="/evaluaciones/:id" element={<Protegida rol="PACIENTE"><Resultado /></Protegida>} />
          <Route path="/especialistas/:id/reservar" element={<Protegida rol="PACIENTE"><Reservar /></Protegida>} />
          <Route path="/citas" element={<Protegida rol="PACIENTE"><MisCitas /></Protegida>} />
          <Route path="/especialista" element={<Protegida rol="ESPECIALISTA"><PanelEspecialista /></Protegida>} />
          <Route path="/admin" element={<Protegida rol="ADMINISTRADOR"><PanelAdmin /></Protegida>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  );
}

function Portada() {
  return (
    <section className="portada">
      <div className="portada-halo" aria-hidden="true" />
      <h1>Encuentra un especialista verificado que se ajuste a ti</h1>
      <p className="portada-lead">Contesta una evaluación breve y recibe especialistas ordenados por compatibilidad, con cédula verificada.</p>
      <div className="fila">
        <Link className="boton" to="/registro" data-dir="avance" viewTransition>Empezar como paciente</Link>
        <Link className="boton secundario" to="/registro/especialista" data-dir="avance" viewTransition>Soy especialista</Link>
      </div>
      <ol className="portada-pasos">
        <li><strong>Evalúa cómo te sientes</strong><span>Tres pasos breves, a tu ritmo.</span></li>
        <li><strong>Revisa tus opciones</strong><span>Especialistas verificados con su porcentaje de compatibilidad.</span></li>
        <li><strong>Reserva tu cita</strong><span>Eliges un horario libre y te avisamos por correo.</span></li>
      </ol>
      <p className="nota">IUHN orienta y conecta; no emite diagnósticos. Si estás en crisis, llama a la Línea de la Vida al 800 911 2000 o al 911.</p>
    </section>
  );
}
