const express = require('express');
const cors = require('cors');
const { errorHandler } = require('./errors');
const { DIR_FOTOS } = require('./services/fotos');

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

// Fotos de perfil de especialistas (públicas, nombre aleatorio).
app.use('/uploads/fotos', express.static(DIR_FOTOS, { fallthrough: false, maxAge: '1d' }));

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

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use(errorHandler);

module.exports = app;
