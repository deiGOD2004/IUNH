import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import { AccesibilidadProvider } from './accesibilidad.jsx';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AccesibilidadProvider>
          <App />
        </AccesibilidadProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
