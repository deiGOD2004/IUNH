<h1 align="center">IUHN</h1>

<p align="center">
  <strong>Encuentra un especialista en salud mental verificado y compatible contigo, en minutos.</strong>
</p>

<p align="center">
  <a href="https://github.com/deiGOD2004/IUNH/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/deiGOD2004/IUNH/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Node" src="https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <img alt="Pruebas" src="https://img.shields.io/badge/pruebas-11%20pasan-1F6E5E">
</p>

<p align="center">
  <img src="docs/img/cu04_recomendaciones.png" width="760" alt="Resultado orientativo y especialistas recomendados con su porcentaje de compatibilidad">
</p>

IUHN es una plataforma web que orienta a cada persona hacia psicólogos con cédula verificada. El paciente contesta una evaluación breve basada en escalas validadas en población mexicana. Con eso, la plataforma le muestra especialistas ordenados por afinidad clínica, con un porcentaje de compatibilidad explicable, y le permite reservar una cita sin que nadie más pueda ocupar ese horario al mismo tiempo.

> IUHN orienta y conecta; no diagnostica ni sustituye la atención clínica. Si estás en crisis, llama a la **Línea de la Vida 800 911 2000** o al **911**.

---

## Contenido

- [El problema](#el-problema)
- [La idea](#la-idea)
- [Cómo funciona](#cómo-funciona)
- [Beneficios](#beneficios)
- [Arquitectura](#arquitectura)
- [Modelo de datos](#modelo-de-datos)
- [Decisiones de ingeniería](#decisiones-de-ingeniería)
- [Seguridad y privacidad](#seguridad-y-privacidad)
- [Calidad](#calidad)
- [Ejecutar en local](#ejecutar-en-local)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Hoja de ruta](#hoja-de-ruta)
- [Documentación](#documentación)
- [Equipo](#equipo)

---

## El problema

Buscar ayuda psicológica en México es difícil incluso cuando la persona ya decidió hacerlo:

- **Hay pocos profesionales y están concentrados.** El sector público tiene 6.6 psicólogos y 1.1 psiquiatras por cada 100,000 habitantes, y el 34 % de los psiquiatras está en la Ciudad de México (Vázquez, 2024). Los países de ingresos altos superan los 10 psiquiatras por cada 100,000 (OMS, 2021).
- **La información está dispersa.** No hay un lugar donde ver qué especialistas existen, qué enfoque trabaja cada uno, si atienden en línea o cuánto cobran.
- **No se puede comprobar quién es quién.** El paciente no tiene forma sencilla de saber si un perfil tiene cédula profesional real.
- **La decisión recae en quien está peor posicionado para tomarla:** alguien que atraviesa un momento de vulnerabilidad emocional.

La escasez de profesionales no se resuelve con software. El desconocimiento de la oferta, la imposibilidad de verificar credenciales y la falta de orientación personalizada, sí.

## La idea

Un flujo corto que convierte la pregunta *"¿a quién acudo?"* en una lista confiable y ordenada:

| Paso | Qué hace IUHN | Por qué importa |
|---|---|---|
| **1. Orientar** | Evaluación de 3 pasos con CESD-7 (depresión) y GAD-7 (ansiedad), escalas validadas en adultos mexicanos | El paciente entiende su situación con un nivel orientativo, sin etiquetas clínicas |
| **2. Proteger** | Ítem de riesgo (pregunta 9 del PHQ-9) que interrumpe la evaluación y muestra líneas de crisis | Ninguna respuesta de riesgo se queda sin atención inmediata |
| **3. Verificar** | Solo se publican especialistas con cédula validada por código QR, consulta o revisión de un administrador | El 100 % de los perfiles visibles tiene identidad comprobada |
| **4. Recomendar** | Motor de compatibilidad por enfoque y modalidad, con presupuesto como filtro opcional | El paciente ve primero a quien mejor se ajusta y por qué |
| **5. Conectar** | Reserva de cita con bloqueo atómico del horario y aviso por correo | Del "me interesa" a una cita concreta en un solo lugar |

## Cómo funciona

```mermaid
flowchart LR
    A([Paciente]) --> B[Crea su cuenta<br/>y da consentimiento]
    B --> C[Evaluación de 3 pasos]
    C -->|ítem de riesgo positivo| D[[Alerta de urgencia<br/>Línea de la Vida y 911]]
    C -->|sin riesgo| E[Nivel orientativo]
    D --> F
    E --> F[Especialistas recomendados<br/>con % de compatibilidad]
    F --> G[Elige horario]
    G --> H[(Reserva atómica)]
    H --> I[Correo al especialista]
    I --> J([Cita confirmada])

    K([Especialista]) --> L[Se registra con su cédula]
    L --> M[Solicita verificación]
    M --> N{Administrador revisa}
    N -->|aprueba| O[Visible en el directorio<br/>y en recomendaciones]
    N -->|rechaza con motivo| M
    O -.-> F
```

### 1. Registro con consentimiento expreso

Las respuestas de la evaluación son datos de salud, así que la cuenta no se crea sin el consentimiento explícito del paciente. El consentimiento se guarda versionado, con fecha, y puede revocarse.

<img src="docs/img/cu01_registro.png" width="560" alt="Registro del paciente con aviso de privacidad">

### 2. Evaluación emocional en tres pasos

1. **Preferencias:** modalidad (en línea o presencial), enfoques de interés y presupuesto opcional.
2. **Estado de ánimo:** los 7 ítems del CESD-7 y el ítem de riesgo.
3. **Ansiedad:** los 7 ítems del GAD-7.

Las escalas se aplican sin modificar su contenido ni sus puntos de corte. El resultado es un nivel orientativo ("sin síntomas relevantes", "síntomas leves" o "se recomienda buscar apoyo"), nunca un diagnóstico.

<img src="docs/img/cu02_paso2.png" width="560" alt="Paso 2 de la evaluación">

Si el ítem de riesgo es distinto de "Ningún día", la evaluación se detiene en ese momento y aparece la alerta:

<img src="docs/img/cu02_alerta.png" width="560" alt="Alerta de urgencia con líneas de crisis">

### 3. Especialistas verificados

El especialista se registra con su cédula y envía una solicitud de verificación. Un administrador la revisa y la aprueba o la rechaza con un motivo. Hasta entonces, el perfil no aparece en ningún lado.

<img src="docs/img/cu03_admin.png" width="560" alt="Panel del administrador con solicitudes pendientes">

### 4. Recomendaciones explicables

```
compatibilidad = 70 % × afinidad de enfoque + 30 % × afinidad de modalidad
```

- **Afinidad de enfoque:** qué proporción de los enfoques que le interesan al paciente practica el especialista.
- **Afinidad de modalidad:** si coincide con la preferencia del paciente o si el especialista atiende en ambas.
- **Presupuesto:** filtro opcional. Quien ofrece tarifa social pasa el filtro siempre.
- **Desempate:** a igual compatibilidad va primero quien ofrece tarifa social o pro-bono, y luego la tarifa más baja.

La fórmula es deliberadamente simple y transparente: el paciente ve el porcentaje y el equipo puede explicar cada posición de la lista.

### 5. Reserva de cita

El paciente ve los horarios libres en la zona horaria del especialista y reserva con un clic. El especialista recibe un correo y confirma desde su panel.

<img src="docs/img/cu05_horarios.png" width="560" alt="Horarios libres del especialista">

## Beneficios

**Para el paciente**
- Pasa de no saber a quién acudir a tener una lista corta y ordenada en unos minutos.
- Solo ve profesionales con cédula verificada.
- Entiende por qué se le recomienda a cada especialista.
- Puede filtrar por presupuesto y encontrar opciones con tarifa social.
- Recibe ayuda inmediata si su respuesta indica riesgo.
- Controla sus datos: solo él y el especialista que elija pueden ver sus respuestas.

**Para el especialista**
- Llega a pacientes compatibles con su enfoque, sin intermediarios.
- La verificación le da una credencial visible frente a perfiles no comprobados.
- Si ofrece tarifa social, gana visibilidad.
- Gestiona su agenda y confirma citas en un solo panel.

**Para el ecosistema**
- Reduce el tiempo de búsqueda; la meta del piloto es bajarlo un 50 %.
- Sus resultados son comparables con datos nacionales: el CESD-7 es la escala de la ENSANUT 2012.
- Usa escalas de uso libre, sin costo de licencias.

## Arquitectura

```mermaid
flowchart LR
    subgraph Cliente
      UI[React 18 + Vite<br/>React Router]
    end
    subgraph API[API REST · Node.js + Express]
      AUTH[Auth JWT<br/>+ roles]
      R1[auth]
      R2[evaluaciones]
      R3[verificacion]
      R4[especialistas]
      R5[citas]
      S1[[escalas]]
      S2[[motorRecomendacion]]
      S3[[verificacion SEP]]
      S4[[correo]]
    end
    DB[(PostgreSQL 16<br/>18 tablas · 10 enums)]
    SMTP[(SMTP)]

    UI -- HTTPS / JSON --> AUTH
    AUTH --> R1 & R2 & R3 & R4 & R5
    R2 --> S1 & S2
    R3 --> S3
    R5 --> S4 --> SMTP
    R1 & R2 & R3 & R4 & R5 --> DB
```

| Capa | Tecnología | Por qué |
|---|---|---|
| Interfaz | React 18 + Vite | Arranque rápido, componentes simples, despliegue estático gratuito |
| API | Node.js + Express | Mismo lenguaje en todo el stack, ecosistema maduro, curva baja para el equipo |
| Datos | PostgreSQL 16 | Transacciones, bloqueo por fila, índices parciales y restricciones de exclusión |
| Autenticación | JWT + bcrypt | Sesión sin estado, contraseñas con hash adaptativo (RNF-03) |
| Correo | Nodemailer | SMTP en producción; en desarrollo los correos se escriben en la consola |
| Pruebas | node:test + Supertest | Sin dependencias pesadas; pruebas contra una base real |

## Modelo de datos

<img src="docs/diagramas/base-datos/iuhn_er_v2.png" width="760" alt="Modelo E-R de IUHN">

- **Herencia por subtipo:** la tabla `usuario` se especializa en `paciente`, `especialista` o `administrador`. La llave foránea compuesta `(usuario_id, rol)` garantiza que una cuenta tenga un solo subtipo.
- **Datos de salud separados:** consentimiento, evaluación y respuestas viven en tablas propias, con historial.
- **Integridad en la base, no solo en el código:** las reglas críticas las impone PostgreSQL aunque la API tenga un error.

| Regla de negocio | Cómo la garantiza la base |
|---|---|
| Un horario tiene a lo más una cita activa | Índice único parcial `cita(horario_id) WHERE estado <> 'CANCELADA'` |
| Un especialista no puede tener horarios encimados | `EXCLUDE USING gist (especialista_id WITH =, tstzrange(inicio, fin) WITH &&)` |
| Un solo consentimiento vigente por paciente | Índice único parcial `WHERE fecha_revocado IS NULL` |
| Respuestas válidas y sin duplicados | `CHECK (valor BETWEEN 0 AND 3)` + `UNIQUE (evaluacion_id, escala_id, numero_item)` |

Detalle completo en [`docs/base-datos.md`](docs/base-datos.md) y en el documento [Modelo E-R e implementación](docs/documentos/EQUIPO5_IUHN_modelo_ER_casos_de_uso.pdf).

## Decisiones de ingeniería

**Reserva atómica con dos capas de defensa.** Dos pacientes pueden pulsar el mismo horario en el mismo milisegundo. La API bloquea la fila con `SELECT … FOR UPDATE` dentro de una transacción, y además la base tiene un índice único parcial que rechaza una segunda cita activa. Hay una prueba que lanza las dos reservas en paralelo y comprueba que exactamente una gana (201) y la otra recibe 409.

```mermaid
sequenceDiagram
    participant A as Paciente A
    participant B as Paciente B
    participant API
    participant DB as PostgreSQL
    A->>API: POST /citas (horario 42)
    B->>API: POST /citas (horario 42)
    API->>DB: BEGIN · SELECT horario 42 FOR UPDATE
    Note over DB: la fila queda bloqueada para B
    API->>DB: UPDATE horario → RESERVADO · INSERT cita · COMMIT
    API-->>A: 201 cita PENDIENTE
    API->>DB: BEGIN · SELECT horario 42 FOR UPDATE
    DB-->>API: estado = RESERVADO
    API->>DB: ROLLBACK
    API-->>B: 409 horario no disponible
    API--)API: correo al especialista (después del COMMIT)
```

**El correo va después del COMMIT.** Si el servidor de correo falla, la cita no se pierde: el aviso es secundario y la reserva es la fuente de verdad.

**La cita no guarda al especialista.** La versión 1 del modelo repetía `especialista_id` en `cita` y en `horario`, lo que permitía datos contradictorios. Se eliminó la redundancia: el especialista se obtiene por `cita → horario`.

**Ética en los instrumentos clínicos.** El equipo no crea ni modifica escalas: usa CESD-7 y GAD-7 tal como fueron validadas, con sus puntos de corte publicados. El nivel "síntomas leves" usa la banda 5–9 publicada del GAD-7 y no inventa cortes para el CESD-7.

**Recomendación explicable antes que sofisticada.** Una fórmula de dos factores que cualquier paciente o revisor puede entender. Es fácil de probar y de ajustar con datos del piloto.

**Degradación elegante en la verificación.** No existe una API pública estable del Registro Nacional de Profesionistas. El adaptador `consultaSEP` está aislado detrás de una interfaz y, mientras no haya conexión, la solicitud pasa automáticamente a revisión manual.

## Seguridad y privacidad

- Contraseñas con **bcrypt** (RNF-03); nunca se guardan ni se devuelven en texto plano.
- **Autorización por rol** en cada endpoint (RNF-10). Las respuestas de una evaluación solo las ven el paciente y el especialista con quien tiene una cita activa; cualquier otro recibe 403. Hay una prueba que lo verifica.
- **Consentimiento obligatorio y revocable:** sin consentimiento vigente, la API no guarda datos de salud.
- **Validación en la base y en la API:** los errores de PostgreSQL se traducen a respuestas HTTP claras (409, 400) sin exponer detalles internos.
- **Sin diagnósticos:** la interfaz siempre muestra "resultado orientativo (no es un diagnóstico)".

## Calidad

```bash
cd backend && npm test
```

| Prueba | Qué comprueba |
|---|---|
| CU-01 Registro | Consentimiento obligatorio, mayoría de edad, correo duplicado (409), hash bcrypt, login |
| CU-02 Evaluación | CESD-7 con ítem invertido, GAD-7, nivel orientativo y 15 respuestas guardadas |
| CU-02 Riesgo | Interrumpe sin pedir el GAD-7 y devuelve la alerta |
| CU-02 Consentimiento | Sin consentimiento vigente responde 403 y no guarda nada |
| CU-03 Verificación | Una solicitud a la vez, solo el administrador aprueba, visible después |
| CU-04 Recomendación | Solo verificados, filtro de presupuesto, orden por compatibilidad, sin duplicados |
| CU-05 Reserva | Dos reservas simultáneas (una gana), correo, confirmación, RNF-10, cancelar libera el horario |
| Motor (4 unitarias) | Desempate por tarifa social, fórmula 70/30, puntos de corte, ítem inverso |

Las pruebas de aceptación corren contra **PostgreSQL real**, no contra simulaciones, porque las reglas más importantes viven en la base. GitHub Actions ejecuta toda la batería y compila el frontend en cada push y pull request.

## Ejecutar en local

Requisitos: Node.js 20 o superior y PostgreSQL 14 o superior (o Docker).

```bash
# 1. Base de datos
docker compose up -d

# 2. API
cd backend
cp .env.example .env            # ajusta DATABASE_URL y JWT_SECRET
npm install
npm run db:init                 # crea el esquema (borra el anterior)
npm run db:seed                 # datos de demostración
npm run dev                     # http://localhost:3000

# 3. Frontend (otra terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Cuentas de demostración (contraseña `Iuhn2026!`; nombres y cédulas ficticios):

| Rol | Correo |
|---|---|
| Administrador | admin@demo.iuhn.mx |
| Paciente | paciente@demo.iuhn.mx |
| Especialista verificada | laura@demo.iuhn.mx |
| Especialista pendiente | paola@demo.iuhn.mx |

## Estructura del repositorio

```
├── backend/
│   ├── src/
│   │   ├── routes/         auth · evaluaciones · verificacion · especialistas · citas
│   │   ├── services/       escalas · motorRecomendacion · verificacion · correo
│   │   ├── middleware/     autenticación y roles
│   │   └── scripts/        initDb · seed
│   └── test/               aceptación (BD real) y unitarias
├── frontend/src/
│   └── pages/              registro · evaluación · resultado · reserva · paneles
├── db/                     schema.sql y DBML del modelo v2
├── docs/                   documentos, diagramas y capturas
└── .github/workflows/      CI
```

## Hoja de ruta

| Estado | Entrega |
|---|---|
| Hecho | Registro con consentimiento, evaluación de 3 pasos con alerta, verificación de cédula, motor de recomendación, reserva atómica |
| Siguiente | Cifrado de respuestas en reposo, despliegue con HTTPS (Vercel + Render), revocación del consentimiento desde la interfaz |
| Siguiente | Consulta automática al Registro Nacional de Profesionistas y lectura del QR de la cédula electrónica |
| Siguiente | Blog de especialistas y reportes entre usuarios (las tablas ya existen) |
| Validación | Piloto con 10 usuarios: tiempo de búsqueda, verificación al 100 % y al menos 60 % de reservas tras la evaluación |
| Fase 2 | Chat, videollamada, pagos y notificaciones push |

## Documentación

Todo el material está en [`docs/`](docs/README.md):

- [Protocolo del proyecto](docs/documentos/EQUIPO5_APP_IUHN_corregido.pdf): problema, objetivos, instrumento, metodología Scrum y ética.
- [Modelo E-R e implementación de los 5 casos de uso](docs/documentos/EQUIPO5_IUHN_modelo_ER_casos_de_uso.pdf).
- Diagramas de [base de datos](docs/diagramas/base-datos/), de [clases](docs/diagramas/clases/) y de [secuencia](docs/diagramas/secuencia/), en PDF, PNG, SVG y PlantUML.

## Equipo

Equipo 5 · Facultad de Ciencias de la Computación, BUAP · Mentora: Guillermina Sánchez Román.

| Integrante | Rol |
|---|---|
| Gian Carlo Amaro Pozos | Scrum Master |
| Valeria Naomi Durana Cuateta | Product Owner |
| José Eliseo García Álvarez | Desarrollo |
| Andrea López Lucero | Desarrollo |
| Diego Rendón Santos | Desarrollo |

---

<sub>Referencias: Vázquez (2024); World Health Organization, Mental Health Atlas 2020 (2021); Salinas-Rodríguez et al. (2013); Spitzer et al. (2006); Gaitán-Rossi et al. (2021); Kroenke et al. (2001). Referencias completas en el protocolo.</sub>
