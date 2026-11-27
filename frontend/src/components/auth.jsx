import { useState } from 'react';
import './auth.css';

export function AuthLayout({ titulo, subtitulo, pie, children }) {
  return (
    <div className="auth">
      <aside className="auth-marca">
        <div className="auth-logo">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 2.9 4.9 6.5 4.7c2.1-.1 4 1 5.5 2.8 1.5-1.8 3.4-2.9 5.5-2.8 3.6.2 5.6 3.9 4.1 7.2C19.5 16.4 12 21 12 21z" />
          </svg>
          <span>IUHN</span>
        </div>
        <div className="auth-respira" aria-hidden="true"><span /></div>
        <h1>Hola, qué bueno que estés aquí.</h1>
        <p>
          Tómate tu tiempo. Responde una evaluación breve y te mostraremos especialistas
          con cédula verificada que pueden acompañarte, a tu ritmo.
        </p>
        <div className="auth-crisis">
          <strong>¿Estás en crisis?</strong>
          <span>Llama a la Línea de la Vida al 800 911 2000 o al 911. No estás solo.</span>
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-card">
          <header>
            <h2>{titulo}</h2>
            {subtitulo && <p>{subtitulo}</p>}
          </header>
          {children}
          {pie && <footer className="auth-pie">{pie}</footer>}
        </div>
      </section>
    </div>
  );
}

export function Campo({ id, etiqueta, ayuda, children }) {
  return (
    <div className="auth-campo">
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

export function CampoContrasena({ id, etiqueta, ayuda, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda}>
      <div className="auth-input-wrap">
        <input id={id} type={visible ? 'text' : 'password'} {...props} />
        <button
          type="button"
          className="auth-ver"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
    </Campo>
  );
}
