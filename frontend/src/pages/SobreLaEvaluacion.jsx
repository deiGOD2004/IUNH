// Página pública: qué escalas usa la evaluación (PEE) y cómo se interpretan.
// Resumen de docs/instrumentos/ (cesd7.md, gad7.md, phq9_item9.md y pee.md).
import { Link } from 'react-router-dom';

const REPO = 'https://github.com/deiGOD2004/IUNH/blob/main/docs/instrumentos';

export default function SobreLaEvaluacion() {
  return (
    <section className="tarjeta lectura">
      <h2>Sobre la evaluación</h2>
      <p>La evaluación de IUHN tiene tres pasos y tarda pocos minutos. Es de <strong>tamizaje orientativo</strong>: no emite diagnósticos ni etiquetas clínicas. La interpretación corresponde al especialista verificado que elijas.</p>
      <table className="tabla">
        <thead><tr><th>Paso</th><th>Contenido</th><th>Calificación</th></tr></thead>
        <tbody>
          <tr><td>1. Preferencias</td><td>Modalidad y presupuesto opcional</td><td>No se califica; primero se muestran quienes atienden en esa modalidad y después se ordenan por disponibilidad</td></tr>
          <tr><td>2. Estado de ánimo</td><td>CESD-7 (7 ítems) + ítem 9 del PHQ-9 (riesgo)</td><td>0 a 21 puntos; 9 o más indica síntomas depresivos clínicamente significativos</td></tr>
          <tr><td>3. Ansiedad</td><td>GAD-7 (7 ítems)</td><td>0 a 21 puntos; 10 o más indica ansiedad probable; 5 a 9, banda leve</td></tr>
        </tbody>
      </table>
      <h3>¿Por qué estas escalas?</h3>
      <ul>
        <li>El <strong>CESD-7</strong> se validó con adultos mexicanos de la ENSANUT 2012, con punto de corte de 9 (Salinas-Rodríguez et al., 2013).</li>
        <li>El <strong>GAD-7</strong> mostró ser confiable y válido en 1,543 adultos mexicanos de la ENCOVID-19 (Gaitán-Rossi et al., 2021; Spitzer et al., 2006).</li>
        <li>El <strong>ítem 9 del PHQ-9</strong> (Kroenke et al., 2001) pregunta por pensamientos de muerte o de hacerse daño. Cualquier respuesta distinta de "Ningún día" detiene la evaluación y muestra las líneas de ayuda.</li>
        <li>Son breves, de uso libre y se aplican sin modificar sus ítems ni sus puntos de corte.</li>
      </ul>
      <h3>¿Qué resultado verás?</h3>
      <p>Uno de tres niveles orientativos: <em>Sin síntomas relevantes</em>, <em>Síntomas leves</em> o <em>Se recomienda buscar apoyo</em>. Tus respuestas solo las ven tú y el especialista con quien tengas una cita activa.</p>
      <p className="aviso">Si estás en crisis, llama a la Línea de la Vida <strong>800 911 2000</strong> o al <strong>911</strong>.</p>
      <p>Documentación completa: <a href={`${REPO}/cesd7.md`}>CESD-7</a> · <a href={`${REPO}/gad7.md`}>GAD-7</a> · <a href={`${REPO}/phq9_item9.md`}>Ítem 9 del PHQ-9</a> · <a href={`${REPO}/pee.md`}>Relación con el PEE</a></p>
      <Link className="boton" to="/evaluacion">Contestar la evaluación</Link>
    </section>
  );
}
