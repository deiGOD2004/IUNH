import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import { AccesibilidadProvider } from './accesibilidad.jsx';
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
