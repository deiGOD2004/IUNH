# Relación de las escalas con el PEE (perfil emocional y económico)

El PEE es la evaluación de 3 pasos que contesta el paciente (CU-02, RF-04 y RF-05). Combina preferencias, dos escalas de tamizaje y un ítem de riesgo.

Documento completo con el fundamento y las reglas de cálculo: [metodologia_calculo_PEE.pdf](../documentos/metodologia_calculo_PEE.pdf) ([docx](../documentos/metodologia_calculo_PEE.docx)).

```mermaid
flowchart TD
    A([Paciente con consentimiento vigente]) --> P1[Paso 1 · Preferencias<br/>modalidad y presupuesto]
    P1 --> P2[Paso 2 · CESD-7 + ítem 9 del PHQ-9]
    P2 -->|ítem 9 > 0| R[[Alerta de urgencia<br/>Línea de la Vida 800 911 2000 y 911]]
    P2 -->|ítem 9 = 0| P3[Paso 3 · GAD-7]
    R --> G[(evaluacion_emocional + respuesta)]
    P3 --> G
    G --> N[Nivel orientativo]
    P1 -. no se califica .-> M[MotorRecomendacion<br/>CU-03 Buscar especialistas]
    N --> M
```

## Paso 1 · Preferencias (dimensión económica y de atención)

Modalidad (en línea, presencial o ambas) y presupuesto máximo opcional. **No se califica.** No se guarda como tabla: se usa en el momento para generar las recomendaciones (tabla `recomendacion`) y luego como filtros en la búsqueda (CU-03).

## Paso 2 · Estado de ánimo

CESD-7 (7 ítems, 0 a 21, corte 9) y el ítem 9 del PHQ-9. Si el ítem 9 es distinto de "Ningún día", la evaluación se interrumpe y se muestra la alerta ([phq9_item9.md](phq9_item9.md)).

## Paso 3 · Ansiedad

GAD-7 (7 ítems, 0 a 21, corte 10, banda leve de 5 a 9). Ver [gad7.md](gad7.md).

## Cómo se obtiene el nivel orientativo (no es diagnóstico)

Regla de `nivelOrientativo()` en `backend/src/services/escalas.js`:

| Nivel | Regla |
|---|---|
| Se recomienda buscar apoyo | Ítem de riesgo positivo, **o** CESD-7 ≥ 9, **o** GAD-7 ≥ 10 |
| Síntomas leves | GAD-7 de 5 a 9 (y nada de lo anterior) |
| Sin síntomas relevantes | Ninguna de las anteriores |

## Qué se guarda

| Tabla | Contenido |
|---|---|
| `evaluacion_emocional` | Paciente, fecha (UTC), `puntaje_cesd7`, `puntaje_gad7` (nulo si se interrumpió), `riesgo_detectado`, `nivel_orientativo` |
| `respuesta` | Una fila por ítem contestado: escala (`CESD7`, `PHQ9_I9`, `GAD7`), número de ítem y valor (0 a 3). 15 filas en una evaluación completa, 8 si se interrumpió |
| `recomendacion` | Especialistas verificados ordenados con las preferencias del paso 1 (modalidad, disponibilidad, tarifa social y tarifa) |

Solo el paciente y el especialista con quien tiene una cita activa pueden consultar las respuestas (RNF-10). Sin consentimiento vigente no se guarda ninguna evaluación.
