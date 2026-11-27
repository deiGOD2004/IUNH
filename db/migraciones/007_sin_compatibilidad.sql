-- 007 · Se quita el porcentaje de compatibilidad: las recomendaciones conservan su posición,
-- que ahora se ordena por modalidad y disponibilidad (ver motorRecomendacion.js).
-- La columna solo servía para mostrar el porcentaje al paciente.
ALTER TABLE "recomendacion" DROP COLUMN "compatibilidad_pct";
