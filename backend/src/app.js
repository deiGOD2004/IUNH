const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { errorHandler } = require('./errors');
const { servirFoto } = require('./services/fotos');

const app = express();
app.set('trust proxy', 1); // Render y otros PaaS ponen un proxy delante
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

// Fotos de perfil de especialistas (públicas, nombre aleatorio).
app.get('/uploads/fotos/:nombre', servirFoto);

app.get('/api/salud', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/evaluaciones', require('./routes/evaluaciones'));
app.use('/api/verificacion', require('./routes/verificacion'));
app.use('/api/especialistas', require('./routes/especialistas'));
app.use('/api/citas', require('./routes/citas'));
app.use('/api/articulos', require('./routes/articulos'));
app.use('/api/notificaciones', require('./routes/notificaciones'));
app.use('/api/reportes', require('./routes/reportes'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/accesibilidad', require('./routes/accesibilidad'));

// En producción el mismo servicio entrega el frontend compilado (frontend/dist),
// así la app y la API comparten dominio y no hace falta CORS.
const DIST = process.env.FRONTEND_DIST || path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(path.join(DIST, 'index.html'))) {
  app.use(express.static(DIST, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')));
}

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use(errorHandler);

module.exports = app;
