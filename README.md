<h1 align="center">IUHN</h1>

<p align="center">
  <strong>Encuentra un especialista en salud mental verificado y compatible contigo, en minutos.</strong>
</p>

<p align="center">
  <a href="https://github.com/deiGOD2004/IUNH/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/deiGOD2004/IUNH/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Node" src="https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <img alt="Pruebas" src="https://img.shields.io/badge/pruebas-14%20pasan-1F6E5E">
</p>

<p align="center">
  <img src="docs/img/cu02_recomendaciones.png" width="760" alt="Resultado orientativo y especialistas recomendados con su porcentaje de compatibilidad">
</p>

IUHN es una plataforma web que orienta a cada persona hacia psicólogos con cédula verificada. El paciente contesta una evaluación breve basada en escalas validadas en población mexicana. Con eso, la plataforma le muestra especialistas ordenados por afinidad clínica, con un porcentaje de compatibilidad explicable, y le permite reservar una cita sin que nadie más pueda ocupar ese horario al mismo tiempo.

> IUHN orienta y conecta; no diagnostica ni sustituye la atención clínica. Si estás en crisis, llama a la **Línea de la Vida 800 911 2000** o al **911**.

---

## Contenido

- [El problema](#el-problema)
- [La idea](#la-idea)
- [Cómo funciona](#cómo-funciona)
- [Beneficios](#beneficios)
- [Objetivos y metas](#objetivos-y-metas)
- [Instrumento de evaluación](#instrumento-de-evaluación)
- [Casos de uso implementados](#casos-de-uso-implementados)
- [Arquitectura](#arquitectura)
- [API](#api)
- [Modelo de datos](#modelo-de-datos)
- [Decisiones de ingeniería](#decisiones-de-ingeniería)
- [Seguridad, privacidad y ética](#seguridad-privacidad-y-ética)
- [Calidad](#calidad)
- [Diagramas](#diagramas)
- [Metodología](#metodología)
- [Alcance, limitaciones y riesgos](#alcance-limitaciones-y-riesgos)
- [Ejecutar en local](#ejecutar-en-local)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Hoja de ruta](#hoja-de-ruta)
- [Referencias](#referencias)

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

<img src="docs/img/cu04_admin.png" width="560" alt="Panel del administrador con solicitudes pendientes">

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

## Objetivos y metas

**Objetivo general.** Desarrollar una plataforma web de salud mental que oriente a cada paciente hacia especialistas verificados a partir de una evaluación psicológica de tamizaje de su perfil emocional.

| # | Objetivo específico | Dónde se cumple |
|---|---|---|
| 1 | Evaluación de máximo tres pasos con ítem de riesgo y alerta de urgencia, basada en CESD-7 y GAD-7 sin modificar | CU-01, CU-02 |
| 2 | Verificación de especialistas por consulta de la cédula o código QR, con respaldo de revisión manual | CU-04 |
| 3 | Motor de recomendación por afinidad clínica con porcentaje de compatibilidad; presupuesto como filtro opcional y prioridad a tarifa social | CU-03 |
| 4 | Reserva de citas con bloqueo atómico de horarios y aviso por correo | CU-05 |
| 5 | Desplegar y documentar el MVP verificando rendimiento y seguridad | En curso ([hoja de ruta](#hoja-de-ruta)) |

| Indicador | Meta | Cómo se mide |
|---|---|---|
| Tiempo para encontrar un especialista compatible | 50 % menos que sin la plataforma | Piloto con 10 usuarios: búsqueda libre frente a IUHN, cronometrada |
| Especialistas visibles con identidad verificada | 100 % | Regla del sistema: ningún perfil se publica sin verificación |
| Pacientes que reservan tras la evaluación | Al menos 60 % | Citas frente a evaluaciones completadas en el piloto |

Las metas son hipótesis de trabajo que el piloto confirmará o ajustará.

## Instrumento de evaluación

| Paso | Contenido | Calificación |
|---|---|---|
| 1. Preferencias | Modalidad, enfoques de interés y presupuesto opcional | No se califica; alimenta la recomendación |
| 2. Estado de ánimo | CESD-7 (7 ítems) + ítem 9 del PHQ-9 | 0 a 21; **9 o más** indica síntomas depresivos clínicamente significativos (Salinas-Rodríguez et al., 2013) |
| 3. Ansiedad | GAD-7 (7 ítems) | 0 a 21; **10 o más** indica ansiedad probable; 5 a 9, banda leve (Spitzer et al., 2006) |

**Por qué estas escalas:**

- **Validadas en México.** El CESD-7 se validó con adultos de la ENSANUT 2012, con sensibilidad de 90.2 % y especificidad de 86 % frente a la CIE-10. El GAD-7 se validó con 1,543 adultos de la ENCOVID-19 (Gaitán-Rossi et al., 2021).
- **Comparables.** Los resultados se pueden contrastar con cifras nacionales de salud pública.
- **Breves.** Son 14 ítems que se contestan en pocos minutos.
- **De uso libre.** No requieren licencia.

El PHQ-9 completo se descartó como instrumento principal porque su validación en México se ha hecho en grupos específicos. Solo se usa su pregunta 9 como ítem de riesgo, ya que el CESD-7 no pregunta por ideas de muerte o autolesión.

| Resultado | Regla |
|---|---|
| Se recomienda buscar apoyo | Riesgo positivo, o CESD-7 ≥ 9, o GAD-7 ≥ 10 |
| Síntomas leves | GAD-7 entre 5 y 9 |
| Sin síntomas relevantes | Ninguna de las anteriores |

## Casos de uso implementados

Los casos de uso salen de los diagramas de secuencia del proyecto ([`docs/diagramas/secuencia/casos-de-uso/`](docs/diagramas/secuencia/casos-de-uso/)). De los 8 diagramas se implementaron los 5 que forman el recorrido completo del paciente, de la cuenta a la cita. Iniciar sesión y registrar especialista se implementaron como apoyo de CU-01 y CU-04. Publicar artículo queda para la siguiente versión. La descripción completa de cada caso (flujos, errores, diagramas y capturas) está en [`docs/casos-de-uso.md`](docs/casos-de-uso.md).

| Caso de uso | Diagrama de secuencia | Actor | Sprint | Tablas |
|---|---|---|---|---|
| CU-01 Registrar paciente | Registrar paciente (+ Iniciar sesión) | Paciente | 3 | usuario, paciente, consentimiento_datos_salud |
| CU-02 Evaluar PEE | Evaluar PEE | Paciente | 4 | consentimiento_datos_salud, evaluacion_emocional, respuesta, escala, recomendacion |
| CU-03 Buscar especialistas | Buscar especialistas | Paciente | 6 | especialista, especialista_enfoque, enfoque, solicitud_verificacion, evaluacion_emocional |
| CU-04 Verificar especialista | Verificar especialista (+ Registrar especialista) | Administrador, Especialista | 5 | especialista, especialista_enfoque, solicitud_verificacion |
| CU-05 Reservar cita | Reservar cita | Paciente, Especialista | 7 | horario, cita |

**Diferencias con los diagramas.** Los diagramas usan Supabase Auth y Supabase Storage. Esta versión no: la base de datos v1 guarda `usuario.contrasena_hash`, así que la API hace el registro y la sesión (bcrypt + JWT) y los documentos de la cédula se guardan como liga en `solicitud_verificacion.documento_url`. Además se agregaron pasos que los diagramas no muestran y que el sistema necesita: consentimiento de datos de salud, alerta de riesgo y transacción con bloqueo en la reserva.

<details>
<summary><strong>CU-01 Registrar paciente</strong></summary>

- **Precondición:** el correo no está registrado.
- **Flujo principal:**
  1. El paciente abre el formulario y lee el aviso de privacidad.
  2. Captura nombre, correo, contraseña y fecha de nacimiento, y marca el consentimiento.
  3. La API valida, cifra la contraseña con bcrypt y guarda usuario, paciente y consentimiento en una transacción.
  4. Devuelve el JWT y la interfaz muestra la confirmación.
- **Flujos alternos:** datos inválidos o sin consentimiento → 400; menor de 18 años → 400; cuenta existente → 409. Al iniciar sesión: credenciales incorrectas → 401; cuenta suspendida o bloqueada → 403.
- **Código:** `backend/src/routes/auth.js`, `frontend/src/pages/RegistroPaciente.jsx`, `frontend/src/pages/Login.jsx`.

</details>

<details>
<summary><strong>CU-02 Evaluar PEE</strong></summary>

- **Precondición:** sesión de paciente y consentimiento vigente.
- **Flujo principal (loop por sección):**
  1. Preferencias.
  2. CESD-7 + ítem de riesgo.
  3. GAD-7.
  4. La API valida al usuario y las respuestas, calcula los puntajes (el ítem 6 del CESD-7 es inverso) y asigna el nivel orientativo.
  5. En una transacción guarda la evaluación y sus 15 respuestas, y genera las recomendaciones iniciales con las preferencias del paso 1.
- **Flujos alternos:** ítem de riesgo positivo → la evaluación se interrumpe, se guarda con `riesgo_detectado = true` y se muestra la alerta con la Línea de la Vida y el 911; sin consentimiento → 403; respuestas incompletas → 400.
- **Código:** `backend/src/routes/evaluaciones.js`, `backend/src/services/escalas.js`, `frontend/src/pages/Evaluacion.jsx`, `frontend/src/pages/Resultado.jsx`.

</details>

<details>
<summary><strong>CU-03 Buscar especialistas</strong></summary>

- **Precondición:** el paciente tiene al menos una evaluación.
- **Flujo principal:**
  1. El paciente abre el directorio y elige filtros: modalidad, enfoques y presupuesto máximo.
  2. La API consulta los especialistas verificados con cuenta activa.
  3. Consulta la última evaluación (PEE) del paciente.
  4. `MotorRecomendacion.recomendar(evaluacion, filtros)` calcula la afinidad de cada candidato: 70 % enfoque + 30 % modalidad.
  5. Devuelve la lista ordenada por compatibilidad; a igual compatibilidad, primero la tarifa social y luego la tarifa más baja.
- **Flujos alternos:** sin resultados → lista vacía y mensaje "No se encontraron especialistas con esos filtros"; sin evaluación → 409 con liga a la evaluación; filtro inválido → 400.
- **Código:** `backend/src/routes/especialistas.js` (`GET /buscar`), `backend/src/services/motorRecomendacion.js`, `backend/src/services/busqueda.js`, `frontend/src/pages/BuscarEspecialistas.jsx`.

<img src="docs/img/cu03_buscar.png" width="560" alt="Búsqueda de especialistas con filtros">

</details>

<details>
<summary><strong>CU-04 Verificar especialista</strong></summary>

- **Precondición:** el especialista se registró con cédula de 7 u 8 dígitos y al menos un enfoque, y envió una solicitud (código QR, documento o consulta SEP).
- **Flujo principal:**
  1. El administrador consulta las solicitudes pendientes.
  2. Selecciona una y pulsa "Verificar cédula": la API ejecuta `verificar(servicio)` con el servicio que corresponde al método (`LectorQRCedula` o `ConsultaSEP`).
  3. La interfaz muestra el resultado: coincide, no coincide o no se pudo confirmar.
  4. El administrador aprueba o rechaza. La solicitud pasa a VERIFICADO o RECHAZADO y guarda quién la resolvió.
  5. El especialista recibe un correo con la decisión. Si fue aprobado, aparece en el directorio y en las recomendaciones.
- **Flujos alternos:** rechazo sin motivo → 400; solicitud ya resuelta → 409; quien no es administrador → 403; servicio sin respuesta → "no se pudo confirmar" y el administrador coteja a mano.
- **Código:** `backend/src/routes/verificacion.js`, `backend/src/services/verificacion.js`, `frontend/src/pages/PanelAdmin.jsx`, `frontend/src/pages/RegistroEspecialista.jsx`.

<img src="docs/img/cu04_verificar.png" width="560" alt="Verificación de la cédula por el administrador">

</details>

<details>
<summary><strong>CU-05 Reservar cita</strong></summary>

- **Precondición:** especialista verificado con horarios libres futuros.
- **Flujo principal:**
  1. El paciente selecciona especialista y horario.
  2. La API valida al usuario y, en una transacción, bloquea el horario (`SELECT … FOR UPDATE`), comprueba que siga LIBRE, lo marca RESERVADO y crea la cita PENDIENTE.
  3. Tras el COMMIT, pide al servicio de correo el aviso al especialista.
  4. La interfaz muestra la confirmación. El especialista confirma la cita y el paciente recibe un correo.
- **Flujos alternos:** horario ocupado → 409 y la interfaz pide otro horario; cancelación → la cita pasa a CANCELADA y el horario vuelve a LIBRE; falla del correo → la reserva se conserva.
- **Código:** `backend/src/routes/citas.js`, `frontend/src/pages/Reservar.jsx`, `frontend/src/pages/PanelEspecialista.jsx`.

</details>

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
      S5[[busqueda]]
      S3[[verificacion SEP]]
      S4[[correo]]
    end
    DB[(PostgreSQL 16<br/>16 tablas · 9 enums)]
    SMTP[(SMTP)]

    UI -- HTTPS / JSON --> AUTH
    AUTH --> R1 & R2 & R3 & R4 & R5
    R2 --> S1 & S2
    R3 --> S3 & S4
    R4 --> S2 & S5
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

## API

| Método y ruta | Rol | CU |
|---|---|---|
| `POST /api/auth/registro/paciente` | Público | CU-01 |
| `POST /api/auth/login` | Público | CU-01 |
| `GET /api/auth/aviso-privacidad` | Público | CU-01 |
| `GET /api/evaluaciones/instrumento` | Paciente | CU-02 |
| `POST /api/evaluaciones` | Paciente | CU-02 |
| `GET /api/evaluaciones/mias` | Paciente | CU-02 |
| `GET /api/evaluaciones/:id` | Paciente dueño o especialista con cita activa | CU-02 |
| `POST /api/auth/registro/especialista` | Público | CU-04 |
| `POST /api/verificacion/solicitudes` | Especialista | CU-04 |
| `GET /api/verificacion/admin/solicitudes` | Administrador | CU-04 |
| `POST /api/verificacion/admin/solicitudes/:id/verificar` | Administrador | CU-04 |
| `PATCH /api/verificacion/admin/solicitudes/:id` | Administrador | CU-04 |
| `GET /api/especialistas` | Público (solo verificados) | CU-03 |
| `GET /api/especialistas/buscar?modalidad=&enfoque=&presupuesto_max=` | Paciente | CU-03 |
| `GET /api/evaluaciones/:id/recomendaciones` | Paciente dueño | CU-02 |
| `GET /api/especialistas/:id/horarios` | Con sesión | CU-05 |
| `POST /api/especialistas/yo/horarios` | Especialista | CU-05 |
| `POST /api/citas` | Paciente | CU-05 |
| `GET /api/citas/mias` | Paciente o especialista | CU-05 |
| `PATCH /api/citas/:id/confirmar` | Especialista dueño | CU-05 |
| `PATCH /api/citas/:id/cancelar` | Paciente o especialista dueño | CU-05 |

Errores en JSON `{ "error": "..." }` con códigos 400, 401, 403, 404 y 409. Las violaciones de restricciones de PostgreSQL se traducen a 400 o 409 sin exponer detalles internos.

## Modelo de datos

<a href="docs/diagramas/er/IUHN_modelo_ER.png"><img src="docs/diagramas/er/IUHN_modelo_ER.png" alt="Modelo E-R de IUHN (implementación)"></a>

16 tablas y 9 dominios enumerados en PostgreSQL. El modelo E-R de la implementación está en [`docs/diagramas/er/`](docs/diagramas/er/) (PNG, SVG, PDF y fuente Mermaid). Fuente editable de la base en [`db/iuhn_db.dbml`](db/iuhn_db.dbml) (se puede pegar en dbdiagram.io) y esquema en [`db/schema.sql`](db/schema.sql).

- **Herencia por subtipo:** la tabla `usuario` se especializa en `paciente`, `especialista` o `administrador`, cuya llave primaria es a la vez llave foránea a `usuario`. El rol no es una columna: se deduce de la tabla de subtipo donde aparece la cuenta.
- **Datos de salud separados:** consentimiento, evaluación y respuestas viven en tablas propias, con historial.
- **Estado derivado en vez de duplicado:** un especialista está verificado si tiene una `solicitud_verificacion` aprobada, así que no hay dos fuentes de verdad.
- **Fechas en UTC:** las columnas `timestamp` se guardan en UTC y cada especialista tiene su `zona_horaria` para mostrar los horarios.

| Regla de negocio | Dónde se garantiza |
|---|---|
| Un horario tiene a lo más una cita activa | Transacción con `SELECT … FOR UPDATE` sobre el horario y comprobación de `estado = 'LIBRE'` |
| `cita.especialista_id` coincide con el horario | La API lo copia del horario bloqueado; nunca lo recibe del cliente |
| Un especialista no puede tener horarios encimados | Transacción que bloquea al especialista y busca traslapes antes de insertar |
| Solo se guardan datos de salud con consentimiento | La API exige un `consentimiento_datos_salud` con `vigente = true` |
| Respuestas válidas | La API valida 0–3 por ítem y el número de ítems por escala |
| Correo, cédula, código de escala y enfoque únicos | Restricciones `UNIQUE` de la base |

<details>
<summary><strong>Las 16 tablas</strong></summary>

| Tabla | Propósito | Columnas principales |
|---|---|---|
| usuario | Cuenta de cualquier rol | nombre, correo (único), contrasena_hash, fecha_registro, estado_cuenta |
| paciente | Datos del paciente | fecha_nacimiento |
| especialista | Perfil profesional | cedula_profesional (única), modalidad, tarifa, tarifa_social, zona_horaria |
| administrador | Cuenta de revisión | — |
| consentimiento_datos_salud | Consentimiento expreso | paciente_id, fecha_otorgado, version, vigente |
| enfoque | Catálogo de enfoques terapéuticos | nombre (único) |
| especialista_enfoque | Enfoques por especialista (N:M) | especialista_id, enfoque_id |
| evaluacion_emocional | Resultado de una evaluación | puntaje_cesd7, puntaje_gad7, riesgo_detectado, nivel_orientativo |
| escala | Catálogo de instrumentos | codigo (CESD7, GAD7, PHQ9_I9), nombre |
| respuesta | Respuesta a un ítem | escala_id, numero_item, valor |
| solicitud_verificacion | Historial de verificación | metodo, estado, documento_url, administrador_id, observaciones |
| recomendacion | Especialistas sugeridos por evaluación (N:M) | compatibilidad_pct, posicion |
| horario | Bloque de disponibilidad | inicio, fin, estado |
| cita | Reserva de un horario | paciente_id, horario_id, estado |
| articulo | Blog (siguiente versión) | autor_id, titulo, contenido, fecha_publicacion, estado |
| reporte | Reportes entre usuarios (siguiente versión) | reportante_id, reportado_id, administrador_id, motivo, estado |

</details>

<details>
<summary><strong>Dominios (enums)</strong></summary>

| Dominio | Valores |
|---|---|
| estado_cuenta_t | ACTIVA, SUSPENDIDA, BLOQUEADA |
| modalidad_t | EN_LINEA, PRESENCIAL, AMBAS |
| estado_verificacion_t | PENDIENTE, VERIFICADO, RECHAZADO |
| metodo_verificacion_t | CONSULTA_SEP, CODIGO_QR, MANUAL |
| nivel_orientativo_t | SIN_SINTOMAS_RELEVANTES, SINTOMAS_LEVES, SE_RECOMIENDA_APOYO |
| estado_horario_t | LIBRE, BLOQUEADO, RESERVADO |
| estado_cita_t | PENDIENTE, CONFIRMADA, CANCELADA, COMPLETADA |
| estado_reporte_t | ABIERTO, EN_REVISION, CERRADO |
| estado_articulo_t | BORRADOR, EN_REVISION, PUBLICADO |

</details>

## Decisiones de ingeniería

**Reserva atómica.** Dos pacientes pueden pulsar el mismo horario en el mismo milisegundo. La API bloquea la fila del horario con `SELECT … FOR UPDATE` dentro de una transacción: la segunda petición espera, encuentra el horario ya RESERVADO y recibe 409. Hay una prueba que lanza las dos reservas en paralelo y comprueba que exactamente una gana (201).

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

**Un solo origen para el especialista de la cita.** `cita` guarda `especialista_id` para consultar rápido las citas de cada especialista, pero ese valor nunca viene del cliente: la API lo copia del horario que acaba de bloquear, así que no puede contradecir a `horario.especialista_id`. Una prueba lo comprueba.

**Preferencias sin tabla.** Las preferencias del paso 1 solo sirven para ordenar especialistas. Se usan al crear la evaluación para generar las recomendaciones, que sí se guardan con su porcentaje y posición.

**Ética en los instrumentos clínicos.** El equipo no crea ni modifica escalas: usa CESD-7 y GAD-7 tal como fueron validadas, con sus puntos de corte publicados. El nivel "síntomas leves" usa la banda 5–9 publicada del GAD-7 y no inventa cortes para el CESD-7.

**Recomendación explicable antes que sofisticada.** Una fórmula de dos factores que cualquier paciente o revisor puede entender. Es fácil de probar y de ajustar con datos del piloto.

**Degradación elegante en la verificación.** No existe una API pública estable del Registro Nacional de Profesionistas. El adaptador `consultaSEP` está aislado detrás de una interfaz y, mientras no haya conexión, la solicitud pasa automáticamente a revisión manual.

## Seguridad, privacidad y ética

- Contraseñas con **bcrypt** (RNF-03); nunca se guardan ni se devuelven en texto plano.
- **Autorización por rol** en cada endpoint (RNF-10). Las respuestas de una evaluación solo las ven el paciente y el especialista con quien tiene una cita activa; cualquier otro recibe 403. Hay una prueba que lo verifica.
- **Consentimiento obligatorio y revocable:** sin consentimiento vigente, la API no guarda datos de salud.
- **Validación en la API y en la base:** la API valida cada entrada y los errores de PostgreSQL se traducen a respuestas HTTP claras (409, 400) sin exponer detalles internos.
- **Sin diagnósticos:** la interfaz siempre muestra "resultado orientativo (no es un diagnóstico)". La interpretación clínica corresponde al especialista que el paciente elija.
- **Marco legal:** las respuestas son datos personales sensibles de salud. El diseño sigue la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (2025): aviso de privacidad antes del registro, consentimiento expreso y acceso restringido.
- **Piloto:** los participantes firman consentimiento informado y sus datos se anonimizan para el análisis.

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
| CU-04 Verificación | Una solicitud a la vez, solo el administrador aprueba, visible después |
| CU-04 verificar(servicio) | El lector QR solo confirma ligas oficiales de la SEP con la cédula, rechazo con motivo y correo al especialista |
| CU-03 Búsqueda | Exige evaluación, filtra por modalidad y enfoque, solo verificados, lista vacía con mensaje |
| CU-02/03 Recomendación | Solo verificados, filtro de presupuesto, orden por compatibilidad, sin duplicados |
| CU-05 Reserva | Dos reservas simultáneas (una gana), especialista de la cita = el del horario, correo, confirmación, RNF-10, cancelar libera el horario |
| Agenda | Rechaza horarios encimados (409) y con fin antes del inicio (400) |
| Motor (4 unitarias) | Desempate por tarifa social, fórmula 70/30, puntos de corte, ítem inverso |

Las pruebas de aceptación corren contra **PostgreSQL real**, no contra simulaciones, porque las transacciones y los bloqueos son parte de la lógica. GitHub Actions ejecuta toda la batería y compila el frontend en cada push y pull request.

## Diagramas

Todos están en [`docs/diagramas/`](docs/diagramas/).

### Diagrama de clases

38 elementos (29 clases e interfaces y 9 enumeraciones) en 7 paquetes: usuarios, evaluación, verificación, recomendación, citas, contenido y tipos. `Usuario` es abstracta (Paciente, Especialista, Administrador), `Escala` es abstracta (CESD7, GAD7), y la verificación y el correo están detrás de interfaces para poder cambiar de proveedor.

<a href="docs/diagramas/clases/IUHN_diagrama_clases.png"><img src="docs/diagramas/clases/IUHN_diagrama_clases.png" alt="Diagrama de clases"></a>

### Diagramas de secuencia por caso de uso

Ocho diagramas, uno por caso de uso: [registrar paciente](docs/diagramas/secuencia/casos-de-uso/registrar_paciente.png), [iniciar sesión](docs/diagramas/secuencia/casos-de-uso/iniciar_sesion.png), [evaluar PEE](docs/diagramas/secuencia/casos-de-uso/evaluar_pee.png), [buscar especialistas](docs/diagramas/secuencia/casos-de-uso/buscar_especialistas.png), [registrar especialista](docs/diagramas/secuencia/casos-de-uso/registrar_especialista.png), [verificar especialista](docs/diagramas/secuencia/casos-de-uso/verificar_especialista.png), [reservar cita](docs/diagramas/secuencia/casos-de-uso/reservar_cita.png) y [publicar artículo](docs/diagramas/secuencia/casos-de-uso/publicar_articulo.png).

### Diagrama de secuencia: del registro a la cita

Cinco bloques: registro y consentimiento, evaluación con alerta, recomendación, reserva con transacción y confirmación del especialista.

<details>
<summary>Ver diagrama</summary>

<img src="docs/diagramas/secuencia/IUHN_diagrama_secuencia.png" alt="Diagrama de secuencia">

</details>

### Modelo E-R

Implementación: [PNG](docs/diagramas/er/IUHN_modelo_ER.png) · [PDF](docs/diagramas/er/IUHN_modelo_ER.pdf) · [SVG](docs/diagramas/er/IUHN_modelo_ER.svg) · [Mermaid](docs/diagramas/er/IUHN_modelo_ER.mmd)

Diseño en dbdiagram.io: [PDF](docs/diagramas/base-datos/iuhn_db_1.pdf) · [PNG](docs/diagramas/base-datos/iuhn_db_1.png) · [DBML](db/iuhn_db.dbml) · [SQL](db/schema.sql)

## Metodología

Scrum con **8 sprints de 1 semana**. Cada sprint termina con una rebanada vertical integrada (base de datos, API y vista) y demostrable.

| Sprint | Objetivo | Entregable |
|---|---|---|
| 1 | Descubrimiento y arquitectura | Documento de arquitectura y modelo de datos |
| 2 | Diseño y evaluación psicológica | Prototipo de alta fidelidad y especificación de la evaluación |
| 3 | Cuenta del paciente | Registro, sesión, roles y consentimiento (CU-01) |
| 4 | Perfil emocional y alerta | Evaluación de 3 pasos con alerta de urgencia (CU-02) |
| 5 | Especialistas y administración | Especialista verificado visible en el directorio (CU-04) |
| 6 | Búsqueda y recomendación | Directorio con filtros y motor de compatibilidad (CU-03) |
| 7 | Citas, panel y blog | Flujo completo hasta la cita (CU-05) |
| 8 | Calidad y cierre | Pruebas de aceptación, estrés y seguridad; MVP desplegado |

**Definición de terminado:**

- Código revisado por otra persona y fusionado a `main`.
- Pruebas y criterio de aceptación en verde.
- Desplegado en el entorno de pruebas.
- Sin contraseñas ni datos sensibles en registros o en el repositorio.
- Documentación actualizada.

**Control de alcance:** si hay retraso, se recorta primero el blog. Nunca la seguridad, la evaluación ni la alerta de urgencia.

## Alcance, limitaciones y riesgos

- La evaluación es de tamizaje orientativo: no emite diagnósticos ni reemplaza la valoración de un profesional.
- No atiende emergencias: ante una respuesta de riesgo muestra líneas de crisis y no sustituye a los servicios de emergencia.
- Chat, pagos reales, videollamada y notificaciones push quedan para una fase 2. La consulta ocurre fuera de la plataforma.
- El impacto se mide con un grupo piloto; los resultados no se generalizan a la población.

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La consulta a la SEP no responde o cambia | Alto | Revisión manual por el administrador |
| Que el paciente tome el resultado como diagnóstico | Alto | Escalas sin modificar y aviso visible de resultado orientativo |
| Fuga de datos de salud | Alto | Control de acceso por rol, bcrypt, HTTPS y cifrado en reposo |
| Poca disponibilidad del equipo | Medio | Control de alcance: se recorta primero el blog |
| Pocos especialistas para el piloto | Medio | Reclutamiento antes del sprint 5 |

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
│   │   ├── services/       escalas · motorRecomendacion · busqueda · verificacion · correo
│   │   ├── middleware/     autenticación y roles
│   │   └── scripts/        initDb · seed
│   └── test/               aceptación (BD real) y unitarias
├── frontend/src/
│   └── pages/              registro · evaluación · resultado · búsqueda · reserva · paneles
├── db/                     schema.sql y DBML del modelo
├── docs/                   diagramas (E-R, clases, secuencia) y capturas
└── .github/workflows/      CI
```

## Hoja de ruta

| Estado | Entrega |
|---|---|
| Hecho | Registrar paciente, evaluar PEE con alerta, buscar especialistas con filtros, verificar especialista, reservar cita |
| Siguiente | Cifrado de respuestas en reposo, despliegue con HTTPS (Vercel + Render), revocación del consentimiento desde la interfaz |
| Siguiente | Consulta automática al Registro Nacional de Profesionistas y lectura de la imagen del QR (hoy se valida la liga del QR) |
| Siguiente | Publicar artículo (blog con revisión del administrador) y reportes entre usuarios (las tablas ya existen) |
| Validación | Piloto con 10 usuarios: tiempo de búsqueda, verificación al 100 % y al menos 60 % de reservas tras la evaluación |
| Fase 2 | Chat, videollamada, pagos y notificaciones push |

## Referencias

- Gaitán-Rossi, P., Pérez-Hernández, V., Vilar-Compte, M., & Teruel-Belismelis, G. (2021). Prevalencia mensual de trastorno de ansiedad generalizada durante la pandemia por Covid-19 en México. *Salud Pública de México, 63*(4), 478–485. https://doi.org/10.21149/12257
- Kroenke, K., Spitzer, R. L., & Williams, J. B. W. (2001). The PHQ-9: Validity of a brief depression severity measure. *Journal of General Internal Medicine, 16*(9), 606–613. https://doi.org/10.1046/j.1525-1497.2001.016009606.x
- Ley Federal de Protección de Datos Personales en Posesión de los Particulares. Diario Oficial de la Federación, 20 de marzo de 2025 (México).
- Salinas-Rodríguez, A., et al. (2013). Validation of a cutoff for the Depression Scale of the Center for Epidemiologic Studies, Brief Version (CESD-7). *Salud Pública de México, 55*(3), 267–274. https://doi.org/10.21149/spm.v55i3.7209
- Spitzer, R. L., Kroenke, K., Williams, J. B. W., & Löwe, B. (2006). A brief measure for assessing generalized anxiety disorder: The GAD-7. *Archives of Internal Medicine, 166*(10), 1092–1097. https://doi.org/10.1001/archinte.166.10.1092
- Vázquez, J. F. (2024). The mental health provider shortage in the Mexican public sector: 2023 estimates of psychiatrists and psychologists. *Salud Mental, 47*(4), 179–187.
- World Health Organization. (2021). *Mental health atlas 2020*. https://www.who.int/publications/i/item/9789240036703

