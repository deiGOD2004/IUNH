-- 009 · Preferencias de accesibilidad por usuario (tema, tamaño de letra, alto contraste, etc.).
-- Una fila por usuario; el contenido es JSON validado por la API. No modifica datos existentes.
CREATE TABLE IF NOT EXISTS "preferencia_accesibilidad" (
  "usuario_id" integer PRIMARY KEY REFERENCES "usuario" ("id") ON DELETE CASCADE,
  "preferencias" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "fecha_actualizacion" timestamp NOT NULL DEFAULT now()
);
