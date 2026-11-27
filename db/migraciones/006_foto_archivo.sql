-- Despliegue: las fotos de perfil se guardan en la BD (el disco de Render es efímero).
-- especialista.foto_url conserva la ruta pública /uploads/fotos/<nombre>.
CREATE TABLE foto_archivo (
  "nombre" varchar(60) PRIMARY KEY,
  "tipo" varchar(20) NOT NULL,
  "datos" bytea NOT NULL,
  "fecha_subida" timestamp NOT NULL DEFAULT now()
);
