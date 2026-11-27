import { urlFoto } from '../api';

// Foto redonda del especialista o, si no tiene, un círculo con sus iniciales.
export default function Avatar({ nombre = '', foto, tam = 56 }) {
  const iniciales = nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const estilo = { width: tam, height: tam, fontSize: tam / 2.6 };
  return foto
    ? <img className="avatar" src={urlFoto(foto)} alt={`Foto de ${nombre}`} style={estilo} />
    : <span className="avatar iniciales" style={estilo} aria-hidden="true">{iniciales}</span>;
}
