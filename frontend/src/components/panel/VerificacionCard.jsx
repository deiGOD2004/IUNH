import { VERIFICACION } from './textos.js';

export default function VerificacionCard({ perfil, pendiente, rechazada, sol, setSol, onEnviar }) {
  const estado = perfil.estado_verificacion;
  return (
    <section className={`panel-card panel-card--verif-${estado}`}>
      <div className="panel-card-titulo">
        <span className="panel-icono" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        </span>
        <h3>Verificación de cédula</h3>
      </div>
      <p className="nota">
        Cédula {perfil.cedula_profesional} · <span className={`estado ${estado}`}>{VERIFICACION[estado]}</span>
      </p>

      {estado !== 'VERIFICADO' && !pendiente && (
        <form className="panel-form" onSubmit={onEnviar}>
          <label>Método de verificación
            <select value={sol.metodo} onChange={(e) => setSol({ ...sol, metodo: e.target.value })}>
              <option value="CODIGO_QR">Código QR de la cédula electrónica</option>
              <option value="CONSULTA_SEP">Consulta en el Registro Nacional de Profesionistas</option>
              <option value="MANUAL">Revisión manual de documento</option>
            </select>
          </label>
          {sol.metodo !== 'CONSULTA_SEP' && (
            <label>Liga al documento o imagen
              <input type="url" required value={sol.documento_url} onChange={(e) => setSol({ ...sol, documento_url: e.target.value })} />
            </label>
          )}
          <button className="boton">Enviar solicitud</button>
        </form>
      )}

      {pendiente && <p className="nota">Tu solicitud está en revisión. Te avisaremos cuando un administrador la resuelva.</p>}
      {rechazada && <p className="error">Rechazada: {rechazada.observaciones}</p>}
    </section>
  );
}
