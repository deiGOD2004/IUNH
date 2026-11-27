import { useEffect, useRef, useState } from 'react';
import Logo from './componentes/Logo.jsx';
import {
  Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate,
} from 'react-router-dom';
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
import BuscarEspecialistas from './pages/BuscarEspecialistas.jsx';
import Blog from './pages/Blog.jsx';
import Articulo from './pages/Articulo.jsx';
import MisArticulos from './pages/MisArticulos.jsx';
import Notificaciones from './pages/Notificaciones.jsx';
import AdminReportes from './pages/AdminReportes.jsx';
import SobreLaEvaluacion from './pages/SobreLaEvaluacion.jsx';
import EvaluacionPaciente from './pages/EvaluacionPaciente.jsx';
import PanelAccesibilidad from './componentes/PanelAccesibilidad.jsx';

const INICIO = { PACIENTE: '/paciente', ESPECIALISTA: '/especialista', ADMINISTRADOR: '/admin' };

function Protegida({ rol, children }) {
  const { usuario, cargando } = useAuth();
  if (cargando) return <p className="nota">Cargando sesión…</p>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (rol && usuario.rol !== rol) return <Navigate to={INICIO[usuario.rol]} replace />;
  return children;
}

// Campana con el número de notificaciones no leídas; se refresca al navegar (sin websockets).
function Campana() {
  const { llamar } = useAuth();
  const { pathname } = useLocation();
  const [total, setTotal] = useState(0);
  useEffect(() => { llamar('/notificaciones/no-leidas').then((r) => setTotal(r.total)).catch(() => {}); }, [pathname]);
  return (
    <NavLink to="/notificaciones" className="campana" aria-label={`Notificaciones: ${total} sin leer`}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3a1.5 1.5 0 0 0-3 0v1.16A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z" /></svg>
      {total > 0 && <span className="contador">{total}</span>}
    </NavLink>
  );
}

export default function App() {
  const { usuario, salir } = useAuth();
  const nav = useNavigate();
  const rol = usuario?.rol;
  const { pathname } = useLocation();
  // Al cambiar de página, el foco va al contenido para que el lector de pantalla lo anuncie.
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    document.getElementById('contenido')?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="barra">
        <Link to={usuario ? INICIO[rol] : '/'} className="marca" aria-label="IUHN, ir al inicio"><Logo /><span>IUHN</span></Link>
        <nav aria-label="Principal">
          {rol === 'PACIENTE' && <><NavLink to="/paciente">Inicio</NavLink><NavLink to="/buscar">Buscar especialistas</NavLink><NavLink to="/citas">Mis citas</NavLink></>}
          {rol === 'ESPECIALISTA' && <><NavLink to="/especialista">Mi panel</NavLink><NavLink to="/especialista/articulos">Mis artículos</NavLink></>}
          {rol === 'ADMINISTRADOR' && <><NavLink to="/admin" end>Panel</NavLink><NavLink to="/admin/reportes">Reportes</NavLink></>}
          <NavLink to="/blog">Blog</NavLink>
          {usuario && <Campana />}
          {usuario ? (
            <button className="enlace" onClick={() => { salir(); nav('/'); }}>Salir ({usuario.nombre.split(' ')[0]})</button>
          ) : (
            <><NavLink to="/login" data-dir="retroceso" viewTransition>Entrar</NavLink><NavLink to="/registro" data-dir="avance" viewTransition>Crear cuenta</NavLink></>
          )}
        </nav>
      </header>
      <main id="contenido" tabIndex={-1}>
        <Routes>
          <Route path="/" element={usuario ? <Navigate to={INICIO[rol]} /> : <Portada />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<RegistroPaciente />} />
          <Route path="/registro/especialista" element={<RegistroEspecialista />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:id" element={<Articulo />} />
          <Route path="/evaluacion/acerca" element={<SobreLaEvaluacion />} />
          <Route path="/notificaciones" element={<Protegida><Notificaciones /></Protegida>} />
          <Route path="/paciente" element={<Protegida rol="PACIENTE"><InicioPaciente /></Protegida>} />
          <Route path="/evaluacion" element={<Protegida rol="PACIENTE"><Evaluacion /></Protegida>} />
          <Route path="/evaluaciones/:id" element={<Protegida rol="PACIENTE"><Resultado /></Protegida>} />
          <Route path="/buscar" element={<Protegida rol="PACIENTE"><BuscarEspecialistas /></Protegida>} />
          <Route path="/especialistas/:id/reservar" element={<Protegida rol="PACIENTE"><Reservar /></Protegida>} />
          <Route path="/citas" element={<Protegida rol="PACIENTE"><MisCitas /></Protegida>} />
          <Route path="/especialista" element={<Protegida rol="ESPECIALISTA"><PanelEspecialista /></Protegida>} />
          <Route path="/especialista/articulos" element={<Protegida rol="ESPECIALISTA"><MisArticulos /></Protegida>} />
          <Route path="/especialista/evaluaciones/:id" element={<Protegida rol="ESPECIALISTA"><EvaluacionPaciente /></Protegida>} />
          <Route path="/admin" element={<Protegida rol="ADMINISTRADOR"><PanelAdmin /></Protegida>} />
          <Route path="/admin/reportes" element={<Protegida rol="ADMINISTRADOR"><AdminReportes /></Protegida>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <footer className="pie">
        IUHN orienta y conecta; no diagnostica. En crisis: Línea de la Vida <strong>800 911 2000</strong> o <strong>911</strong>.
      </footer>
      <PanelAccesibilidad />
    </>
  );
}

function Portada() {
  return (
    <section className="portada">
      <div className="portada-halo" aria-hidden="true" />
      <h1>Encuentra un especialista verificado que se ajuste a ti</h1>
      <p className="portada-lead">Contesta una evaluación breve de tres pasos y recibe especialistas verificados con horarios disponibles.</p>
      <div className="fila">
        <Link className="boton" to="/registro" data-dir="avance" viewTransition>Empezar como paciente</Link>
        <Link className="boton secundario" to="/registro/especialista" data-dir="avance" viewTransition>Soy especialista</Link>
      </div>
      <ol className="portada-pasos">
        <li><strong>Evalúa cómo te sientes</strong><span>Tres pasos breves, a tu ritmo.</span></li>
        <li><strong>Revisa tus opciones</strong><span>Especialistas verificados con horarios disponibles.</span></li>
        <li><strong>Reserva tu cita</strong><span>Eliges un horario libre y te avisamos por correo.</span></li>
      </ol>
      <p><Link to="/blog">Lee el blog de salud emocional</Link> · <Link to="/evaluacion/acerca">Conoce la evaluación</Link></p>
      <p className="nota">IUHN no emite diagnósticos. Si estás en crisis llama a la Línea de la Vida 800 911 2000 o al 911.</p>
    </section>
  );
}
