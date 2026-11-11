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
import BuscarEspecialistas from './pages/BuscarEspecialistas.jsx';

const INICIO = { PACIENTE: '/paciente', ESPECIALISTA: '/especialista', ADMINISTRADOR: '/admin' };

function Protegida({ rol, children }) {
  const { usuario } = useAuth();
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
        <Link to={usuario ? INICIO[usuario.rol] : '/'} className="marca">IUHN</Link>
        <nav>
          {usuario?.rol === 'PACIENTE' && <><Link to="/paciente">Inicio</Link><Link to="/buscar">Buscar especialistas</Link><Link to="/citas">Mis citas</Link></>}
          {usuario ? (
            <button className="enlace" onClick={() => { salir(); nav('/'); }}>Salir ({usuario.nombre.split(' ')[0]})</button>
          ) : (
            <><Link to="/login">Entrar</Link><Link to="/registro">Crear cuenta</Link></>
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
          <Route path="/buscar" element={<Protegida rol="PACIENTE"><BuscarEspecialistas /></Protegida>} />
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
      <h1>Encuentra un especialista verificado que se ajuste a ti</h1>
      <p>Contesta una evaluación breve de tres pasos y recibe especialistas ordenados por compatibilidad.</p>
      <div className="fila">
        <Link className="boton" to="/registro">Empezar como paciente</Link>
        <Link className="boton secundario" to="/registro/especialista">Soy especialista</Link>
      </div>
      <p className="nota">IUHN no emite diagnósticos. Si estás en crisis llama a la Línea de la Vida 800 911 2000 o al 911.</p>
    </section>
  );
}
