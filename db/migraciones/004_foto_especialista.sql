-- Mejora 4: foto de perfil del especialista (ruta servida en /uploads/fotos).
ALTER TABLE especialista ADD COLUMN foto_url varchar(500) NULL;
