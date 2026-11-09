# Base de datos: de la v1 a la v2

La v1 (`diagramas/base-datos/iuhn_db_1.pdf`) tenía 16 tablas y 9 enums. La v2 (`../db/iuhn_db_v2.dbml`, `../db/schema.sql`) tiene 18 tablas y 10 enums, y es la que usa el sistema.

## Puntos fuertes de la v1 (se conservan)

- Herencia resuelta con una tabla por subtipo (`usuario` → `paciente` / `especialista` / `administrador`).
- `especialista_enfoque` resuelve la relación N:M con enfoques.
- `consentimiento_datos_salud` como tabla con versión y fecha.
- `solicitud_verificacion` guarda el historial y quién revisó.
- `recomendacion` cuelga de la evaluación, no del paciente.

## Cambios aplicados en la v2

| Problema en la v1 | Cambio en la v2 |
|---|---|
| `cita.especialista_id` duplica `horario.especialista_id` y puede contradecirlo | Se quitó; el especialista se obtiene por `horario` |
| Nada impedía reservar dos veces el mismo horario | Índice único parcial `cita(horario_id) WHERE estado <> 'CANCELADA'` |
| Horarios sin validar | `CHECK (fin > inicio)` y `EXCLUDE` para que no se encimen |
| Faltaban unicidades | `respuesta(evaluacion_id, escala_id, numero_item)`, `recomendacion(evaluacion_id, especialista_id)` y `(evaluacion_id, posicion)` |
| Faltaban rangos | `valor` 0–3, `compatibilidad_pct` 0–100, `tarifa ≥ 0`, `reportante_id <> reportado_id` |
| `vigente` sin fecha de revocación | `fecha_revocado`; vigente = sin revocar, y uno solo vigente por paciente |
| `timestamp` sin zona horaria | Todas las fechas son `timestamptz` |
| Un usuario podía ser paciente y especialista | Columna `usuario.rol` y llave foránea compuesta `(usuario_id, rol)` |
| No existía el paso 1 de la evaluación | Tablas `preferencias` y `preferencias_enfoque` |
| `especialista` sin dirección | `direccion`, obligatoria si atiende presencial |
| Estado de verificación solo en el historial | `especialista.estado_verificacion` (estado actual) |
| Artículo sin revisor | `articulo.revisor_id` |
| Ítem 9 del PHQ-9 sin escala | Fila `PHQ9_I9` en el seed de `escala` |

## Diferencias que se corrigieron en el diagrama de clases (v2)

- `EstadoHorario` incluye `BLOQUEADO`.
- `Articulo` usa `EstadoArticulo` (BORRADOR, EN_REVISION, PUBLICADO) en vez de un booleano.
- Nuevas clases `ConsentimientoDatosSalud` y `Enfoque`.
- `Recomendacion` es clase de asociación entre `EvaluacionEmocional` y `Especialista`.
- Se quitó la asociación directa `Especialista – Cita`.
