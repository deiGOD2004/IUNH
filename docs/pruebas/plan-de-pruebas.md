# Plan de pruebas y evidencias · IUHN v3 (con accesibilidad)

Fecha de ejecución: 20 de noviembre de 2026. Resultado: **36 de 36 casos pasan**; 89 capturas de evidencia en [`evidencias/`](evidencias/). Resultados crudos en [`resultados.json`](resultados.json).

## 1. Objetivo y alcance

Verificar que IUHN cumple los requerimientos funcionales RF-01 a RF-12 y no funcionales RNF-01 a RNF-10, y los casos de uso CU-01 a CU-07. Quedan fuera del alcance la disponibilidad mensual (RNF-02) y HTTPS (RNF-04), que requieren el sistema desplegado.

## 2. Estrategia

| Nivel | Qué se prueba | Herramienta |
|---|---|---|
| Unitarias | Motor de compatibilidad, puntajes, servicios de calendario, fotos y verificación | node:test |
| Integración / aceptación API | Los 7 casos de uso contra PostgreSQL real, permisos y estados | node:test + supertest |
| Aceptación E2E | Flujos completos en el navegador con capturas | Playwright (`e2e/plan-de-pruebas.cjs`) |
| Rendimiento | 100 solicitudes simultáneas por endpoint | `npm run estres` |
| Inspección | Hashes en BD, estructura del repositorio | psql, árbol de carpetas |
| Accesibilidad | WCAG 2.1 AA: contraste, teclado, ARIA, tamaño de letra y tema | axe-core, Lighthouse, Playwright (`e2e/auditoria-accesibilidad.mjs`) |

Criterio de aceptación: un caso **pasa** si el resultado obtenido coincide con el esperado; el plan se aprueba si todos los casos ejecutados pasan y no quedan defectos abiertos.

### Entorno

| Elemento | Valor |
|---|---|
| Sistema operativo | Linux (contenedor de desarrollo) |
| Backend | Node.js 22, Express 4, pg, bcryptjs, JWT |
| Base de datos | PostgreSQL 16 (BD v1 + migraciones 002 a 009) |
| Frontend | React 18 + Vite 5 |
| Navegador | Chromium (Playwright), escritorio 1280 × 800 y móvil iPhone 13 |
| Herramientas | node:test + supertest (API), Playwright (aceptación E2E), psql, script de estrés propio |

### Datos de prueba

BD creada con `npm run db:init` y `npm run db:seed` (paciente, 4 especialistas verificados, 1 sin verificar, administrador; contraseña `Iuhn2026!`). CP-17 crea además las cuentas de prueba con `npm run db:cuentas-prueba` y `npm run db:articulo-prueba`. Los correos se capturan con el transporte JSON de nodemailer (no se envían).

### Cómo repetir las pruebas

```bash
cd backend && npm test                      # suite automatizada
npm run dev & (cd ../frontend && npm run dev) &
(cd ../e2e && npm ci)                       # axe-core y Lighthouse
node e2e/plan-de-pruebas.cjs                # casos CP-01 a CP-26 y CP-28 a CP-37 con capturas
node e2e/auditoria-accesibilidad.mjs        # Lighthouse + axe en claro y oscuro
CONCURRENCIA=100 npm run estres             # RNF-01 y RNF-09
```

## Matriz de trazabilidad

| Requerimiento | Descripción | Casos | Estado |
|---|---|---|---|
| RF-01 | Registro de pacientes | [CP-01](#cp-01), [CP-02](#cp-02) | Cumple |
| RF-02 | Validación de especialistas | [CP-08](#cp-08), [CP-09](#cp-09), [CP-10](#cp-10) | Cumple |
| RF-03 | Inicio de sesión | [CP-03](#cp-03), [CP-20](#cp-20) | Cumple |
| RF-04 | Cuestionario PEE | [CP-04](#cp-04), [CP-05](#cp-05) | Cumple |
| RF-05 | Almacenamiento del PEE | [CP-04](#cp-04), [CP-23](#cp-23) | Cumple |
| RF-06 | Matching inteligente | [CP-04](#cp-04), [CP-06](#cp-06) | Cumple |
| RF-07 | Posicionamiento pro-bono | [CP-07](#cp-07) | Cumple |
| RF-08 | Disponibilidad de agenda | [CP-11](#cp-11) | Cumple |
| RF-09 | Reserva de citas | [CP-12](#cp-12), [CP-13](#cp-13), [CP-14](#cp-14), [CP-26](#cp-26) | Cumple |
| RF-10 | Publicación en blog | [CP-16](#cp-16), [CP-17](#cp-17), [CP-18](#cp-18) | Cumple |
| RF-11 | Visualización del blog | [CP-18](#cp-18) | Cumple |
| RF-12 | Gestión de reportes | [CP-19](#cp-19), [CP-20](#cp-20), [CP-21](#cp-21) | Cumple |
| RNF-01 | Tiempos de respuesta (< 2 s) | [CP-25](#cp-25) | Cumple |
| RNF-02 | Disponibilidad 99.5 % mensual | — | No ejecutado (requiere despliegue) |
| RNF-03 | Cifrado de contraseñas | [CP-24](#cp-24) | Cumple |
| RNF-04 | HTTPS obligatorio | — | No ejecutado (requiere despliegue) |
| RNF-05 | Tolerancia a fallos SEP | [CP-09](#cp-09) | Cumple |
| RNF-06 | Diseño responsive | [CP-22](#cp-22) | Cumple |
| RNF-07 | Registro y PEE en máximo 3 pasos | [CP-01](#cp-01), [CP-04](#cp-04) | Cumple |
| RNF-08 | Estructura modular | [CP-27](#cp-27) | Cumple |
| RNF-09 | 100 solicitudes simultáneas | [CP-25](#cp-25) | Cumple |
| RNF-10 | Privacidad del PEE | [CP-15](#cp-15), [CP-23](#cp-23) | Cumple |
| A11Y-01 | Panel de accesibilidad: modo y tamaño de letra (botón fijo, Alt+A, Restablecer) | [CP-28](#cp-28) | Cumple |
| A11Y-02 | Modo oscuro Claro/Oscuro/Automático, contraste ≥ 4.5:1 | [CP-29](#cp-29), [CP-35](#cp-35) | Cumple |
| A11Y-03 | Tamaño de letra de 100 a 200 % con barra deslizante, sin cortes | [CP-30](#cp-30) | Cumple |
| A11Y-05 | Lectura en voz alta (es-MX) | [CP-32](#cp-32) | Cumple |
| A11Y-06 | Preferencias en el dispositivo y en el perfil | [CP-33](#cp-33) | Cumple |
| A11Y-07 | Teclado, foco visible, saltar al contenido, ARIA y errores asociados | [CP-34](#cp-34) | Cumple |
| A11Y-08 | Lighthouse y axe ≥ 90 en inicio, login, evaluaciones, citas y blog | [CP-35](#cp-35) | Cumple |
| AJ-01 | Apartados retirados de la interfaz | [CP-36](#cp-36) | Cumple |
| BLOG-01 | Artículos completos del blog publicados por el Equipo editorial | [CP-37](#cp-37) | Cumple |

## 3. Casos de prueba

### CP-01

**Registro de paciente con consentimiento** · RF-01, RNF-07 · CU-01 · Aceptación (navegador)

- **Precondiciones:** El correo no está registrado.
- **Pasos:** 1) Abrir /registro. 2) Capturar nombre, correo, contraseña y fecha de nacimiento sin marcar el consentimiento. 3) Marcar el consentimiento y pulsar "Crear cuenta".
- **Datos:** Ana Torres Prueba, ana.<n>@prueba.mx, segura123, 12/04/1998.
- **Resultado esperado:** Sin consentimiento el botón está deshabilitado. Con consentimiento se crea la cuenta (bcrypt), se guarda el consentimiento, se envía el correo de bienvenida y se redirige a la evaluación.
- **Resultado obtenido:** Sin consentimiento el botón queda deshabilitado; con consentimiento se crea la cuenta y se redirige a la evaluación (RNF-07).
- **Estado:** PASA

![CP-01 sin consentimiento](evidencias/CP-01_1_sin_consentimiento.png)
![CP-01 formulario completo](evidencias/CP-01_2_formulario_completo.png)
![CP-01 cuenta creada](evidencias/CP-01_3_cuenta_creada.png)

### CP-02

**Registro rechazado: menor de edad y correo duplicado** · RF-01 · CU-01 · Aceptación (navegador)

- **Precondiciones:** Existe la cuenta del CP-01.
- **Pasos:** 1) Registrar con fecha de nacimiento de 2012. 2) Registrar con el correo del CP-01.
- **Datos:** Fecha 01/01/2012; correo repetido.
- **Resultado esperado:** Mensajes "IUHN es para personas mayores de edad" (400) y "Ya existe una cuenta con ese correo" (409).
- **Resultado obtenido:** La API responde 400 (menor de edad) y 409 (correo duplicado) y la interfaz muestra el mensaje.
- **Estado:** PASA

![CP-02 menor de edad](evidencias/CP-02_1_menor_de_edad.png)
![CP-02 correo duplicado](evidencias/CP-02_2_correo_duplicado.png)

### CP-03

**Inicio de sesión y redirección según el rol** · RF-03 · CU-01 · Aceptación (navegador)

- **Precondiciones:** Cuentas de demostración cargadas.
- **Pasos:** 1) Entrar con contraseña incorrecta. 2) Entrar como paciente, especialista y administrador.
- **Datos:** paciente@demo.iuhn.mx, laura@demo.iuhn.mx, admin@demo.iuhn.mx · Iuhn2026!
- **Resultado esperado:** 401 "Correo o contraseña incorrectos"; cada rol llega a su panel (/paciente, /especialista, /admin).
- **Resultado obtenido:** Paciente → /paciente, especialista → /especialista, administrador → /admin; credenciales incorrectas → 401.
- **Estado:** PASA

![CP-03 credenciales incorrectas](evidencias/CP-03_1_credenciales_incorrectas.png)
![CP-03 paciente](evidencias/CP-03_2_paciente.png)
![CP-03 especialista](evidencias/CP-03_3_especialista.png)
![CP-03 admin](evidencias/CP-03_4_admin.png)

### CP-04

**Evaluación PEE de 3 pasos y resultado guardado** · RF-04, RF-05, RF-06, RNF-07 · CU-02 · Aceptación (navegador)

- **Precondiciones:** Paciente con sesión y consentimiento vigente.
- **Pasos:** 1) Paso 1: modalidad En línea, presupuesto $500. 2) Paso 2: contestar CESD-7 e ítem de riesgo "Ningún día". 3) Paso 3: contestar GAD-7. 4) Ver el resultado.
- **Datos:** CESD-7 = [2,2,1,2,1,1,2] (ítem 6 inverso → 12); GAD-7 = [1,1,1,1,1,1,0] → 6.
- **Resultado esperado:** Se guardan la evaluación y 15 respuestas; nivel "Se recomienda buscar apoyo" (CESD-7 ≥ 9); recomendaciones ordenadas por compatibilidad.
- **Resultado obtenido:** Evaluación #1: CESD-7 = 12 (≥ 9), GAD-7 = 6, 15 respuestas guardadas; nivel "Se recomienda buscar apoyo" y recomendaciones ordenadas por compatibilidad.
- **Estado:** PASA

![CP-04 paso1 preferencias](evidencias/CP-04_1_paso1_preferencias.png)
![CP-04 paso2 cesd7 riesgo](evidencias/CP-04_2_paso2_cesd7_riesgo.png)
![CP-04 paso3 gad7](evidencias/CP-04_3_paso3_gad7.png)
![CP-04 resultado y recomendaciones](evidencias/CP-04_4_resultado_y_recomendaciones.png)

### CP-05

**Ítem de riesgo positivo y alerta de urgencia** · RF-04 · CU-02 · Aceptación (navegador)

- **Precondiciones:** Paciente con sesión.
- **Pasos:** 1) Contestar el paso 2 con el ítem 9 = "Varios días". 2) Pulsar "Siguiente".
- **Datos:** Ítem 9 del PHQ-9 = 1.
- **Resultado esperado:** La evaluación se interrumpe sin pedir el GAD-7 y aparece la alerta con la Línea de la Vida 800 911 2000 y el 911.
- **Resultado obtenido:** Con "Varios días" en el ítem 9 la evaluación se detiene sin pedir el GAD-7 y muestra Línea de la Vida y 911.
- **Estado:** PASA

![CP-05 alerta urgencia](evidencias/CP-05_1_alerta_urgencia.png)

### CP-06

**Búsqueda con filtros y lista vacía** · RF-06 · CU-03 · Aceptación (navegador + API)

- **Precondiciones:** Paciente con al menos una evaluación.
- **Pasos:** 1) Abrir /buscar sin filtros. 2) Filtrar por modalidad Presencial. 3) Pedir a la API una búsqueda sin coincidencias.
- **Datos:** Modalidad PRESENCIAL; presupuesto_max=100 (solo por API: el filtro de presupuesto se retiró de la pantalla).
- **Resultado esperado:** Solo especialistas verificados; el filtro excluye a quienes solo atienden en línea; la pantalla ya no muestra el filtro de presupuesto; sin coincidencias se responde "No se encontraron especialistas con esos filtros".
- **Resultado obtenido:** Solo aparecen especialistas verificados; el filtro presencial excluye a quienes solo atienden en línea. La búsqueda ya no muestra el filtro de presupuesto; sin coincidencias la API devuelve la lista vacía con su mensaje.
- **Estado:** PASA

![CP-06 sin filtros](evidencias/CP-06_1_sin_filtros.png)
![CP-06 filtro presencial](evidencias/CP-06_2_filtro_presencial.png)

### CP-07

**Prioridad a tarifa social o pro-bono** · RF-07 · CU-03 · Aceptación (API + navegador)

- **Precondiciones:** Especialistas con y sin tarifa social.
- **Pasos:** 1) El especialista abre "Editar perfil" (opción de tarifa social). 2) El paciente busca y se revisa el orden devuelto por la API.
- **Datos:** Laura y Jorge con tarifa social; Mariana y Andrés sin ella.
- **Resultado esperado:** A igual compatibilidad, los especialistas con tarifa social aparecen antes.
- **Resultado obtenido:** Orden devuelto: Jorge 100 % (social), Laura 100 % (social), Mariana 100 %, Andrés 100 %.
- **Estado:** PASA

![CP-07 configurar tarifa social](evidencias/CP-07_1_configurar_tarifa_social.png)
![CP-07 orden resultados](evidencias/CP-07_2_orden_resultados.png)

### CP-08

**Registro de especialista y verificación automática por QR** · RF-02 · CU-04 · Aceptación (navegador)

- **Precondiciones:** Ninguna.
- **Pasos:** 1) Registrar especialista con cédula de 8 dígitos. 2) Enviar solicitud por código QR con la liga oficial *.sep.gob.mx.
- **Datos:** Rosa Elena Vidal, cédula de 8 dígitos, liga cedulaprofesional.sep.gob.mx con la cédula.
- **Resultado esperado:** La solicitud queda PENDIENTE con observación "[AUTO] Coincide"; nunca se aprueba sola.
- **Resultado obtenido:** Al enviar la liga oficial del QR, el sistema la comprueba al instante ([AUTO] Coincide) y la solicitud queda PENDIENTE para el administrador.
- **Estado:** PASA

![CP-08 registro especialista](evidencias/CP-08_1_registro_especialista.png)
![CP-08 panel sin verificar](evidencias/CP-08_2_panel_sin_verificar.png)
![CP-08 solicitud auto coincide](evidencias/CP-08_3_solicitud_auto_coincide.png)

### CP-09

**Consulta SEP sin respuesta (tolerancia a fallos)** · RF-02, RNF-05 · CU-04 · Aceptación (navegador) + automatizada

- **Precondiciones:** Sin servicio de consulta configurado (SEP_CONSULTA_URL vacío).
- **Pasos:** 1) Registrar especialista y enviar solicitud por "Consulta en el Registro Nacional de Profesionistas".
- **Datos:** Marco Ibarra Solís, cédula de 8 dígitos.
- **Resultado esperado:** El sistema no falla: guarda "[AUTO] Sin respuesta … Pasa a revisión manual". La prueba automatizada simula también un servicio que coincide, uno que no coincide y uno que se agota (8 s, 1 reintento).
- **Resultado obtenido:** Sin servicio de consulta disponible la solicitud no falla: queda PENDIENTE con "[AUTO] Sin respuesta … Pasa a revisión manual". La prueba automatizada simula además un servicio caído (tiempo límite) y uno que no coincide.
- **Estado:** PASA

![CP-09 sep sin respuesta](evidencias/CP-09_1_sep_sin_respuesta.png)

### CP-10

**El administrador confirma la verificación** · RF-02 · CU-04 · Aceptación (navegador)

- **Precondiciones:** Solicitud del CP-08 pendiente.
- **Pasos:** 1) Abrir el panel del administrador. 2) Pulsar "Confirmar verificación" en la solicitud que coincide. 3) Entrar como el especialista y abrir sus notificaciones.
- **Datos:** admin@demo.iuhn.mx
- **Resultado esperado:** Las solicitudes que coinciden aparecen primero; la solicitud pasa a VERIFICADO, el especialista aparece en el directorio y recibe notificación y correo.
- **Resultado obtenido:** Las solicitudes que coinciden aparecen primero con el botón "Confirmar verificación"; al confirmar, el especialista aparece en el directorio y recibe notificación y correo.
- **Estado:** PASA

![CP-10 panel admin solicitudes](evidencias/CP-10_1_panel_admin_solicitudes.png)
![CP-10 verificacion confirmada](evidencias/CP-10_2_verificacion_confirmada.png)
![CP-10 panel especialista verificado](evidencias/CP-10_3_panel_especialista_verificado.png)
![CP-10 notificacion verificado](evidencias/CP-10_4_notificacion_verificado.png)

### CP-11

**Foto de perfil y agenda semanal** · RF-08 · CU-05 · Aceptación (navegador)

- **Precondiciones:** Especialista verificado con horarios libres.
- **Pasos:** 1) El especialista sube una foto PNG desde su panel. 2) El paciente abre la reserva del especialista y navega entre semanas.
- **Datos:** Imagen PNG de 240 × 240 (ilustración).
- **Resultado esperado:** La foto se guarda con nombre aleatorio y se muestra; la agenda presenta columnas por día y filas por hora en la zona del especialista.
- **Resultado obtenido:** La foto (PNG, menor a 2 MB) se guarda con nombre aleatorio y se muestra en la agenda y en Mis citas. Agenda: columnas por día, filas por hora, en la zona horaria del especialista, con navegación entre semanas.
- **Estado:** PASA

![CP-11 foto subida](evidencias/CP-11_0_foto_subida.png)
![CP-11 vista semanal](evidencias/CP-11_1_vista_semanal.png)
![CP-11 semana siguiente](evidencias/CP-11_2_semana_siguiente.png)

### CP-12

**Reserva de cita "Por confirmar" con notificación** · RF-09 · CU-05 · Aceptación (navegador)

- **Precondiciones:** Horario libre futuro.
- **Pasos:** 1) Elegir un horario en la vista semanal y confirmar la reserva. 2) Entrar como el especialista y abrir la campana.
- **Datos:** Primer horario libre de Laura Méndez Ruiz.
- **Resultado esperado:** Cita POR_CONFIRMAR, horario RESERVADO, campana con contador y notificación "Nueva cita por confirmar" (más correo).
- **Resultado obtenido:** Cita #1 creada en POR_CONFIRMAR; el horario pasa a RESERVADO; el especialista ve la campana con contador y la notificación (y recibe correo).
- **Estado:** PASA

![CP-12 confirmar horario](evidencias/CP-12_1_confirmar_horario.png)
![CP-12 mis citas por confirmar](evidencias/CP-12_2_mis_citas_por_confirmar.png)
![CP-12 campana especialista](evidencias/CP-12_3_campana_especialista.png)
![CP-12 notificacion nueva cita](evidencias/CP-12_4_notificacion_nueva_cita.png)

### CP-13

**Confirmación y Google Calendar** · RF-09 · CU-05 · Aceptación (navegador)

- **Precondiciones:** Cita del CP-12.
- **Pasos:** 1) El especialista pulsa "Confirmar". 2) El paciente abre "Mis citas", revisa la liga de Google Calendar.
- **Datos:** —
- **Resultado esperado:** Cita CONFIRMADA; liga calendar.google.com/…action=TEMPLATE con fechas UTC; sin botón de descarga .ics; notificación "Tu cita fue confirmada".
- **Resultado obtenido:** Liga: https://calendar.google.com/calendar/render?action=TEMPLATE&text=Cita+IUHN+con+Laura+Méndez+Ruiz&dates=2026112… (la descarga .ics se retiró de la interfaz).
- **Estado:** PASA

![CP-13 panel citas especialista](evidencias/CP-13_1_panel_citas_especialista.png)
![CP-13 cita confirmada paciente](evidencias/CP-13_2_cita_confirmada_paciente.png)
![CP-13 notificacion confirmada](evidencias/CP-13_3_notificacion_confirmada.png)

### CP-14

**Cancelación con motivo** · RF-09 · CU-05 · Aceptación (navegador)

- **Precondiciones:** Cita activa con Jorge Ramírez Soto.
- **Pasos:** 1) El paciente pulsa "Cancelar", escribe el motivo y confirma. 2) El especialista abre sus notificaciones.
- **Datos:** Motivo: "Tengo un examen ese día".
- **Resultado esperado:** Cita CANCELADA, horario de nuevo LIBRE y notificación al especialista con el motivo.
- **Resultado obtenido:** El horario vuelve a LIBRE y el especialista recibe la notificación con el motivo.
- **Estado:** PASA

![CP-14 cancelar con motivo](evidencias/CP-14_1_cancelar_con_motivo.png)
![CP-14 cita cancelada](evidencias/CP-14_2_cita_cancelada.png)
![CP-14 notificacion cancelacion](evidencias/CP-14_3_notificacion_cancelacion.png)

### CP-15

**Privacidad del perfil emocional** · RNF-10 · CU-02 · Aceptación (navegador + API)

- **Precondiciones:** Laura tiene cita activa con la paciente del CP-04; Mariana no.
- **Pasos:** 1) Laura pulsa "Ver evaluación" en su panel. 2) Mariana abre la misma evaluación por URL.
- **Datos:** Evaluación del CP-04.
- **Resultado esperado:** Laura ve puntajes y respuestas; Mariana recibe 403 "No tienes acceso a esta evaluación".
- **Resultado obtenido:** Especialista con cita: ve puntajes y respuestas. Otro especialista: 403 "No tienes acceso a esta evaluación".
- **Estado:** PASA

![CP-15 especialista con cita](evidencias/CP-15_1_especialista_con_cita.png)
![CP-15 otro especialista 403](evidencias/CP-15_2_otro_especialista_403.png)

### CP-16

**Redactar artículo y enviarlo a revisión** · RF-10 · CU-06 · Aceptación (navegador + API)

- **Precondiciones:** Especialista verificado.
- **Pasos:** 1) Escribir título y contenido y guardar el borrador. 2) Pulsar "Enviar a revisión". 3) Intentar escribir con una especialista no verificada.
- **Datos:** Título "Pequeños hábitos para cuidar tu ánimo".
- **Resultado esperado:** BORRADOR → EN_REVISION; la especialista no verificada recibe 403.
- **Resultado obtenido:** Estado BORRADOR → EN_REVISION. Un especialista no verificado recibe 403 al intentar escribir.
- **Estado:** PASA

![CP-16 borrador guardado](evidencias/CP-16_1_borrador_guardado.png)
![CP-16 en revision](evidencias/CP-16_2_en_revision.png)

### CP-17

**Cuentas de prueba y artículo de prueba** · RF-10, RF-03 · CU-06 · Script + navegador

- **Precondiciones:** BD con datos de demostración.
- **Pasos:** 1) Correr npm run db:cuentas-prueba dos veces y una con otro ADMIN_CORREO. 2) Correr npm run db:articulo-prueba dos veces. 3) Abrir el blog.
- **Datos:** Variables ADMIN_* y ESPECIALISTA_PRUEBA_*.
- **Resultado esperado:** Un solo administrador, scripts idempotentes, sin contraseñas en consola; 1 artículo de prueba publicado con la etiqueta "Cuenta de prueba".
- **Resultado obtenido:** Los scripts son idempotentes, nunca imprimen contraseñas y no permiten un segundo administrador; el artículo de prueba se publica una sola vez con la etiqueta "Cuenta de prueba".
- **Estado:** PASA

![CP-17 scripts](evidencias/CP-17_1_scripts.png)
![CP-17 blog etiqueta prueba](evidencias/CP-17_2_blog_etiqueta_prueba.png)

### CP-18

**Publicación del artículo y blog público** · RF-10, RF-11 · CU-06 · Aceptación (navegador)

- **Precondiciones:** Artículo del CP-16 en revisión.
- **Pasos:** 1) El administrador pulsa "Publicar". 2) Un visitante sin sesión abre /blog y el artículo.
- **Datos:** —
- **Resultado esperado:** Artículo PUBLICADO con fecha de hoy; visible en el blog (más reciente primero) y en su página, con el aviso informativo.
- **Resultado obtenido:** Un visitante sin sesión ve la lista (más reciente primero) y el artículo completo; el artículo de prueba lleva la etiqueta "Cuenta de prueba".
- **Estado:** PASA

![CP-18 articulo en revision](evidencias/CP-18_1_articulo_en_revision.png)
![CP-18 blog publico visitante](evidencias/CP-18_2_blog_publico_visitante.png)
![CP-18 lectura articulo](evidencias/CP-18_3_lectura_articulo.png)

### CP-19

**Reportar a un usuario** · RF-12 · CU-07 · Aceptación (navegador + API)

- **Precondiciones:** El paciente tuvo una cita con Jorge Ramírez Soto.
- **Pasos:** 1) En "Mis citas", pulsar "Reportar a Jorge", describir el problema y enviar. 2) Intentar reportar a alguien sin cita previa.
- **Datos:** Motivo: "Canceló varias veces sin avisar con anticipación."
- **Resultado esperado:** Reporte ABIERTO; sin cita previa la API responde 403.
- **Resultado obtenido:** Reporte creado en estado ABIERTO. Reportar a alguien sin cita previa responde 403.
- **Estado:** PASA

![CP-19 formulario reporte](evidencias/CP-19_1_formulario_reporte.png)
![CP-19 reporte enviado](evidencias/CP-19_2_reporte_enviado.png)

### CP-20

**Revisión del reporte con sanción** · RF-12, RF-03 · CU-07 · Aceptación (navegador)

- **Precondiciones:** Reporte del CP-19.
- **Pasos:** 1) El administrador lo toma en revisión. 2) Lo cierra con resolución y sanción "Suspender cuenta". 3) El reportado intenta entrar. 4) El administrador reactiva la cuenta.
- **Datos:** Resolución escrita; sanción SUSPENDIDA.
- **Resultado esperado:** ABIERTO → EN_REVISION → CERRADO; el login del reportado responde 403 y sale del directorio; la reactivación devuelve el acceso.
- **Resultado obtenido:** Reporte ABIERTO → EN_REVISION → CERRADO con sanción SUSPENDIDA: el login responde 403 y el perfil sale del directorio. Después se reactivó la cuenta.
- **Estado:** PASA

![CP-20 lista reportes](evidencias/CP-20_1_lista_reportes.png)
![CP-20 resolver con sancion](evidencias/CP-20_2_resolver_con_sancion.png)
![CP-20 reporte cerrado](evidencias/CP-20_3_reporte_cerrado.png)
![CP-20 login cuenta suspendida](evidencias/CP-20_4_login_cuenta_suspendida.png)

### CP-21

**Indicadores del piloto** · RF-12 · — · Aceptación (navegador)

- **Precondiciones:** Sesión de administrador.
- **Pasos:** 1) Abrir el panel del administrador.
- **Datos:** —
- **Resultado esperado:** Se muestran pacientes, especialistas verificados, % de reserva tras evaluación (meta ≥ 60 %), citas, artículos y reportes abiertos.
- **Resultado obtenido:** Reserva tras evaluación: 100 %; verificados 6 de 8.
- **Estado:** PASA

![CP-21 metricas](evidencias/CP-21_1_metricas.png)

### CP-22

**Diseño responsive** · RNF-06 · — · Aceptación (navegador móvil)

- **Precondiciones:** Emulación de iPhone 13 (390 × 844).
- **Pasos:** 1) Abrir la portada, el blog y "Mis citas".
- **Datos:** —
- **Resultado esperado:** Sin desplazamiento horizontal; la barra y las tarjetas se apilan.
- **Resultado obtenido:** iPhone 13 (390 × 844): sin desplazamiento horizontal; la barra y las tarjetas se apilan.
- **Estado:** PASA

![CP-22 portada movil](evidencias/CP-22_1_portada_movil.png)
![CP-22 blog movil](evidencias/CP-22_2_blog_movil.png)
![CP-22 mis citas movil](evidencias/CP-22_3_mis_citas_movil.png)

### CP-23

**Revocar y otorgar el consentimiento** · RF-05, RNF-10 · CU-01 · Aceptación (API)

- **Precondiciones:** Paciente con consentimiento vigente. La sección de privacidad se retiró del inicio del paciente; el consentimiento se sigue validando en la API.
- **Pasos:** 1) POST /api/auth/consentimiento/revocar. 2) Intentar guardar una evaluación. 3) POST /api/auth/consentimiento.
- **Datos:** —
- **Resultado esperado:** Sin consentimiento la API rechaza guardar datos de salud (403); al otorgarlo se reactiva.
- **Resultado obtenido:** Sin consentimiento vigente la API rechaza guardar evaluaciones (403); al otorgarlo de nuevo se reactiva (201).
- **Estado:** PASA

![CP-23 consentimiento api](evidencias/CP-23_1_consentimiento_api.png)

### CP-24

**Contraseñas con bcrypt** · RNF-03 · — · Inspección de la BD

- **Precondiciones:** BD con usuarios.
- **Pasos:** 1) Consultar usuario.contrasena_hash con psql.
- **Datos:** —
- **Resultado esperado:** Todas las contraseñas son hashes bcrypt ($2a$10$…, 60 caracteres); 0 en texto plano.
- **Resultado obtenido:** Todas las contraseñas son hashes bcrypt de costo 10 ($2a$10$…, 60 caracteres).
- **Estado:** PASA

![CP-24 psql hashes](evidencias/CP-24_1_psql_hashes.png)

### CP-25

**Concurrencia y tiempo de respuesta** · RNF-01, RNF-09 · CU-02, CU-03, CU-06 · Rendimiento

- **Precondiciones:** API en ejecución con datos de demostración.
- **Pasos:** 1) Ejecutar CONCURRENCIA=100 npm run estres.
- **Datos:** 100 solicitudes simultáneas por endpoint.
- **Resultado esperado:** 0 errores y percentil 95 menor a 2 s en directorio, búsqueda, blog y evaluaciones.
- **Resultado obtenido:** GET /api/especialistas (directorio): p95 109 ms, 0 errores; GET /api/especialistas/buscar (motor): p95 114 ms, 0 errores; GET /api/articulos (blog): p95 57 ms, 0 errores; GET /api/evaluaciones/mias (PEE): p95 78 ms, 0 errores.
- **Estado:** PASA

![CP-25 estres](evidencias/CP-25_1_estres.png)

### CP-26

**Suite automatizada del backend** · Todos · CU-01 a CU-07 · Unitarias y de aceptación (API)

- **Precondiciones:** PostgreSQL de pruebas.
- **Pasos:** 1) Ejecutar cd backend && npm test.
- **Datos:** BD de pruebas que se crea desde cero.
- **Resultado esperado:** Todas las pruebas pasan (unitarias del motor, aceptación de los 7 CU, cuentas de prueba y migraciones).
- **Resultado obtenido:** 48 de 48 pruebas pasan (node:test + supertest contra PostgreSQL real).
- **Estado:** PASA

![CP-26 npm test](evidencias/CP-26_1_npm_test.png)

### CP-27

**Estructura modular** · RNF-08 · — · Inspección del repositorio

- **Precondiciones:** Repositorio clonado.
- **Pasos:** 1) Listar las carpetas versionadas.
- **Datos:** —
- **Resultado esperado:** Frontend, backend (rutas, servicios, middleware, scripts) y base de datos separados en directorios independientes.
- **Resultado obtenido:** frontend/, backend/src/{routes,services,middleware,scripts}, db/ (esquema, migraciones) y e2e/ están separados; cada ruta del API es un módulo independiente.
- **Estado:** PASA

![CP-27 estructura modular](evidencias/CP-27_1_estructura_modular.png)

### CP-28

**Panel de accesibilidad (modo y tamaño de letra): botón fijo, Alt+A, Esc y Restablecer** · A11Y-01 · — · Aceptación (navegador)

- **Precondiciones:** Ninguna.
- **Pasos:** 1) Revisar el botón en inicio, login, blog y Sobre la evaluación. 2) Pulsar Alt+A. 3) Elegir Oscuro y mover la barra a 130 %. 4) Pulsar Esc. 5) Abrir con el botón y pulsar "Restablecer".
- **Datos:** —
- **Resultado esperado:** El botón está en todas las páginas; Alt+A abre un diálogo modal; Esc lo cierra; Restablecer regresa a Automático y 100 %; el panel solo tiene modo y tamaño de letra y no muestra el texto "Abre este panel en cualquier página con Alt + A".
- **Resultado obtenido:** El botón aparece en todas las páginas; el panel tiene solo modo (Claro, Oscuro, Automático) y tamaño de letra; sin el texto del atajo; Alt+A lo abre (diálogo modal), Esc lo cierra y "Restablecer" regresa a Automático y 100 %.
- **Estado:** PASA

![CP-28 boton fijo](evidencias/CP-28_1_boton_fijo.png)
![CP-28 panel abierto alt a](evidencias/CP-28_2_panel_abierto_alt_a.png)
![CP-28 opciones cambiadas](evidencias/CP-28_3_opciones_cambiadas.png)
![CP-28 restablecido](evidencias/CP-28_4_restablecido.png)

### CP-29

**Modo oscuro con contraste ≥ 4.5:1** · A11Y-02 · — · Aceptación (navegador) + axe

- **Precondiciones:** Sistema operativo en modo oscuro (emulado).
- **Pasos:** 1) Elegir Automático y comprobar el tema. 2) En claro y oscuro, auditar con axe el panel de evaluaciones, el calendario de citas y el formulario de la evaluación.
- **Datos:** prefers-color-scheme: dark.
- **Resultado esperado:** Automático sigue al sistema; sin violaciones de contraste ni de otras reglas WCAG 2.1 AA; colores con variables CSS en una sola hoja.
- **Resultado obtenido:** Automático sigue a prefers-color-scheme. axe (color-contrast y demás reglas WCAG 2.1 AA) sin violaciones en claro y oscuro: panel de evaluaciones, calendario de citas y formularios. Los colores son variables CSS de una sola hoja de estilos.
- **Estado:** PASA

![CP-29 automatico sistema oscuro](evidencias/CP-29_1_automatico_sistema_oscuro.png)
![CP-29 oscuro panel evaluaciones](evidencias/CP-29_2_oscuro_panel_evaluaciones.png)
![CP-29 oscuro calendario](evidencias/CP-29_3_oscuro_calendario.png)
![CP-29 oscuro formulario](evidencias/CP-29_4_oscuro_formulario.png)

### CP-30

**Tamaño de letra de 100 % a 200 % con barra deslizante** · A11Y-03 · — · Aceptación (navegador)

- **Precondiciones:** Ninguna.
- **Pasos:** 1) Aplicar los 11 niveles (100 % a 200 %, pasos de 10 %) en inicio, login, blog y Sobre la evaluación. 2) Repetir en iPhone 13.
- **Datos:** Escritorio 1280 × 860 e iPhone 13 (390 × 844).
- **Resultado esperado:** La raíz cambia en rem (16 px a 32 px) sin desplazamiento horizontal ni texto cortado.
- **Resultado obtenido:** Raíz de 16px a 32px en 11 niveles (16 px × nivel, pasos de 10 %). Sin desplazamiento horizontal en inicio, login, blog y evaluación a ningún nivel, en escritorio y iPhone 13.
- **Estado:** PASA

![CP-30 200 escritorio](evidencias/CP-30_1_200_escritorio.png)
![CP-30 200 movil](evidencias/CP-30_2_200_movil.png)

### CP-32

**Lectura en voz alta (Web Speech API, es-MX)** · A11Y-05 · — · Aceptación (navegador)

- **Precondiciones:** Paciente con evaluaciones; artículo publicado.
- **Pasos:** 1) Abrir un artículo y pulsar "Escuchar artículo". 2) Abrir un resultado y pulsar "Escuchar resultado".
- **Datos:** Síntesis de voz registrada (el navegador de pruebas no tiene audio).
- **Resultado esperado:** Se lee el texto del artículo y del resultado con idioma es-MX; el botón cambia a "Detener lectura".
- **Resultado obtenido:** Se envían 2 lecturas en es-MX: el artículo ("Artículo de prueba: cómo prepararte para tu primera consulta…") y el resultado ("Resultado orientativo (no es un diagnóstico). Se recomienda …"). El botón cambia a "Detener lectura" (aria-pressed).
- **Estado:** PASA

![CP-32 articulo leyendo](evidencias/CP-32_1_articulo_leyendo.png)
![CP-32 resultado leyendo](evidencias/CP-32_2_resultado_leyendo.png)

### CP-33

**Preferencias en el dispositivo y en el perfil** · A11Y-06 · — · Aceptación (navegador) + BD

- **Precondiciones:** Paciente del CP-01.
- **Pasos:** 1) Iniciar sesión, elegir Oscuro y mover la barra a 120 %. 2) Iniciar sesión en otro navegador sin datos locales. 3) Consultar la tabla preferencia_accesibilidad.
- **Datos:** —
- **Resultado esperado:** Las preferencias se guardan en localStorage y en el perfil (migración 009) y se aplican en el otro dispositivo.
- **Resultado obtenido:** En otro navegador sin datos locales, al iniciar sesión se aplican las preferencias del perfil (data-tema=oscuro, 120 %). Tabla preferencia_accesibilidad (migración 009).
- **Estado:** PASA

![CP-33 guardado en perfil](evidencias/CP-33_1_guardado_en_perfil.png)
![CP-33 otro dispositivo](evidencias/CP-33_2_otro_dispositivo.png)
![CP-33 psql preferencias](evidencias/CP-33_3_psql_preferencias.png)

### CP-34

**Accesibilidad base** · A11Y-07 · — · Aceptación (teclado)

- **Precondiciones:** Ninguna.
- **Pasos:** 1) Pulsar Tab en /login. 2) Pulsar Enter en "Saltar al contenido". 3) Llenar y enviar el formulario solo con teclado y credenciales incorrectas.
- **Datos:** nadie@prueba.mx / incorrecta1
- **Resultado esperado:** El primer Tab llega a "Saltar al contenido"; el foco es visible; el error se anuncia (role="alert") y queda asociado a los campos.
- **Resultado obtenido:** Primer Tab: "Saltar al contenido"; el foco se ve (outline solid); todo el inicio de sesión se completa con teclado y el error usa role="alert", aria-invalid y aria-describedby.
- **Estado:** PASA

![CP-34 saltar al contenido](evidencias/CP-34_1_saltar_al_contenido.png)
![CP-34 foco visible](evidencias/CP-34_2_foco_visible.png)
![CP-34 error asociado](evidencias/CP-34_3_error_asociado.png)

### CP-35

**Lighthouse y axe ≥ 90** · A11Y-08 · — · Auditoría automatizada

- **Precondiciones:** Datos de demostración.
- **Pasos:** 1) Ejecutar node e2e/auditoria-accesibilidad.mjs (9 páginas × tema claro y oscuro).
- **Datos:** Inicio, login, panel de evaluaciones, evaluación, resultado, calendario de citas, mis citas, blog y artículo.
- **Resultado esperado:** Puntuación de accesibilidad de Lighthouse ≥ 90 y 0 violaciones de axe en todas.
- **Resultado obtenido:** 18 auditorías (claro y oscuro): Lighthouse mínimo 100/100 y 0 violaciones de axe.
- **Estado:** PASA

![CP-35 lighthouse axe](evidencias/CP-35_1_lighthouse_axe.png)

### CP-36

**Apartados retirados de la interfaz** · AJ-01 · — · Aceptación (navegador)

- **Precondiciones:** Ninguna.
- **Pasos:** 1) Abrir Sobre la evaluación. 2) Abrir el inicio del paciente (Mis evaluaciones) y Buscar especialistas. 3) Abrir el panel del especialista.
- **Datos:** —
- **Resultado esperado:** Ya no aparecen: "¿Qué resultado verás?" y "Documentación completa"; "Privacidad de mis datos de salud"; las gráficas "Evolución de tus puntajes" y "Distribución por nivel"; el filtro de presupuesto; el campo de motivo al cancelar en el panel del especialista; la descarga .ics.
- **Resultado obtenido:** Sin "¿Qué resultado verás?" ni "Documentación completa" en Sobre la evaluación; sin "Privacidad de mis datos de salud" ni las gráficas de puntajes y distribución por nivel en el inicio del paciente (quedan los indicadores y la recomendación); sin filtro de presupuesto en la búsqueda; sin campo de motivo al cancelar en el panel del especialista; sin descarga .ics en Mis citas ni en el panel del especialista.
- **Estado:** PASA

![CP-36 sobre la evaluacion](evidencias/CP-36_1_sobre_la_evaluacion.png)
![CP-36 inicio paciente sin graficas](evidencias/CP-36_2_inicio_paciente_sin_graficas.png)
![CP-36 buscar sin presupuesto](evidencias/CP-36_3_buscar_sin_presupuesto.png)
![CP-36 panel especialista citas](evidencias/CP-36_4_panel_especialista_citas.png)

### CP-37

**Artículos del blog del Equipo editorial** · BLOG-01 · CU-06 · Aceptación (navegador + script)

- **Precondiciones:** Base de datos migrada.
- **Pasos:** 1) Ejecutar `npm run db:articulos-blog` dos veces. 2) Abrir el blog como visitante. 3) Abrir un artículo. 4) Consultar el directorio de especialistas.
- **Datos:** 3 artículos: "Ansiedad en el día a día: cómo reconocerla y qué puedes hacer", "Dormir mejor para cuidar tu salud emocional" y "Cómo acompañar a alguien que está pasando por un momento difícil".
- **Resultado esperado:** Los 3 artículos se publican una sola vez con autor "Equipo editorial IUHN"; el texto completo se lee y cierra con la Línea de la Vida; el autor no aparece en el directorio ni en la búsqueda y no puede iniciar sesión.
- **Resultado obtenido:** La primera ejecución publica los 3 artículos y la segunda responde "Ya existía" sin duplicar; el blog los muestra con autor "Equipo editorial IUHN" y cada artículo tiene texto completo, botón Escuchar y cierre con la Línea de la Vida 800 911 2000; el autor no aparece en /api/especialistas.
- **Estado:** PASA

![CP-37 script](evidencias/CP-37_1_script.png)
![CP-37 blog](evidencias/CP-37_2_blog.png)
![CP-37 articulo](evidencias/CP-37_3_articulo.png)

## 4. Suite automatizada (backend)

| Archivo | Prueba |
|---|---|
| casos-de-uso | CU-01 registro: consentimiento, mayoría de edad, correo duplicado, bcrypt y login |
| casos-de-uso | CU-02 evaluación: puntajes CESD-7/GAD-7, nivel orientativo y 15 respuestas |
| casos-de-uso | CU-02 ítem de riesgo interrumpe y devuelve la alerta |
| casos-de-uso | CU-02 sin consentimiento vigente no guarda datos (403) |
| casos-de-uso | CU-04 el administrador verifica y el especialista aparece en el directorio |
| casos-de-uso | CU-04 verificar(servicio): lector QR solo con ligas oficiales; rechazo con motivo y correo |
| casos-de-uso | CU-03 búsqueda: exige evaluación, filtros, solo verificados, lista vacía |
| casos-de-uso | CU-03 recomendaciones ordenadas, filtro de presupuesto, sin duplicados |
| casos-de-uso | CU-05 reserva atómica: dos pacientes al mismo horario, solo uno gana (201/409) |
| casos-de-uso | Agenda: rechaza horarios encimados y con fin antes del inicio |
| motor (4) | Desempate por tarifa social, fórmula 70/30, puntos de corte, ítem inverso |
| sistema | CU-06 blog: estados, permisos y validación |
| sistema | Notificaciones de reservar, confirmar y cancelar a la persona correcta |
| sistema | Calendario: Google Calendar y .ics en UTC; .ics solo para participantes |
| sistema | Mis citas: solo las propias, con foto, modalidad y tarifa; validación de la foto |
| sistema | Verificación automática: QR, servicio simulado (coincide, no coincide, tiempo agotado) |
| sistema | CU-07 reportes: cita previa, sanción, pérdida de acceso, reactivación y anomalías |
| sistema | Consentimiento revocable |
| sistema | Perfil y agenda del especialista; métricas del administrador |
| sistema | RF-01: correo de confirmación al registrarse |
| cuentas-prueba (2) | Administrador único, idempotencia, artículo de prueba publicado y no editable |
| migraciones | db:migrar convierte la BD v1 con datos sin pérdida y no repite migraciones (002 a 009) |
| articulos-blog (2) | Artículos del Equipo editorial: publicados una vez; autor fuera del directorio y sin acceso |
| verificacion-qr | Criterios del QR: liga oficial, número de cédula y nombre (sin dato si la página no responde) |
| accesibilidad (3) | Preferencias: requieren sesión, se guardan y actualizan, rechazan valores inválidos |

Resultado: 48 de 48 pruebas pasan (ver [CP-26](#cp-26)).

## 5. Defectos encontrados

| ID | Descripción | Detectado en | Corrección | Estado |
|---|---|---|---|---|
| D-01 | Al listar solicitudes de verificación, las que no tenían observaciones (NULL) aparecían antes que las que "coinciden", porque PostgreSQL ordena NULL primero en orden descendente. | Prueba automatizada "Verificación automática" | Se usó COALESCE(…, false) en el ORDER BY. | Corregido |
| D-02 | Al cambiar el estado de un reporte, PostgreSQL rechazaba la consulta por tipos inconsistentes del parámetro $1 (enum frente a texto). | Prueba automatizada "CU-07 reportes" | Se agregaron conversiones explícitas ($1::estado_reporte_t y $1::text). | Corregido |
| D-03 | Con la cuenta de especialista de prueba (tarifa $0, ambas modalidades) cualquier búsqueda devuelve resultados, por lo que la lista vacía no se puede demostrar con esa cuenta activa. | CP-06 | No es defecto del código: el plan ejecuta CP-06 antes de crear las cuentas de prueba (CP-17). | Documentado |

## 6. Requerimientos no verificados localmente

- **RNF-02:** Requiere el sistema desplegado (Render/Vercel) y un mes de monitoreo de disponibilidad. Se verificará en el piloto.
- **RNF-04:** El entorno local usa HTTP. Se verifica al desplegar: Vercel y Render sirven solo por HTTPS y redirigen HTTP.
- **RF-02 consulta automática a la SEP:** la SEP no publica una API oficial; la consulta se probó con un servicio simulado (`SEP_CONSULTA_URL`). La aprobación final sigue siendo del administrador.

## 7. Riesgos y pendientes

- Sincronización con Google Calendar mediante OAuth (nivel B) queda en el roadmap; hoy se ofrece la liga "Agregar a Google Calendar" (la descarga .ics se retiró de la interfaz; el endpoint sigue disponible).
- Las pruebas de rendimiento se hicieron en local; deben repetirse en el entorno desplegado.
- La lectura del QR en el navegador depende de la API BarcodeDetector (Chrome/Edge/Android); en otros navegadores se pega la liga.

## 8. Resumen

36 de 36 casos pasan (incluye 8 de accesibilidad y ajustes de interfaz y 1 de artículos del blog), 0 fallan, 2 requerimientos no funcionales quedan pendientes de despliegue y 2 defectos encontrados durante las pruebas fueron corregidos.
