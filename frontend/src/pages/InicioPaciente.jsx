import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import PanelEvaluaciones from '../componentes/PanelEvaluaciones.jsx';
import LeerEnVozAlta from '../componentes/LeerEnVozAlta.jsx';

export default function InicioPaciente() {
  const { llamar, usuario } = useAuth();
  const [panel, setPanel] = useState(null);
  const [errorPanel, setErrorPanel] = useState('');
  const lectura = useRef(null);
  useEffect(() => {
    llamar('/evaluaciones/mias/panel').then(setPanel).catch((e) => setErrorPanel(e.message));
  }, []);
  return (
    <section>
      <div className="fila entre encabezado-inicio">
        <h2>Hola, {usuario.nombre.split(' ')[0]}</h2>
        <div className="fila">
          <Link className="boton" to="/evaluacion">Nueva evaluación</Link>
          <Link className="boton secundario" to="/buscar">Buscar especialistas</Link>
        </div>
      </div>
      <div className="fila entre">
        <h3>Mis evaluaciones</h3>
        {panel?.total > 0 && <LeerEnVozAlta objetivo={lectura} etiqueta="Escuchar resultados" />}
      </div>
      {errorPanel && <p className="error" role="alert">{errorPanel}</p>}
      {!panel && !errorPanel && <p className="nota" aria-live="polite">Cargando tus evaluaciones…</p>}
      {panel && <div ref={lectura}><PanelEvaluaciones panel={panel} /></div>}
    </section>
  );
}
