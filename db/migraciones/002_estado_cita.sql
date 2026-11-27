-- Mejora 1: la cita recién reservada queda "Por confirmar" (antes PENDIENTE).
-- Solo cambia estado_cita_t; estado_verificacion_t conserva PENDIENTE.
ALTER TYPE estado_cita_t RENAME VALUE 'PENDIENTE' TO 'POR_CONFIRMAR';
