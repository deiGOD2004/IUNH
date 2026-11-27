// Tarjeta de especialista para la búsqueda y las recomendaciones. Sin porcentaje de
// compatibilidad: muestra lo que explica el orden (modalidad y disponibilidad).
import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';
import Prueba from './Prueba.jsx';
import { MODALIDAD, dinero, fecha } from '../api';

export default function TarjetaEspecialista({ e }) {
  return (
    <article className="tarjeta especialista">
      <Avatar nombre={e.nombre} foto={e.foto_url} />
      <h4>{e.posicion}. {e.nombre} <Prueba si={e.cuenta_prueba} /></h4>
      <p>{MODALIDAD[e.modalidad]} · {dinero(e.tarifa)} {e.tarifa_social && <span className="etiqueta">Tarifa social</span>}</p>
      <p className="disponibilidad">
        {e.proximo_horario ? (
          <>
            <span className="nota">Próximo horario libre</span>
            <strong>{fecha(e.proximo_horario, e.zona_horaria || undefined)}</strong>
            <span className="nota">{e.horarios_libres} {e.horarios_libres === 1 ? 'horario libre' : 'horarios libres'} en 14 días</span>
          </>
        ) : <span className="nota">Sin horarios libres por ahora</span>}
      </p>
      <Link className="boton" to={`/especialistas/${e.especialista_id}/reservar`} state={{ nombre: e.nombre }}>Ver horarios</Link>
    </article>
  );
}
