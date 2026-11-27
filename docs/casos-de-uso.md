# IUHN · Casos de uso del sistema

**Proyectos I + D · Equipo 5** · noviembre de 2026

IUHN implementa 5 casos de uso que llevan al paciente de crear su cuenta
a reservar una cita con un especialista verificado. Cada caso se
describe a partir del código actual (backend Node/Express + PostgreSQL,
frontend React + Vite), con su diagrama de secuencia y una captura de la
interfaz.

## Cómo leer cada caso

| Caso de uso                  | Actor                       | Endpoints principales                                                                                                                     | Tablas                                                                                    |
|------------------------------|-----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|
| CU-01 Registrar paciente     | Paciente                    | POST /api/auth/registro/paciente, POST /api/auth/login                                                                                    | usuario, paciente, consentimiento_datos_salud                                             |
| CU-02 Evaluar PEE            | Paciente                    | POST /api/evaluaciones                                                                                                                    | consentimiento_datos_salud, evaluacion_emocional, escala, respuesta, recomendacion        |
| CU-03 Buscar especialistas   | Paciente                    | GET /api/especialistas/buscar                                                                                                             | evaluacion_emocional, especialista, horario, solicitud_verificacion                    |
| CU-04 Verificar especialista | Especialista, Administrador | POST /api/verificacion/solicitudes, POST /api/verificacion/admin/solicitudes/:id/verificar, PATCH /api/verificacion/admin/solicitudes/:id | solicitud_verificacion, especialista                                                      |
| CU-05 Reservar cita          | Paciente, Especialista      | POST /api/citas, PATCH /api/citas/:id/confirmar, PATCH /api/citas/:id/cancelar                                                            | horario, cita                                                                             |

Cada sección tiene: precondición, flujo principal, flujos alternos con
su código HTTP, archivos del código, el diagrama de secuencia y la
captura. El rol del usuario no es una columna: se deduce de la tabla
donde está (paciente, especialista o administrador), y cada ruta lo
exige con requireRol.

## CU-01 Registrar paciente

El paciente crea su cuenta solo si acepta el consentimiento de datos de
salud y es mayor de 18 años; usuario, paciente y consentimiento se
guardan en una sola transacción.

**Precondición:** el correo no está registrado.

**Flujo principal**

1.  El paciente abre el formulario y lee el aviso de privacidad (GET
    /api/auth/aviso-privacidad).

2.  Captura nombre, correo, contraseña y fecha de nacimiento, y marca el
    consentimiento.

3.  La API valida, cifra la contraseña con bcrypt (10 rondas) y guarda
    el correo en minúsculas.

4.  En una transacción inserta usuario, paciente y
    consentimiento_datos_salud.

5.  Devuelve 201 con un JWT de 8 horas y la interfaz lleva al inicio del
    paciente.

**Flujos alternos**

| Situación                                                                 | Respuesta |
|---------------------------------------------------------------------------|-----------|
| Sin consentimiento, datos inválidos o contraseña de menos de 8 caracteres | 400       |
| Menor de 18 años                                                          | 400       |
| Correo ya registrado                                                      | 409       |
| Inicio de sesión con contraseña incorrecta                                | 401       |
| Cuenta suspendida o bloqueada                                             | 403       |

**Código:** backend/src/routes/auth.js,
frontend/src/pages/RegistroPaciente.jsx, frontend/src/pages/Login.jsx.

**Diagrama de secuencia y captura:**

![Diagrama de secuencia: Registrar paciente](diagramas/secuencia/casos-de-uso/registrar_paciente.png)

*Diagrama de secuencia: Registrar paciente.*

![Captura: formulario de registro con aviso de privacidad y consentimiento](img/cu01_registro.png)

*Captura: formulario de registro con aviso de privacidad y
consentimiento.*

## CU-02 Evaluar PEE

El paciente contesta una evaluación de 3 pasos (preferencias, CESD-7 +
ítem de riesgo, GAD-7); la API calcula puntajes, asigna el nivel
orientativo y guarda las respuestas (15, u 8 si se interrumpe por
riesgo) con las recomendaciones iniciales.

**Precondición:** sesión de paciente y consentimiento vigente.

**Flujo principal**

1.  Paso 1, preferencias (todas opcionales): modalidad (en línea,
    presencial o ambas) y presupuesto máximo.

2.  Paso 2, estado de ánimo: 7 ítems del CESD-7 (el ítem 6 se invierte)
    y el ítem 9 del PHQ-9 como pregunta de riesgo.

3.  Paso 3, ansiedad: 7 ítems del GAD-7.

4.  La API asigna el nivel orientativo: SE_RECOMIENDA_APOYO si hay
    riesgo, CESD-7 ≥ 9 o GAD-7 ≥ 10; SINTOMAS_LEVES si GAD-7 ≥ 5; si no,
    SIN_SINTOMAS_RELEVANTES.

5.  En una transacción guarda evaluacion_emocional, sus 15 respuesta y
    las recomendacion generadas con las preferencias del paso 1. Las 15
    respuestas son 7 del CESD-7, 1 de riesgo y 7 del GAD-7.

**Flujos alternos**

| Situación                                                                            | Respuesta                                                                                                                                                                       |
|--------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Ítem de riesgo positivo                                                              | 201 con riesgo_detectado = true y nivel SE_RECOMIENDA_APOYO; no se pide el GAD-7 (se guardan 8 respuestas) y se muestra la alerta con la Línea de la Vida 800 911 2000 y el 911 |
| Sin consentimiento vigente                                                           | 403, no se guarda nada                                                                                                                                                          |
| Modalidad distinta de EN_LINEA, PRESENCIAL o AMBAS, o presupuesto inválido            | 400                                                                                                                                                                             |
| Respuestas incompletas o fuera de 0 a 3                                              | 400                                                                                                                                                                             |

El nivel orientativo no es un diagnóstico: solo usa los puntos de corte
publicados de cada escala.

**Código:** backend/src/routes/evaluaciones.js,
backend/src/services/escalas.js, frontend/src/pages/Evaluacion.jsx,
frontend/src/pages/Resultado.jsx.

**Diagrama de secuencia y capturas:**

![Diagrama de secuencia: Evaluar PEE](diagramas/secuencia/casos-de-uso/evaluar_pee.png)

*Diagrama de secuencia: Evaluar PEE.*

![Captura: paso 2 de la evaluación](img/cu02_paso2.png)

*Captura: paso 2, CESD-7 e ítem de riesgo.*

![Captura: alerta de urgencia](img/cu02_alerta.png)

*Captura: alerta de urgencia cuando el ítem de riesgo es positivo.*

## CU-03 Buscar especialistas

El paciente filtra el directorio por modalidad y presupuesto máximo, y
MotorRecomendacion.recomendar() ordena a los especialistas verificados
por disponibilidad (próximo horario libre y horarios libres en 14 días).
No hay porcentaje de compatibilidad ni enfoques.

**Precondición:** el paciente tiene al menos una evaluación.

**Flujo principal**

1.  El paciente elige filtros, todos opcionales: modalidad y presupuesto
    máximo.

2.  La API consulta los especialistas verificados (sqlVerificado) con
    cuenta activa.

3.  Toma la última evaluación (PEE) del paciente.

4.  Los filtros restringen la lista (el presupuesto deja pasar a quien
    ofrece tarifa social); el motor ordena por próximo horario libre y,
    a igual fecha, por más horarios libres.

5.  Devuelve hasta 10 especialistas ordenados; a igual disponibilidad
    gana la tarifa social y luego la tarifa más baja.

**Flujos alternos**

| Situación                                 | Respuesta                                                             |
|-------------------------------------------|-----------------------------------------------------------------------|
| Ningún especialista cumple los filtros    | 200, lista vacía y "No se encontraron especialistas con esos filtros" |
| El paciente no tiene evaluación           | 409 con liga a la evaluación                                          |
| Modalidad o presupuesto inválido          | 400                                                                   |

Los especialistas sin verificar o con la cuenta suspendida nunca
aparecen.

**Código:** backend/src/routes/especialistas.js,
backend/src/services/motorRecomendacion.js,
backend/src/services/busqueda.js,
frontend/src/pages/BuscarEspecialistas.jsx.

**Diagrama de secuencia y capturas:**

![Diagrama de secuencia: Buscar especialistas](diagramas/secuencia/casos-de-uso/buscar_especialistas.png)

*Diagrama de secuencia: Buscar especialistas.*

![Captura: búsqueda con filtros](img/cu03_buscar.png)

*Captura: directorio con filtros (versión anterior, con porcentaje; hoy cada tarjeta muestra su próximo horario libre).*

![Captura: búsqueda sin resultados](img/cu03_sin_resultados.png)

*Captura: filtros sin resultados y mensaje.*

## CU-04 Verificar especialista

El especialista envía una solicitud de verificación y el administrador
la resuelve; solo los especialistas con una solicitud VERIFICADO
aparecen en el directorio y pueden recibir citas.

**Precondición:** el especialista se registró con cédula de 7 u 8
dígitos.

**Flujo principal**

1.  El especialista envía su solicitud (POST
    /api/verificacion/solicitudes) por código QR (CODIGO_QR), documento
    (MANUAL) o consulta SEP (CONSULTA_SEP); con QR o documento adjunta
    la liga.

2.  El administrador consulta las solicitudes pendientes.

3.  Pulsa "Verificar cédula" (POST
    /api/verificacion/admin/solicitudes/:id/verificar): la API ejecuta
    verificar(servicio) con LectorQRCedula o ConsultaSEP y muestra si
    coincide, no coincide o no se pudo confirmar. No cambia el estado.
    La consulta SEP siempre responde "no se pudo confirmar" porque el
    Registro Nacional de Profesionistas no tiene API pública.

4.  El administrador aprueba o rechaza (PATCH
    /api/verificacion/admin/solicitudes/:id) en una transacción con
    SELECT … FOR UPDATE; se guarda quién la resolvió (administrador_id)
    y el rechazo exige motivo.

5.  Después del COMMIT el especialista recibe un correo con la decisión.

**Flujos alternos**

| Situación                              | Respuesta                               |
|----------------------------------------|-----------------------------------------|
| QR o documento sin liga                | 400                                     |
| Ya tiene una solicitud pendiente       | 409                                     |
| Ya está verificado                     | 409                                     |
| Rechazo sin motivo                     | 400                                     |
| Solicitud ya resuelta                  | 409                                     |
| Quien aprueba no es administrador      | 403                                     |
| Liga de QR que no es oficial de la SEP | "No se pudo confirmar": revisión manual |
| Método de verificación inválido        | 400                                     |
| Solicitud no encontrada                | 404                                     |

**Código:** backend/src/routes/verificacion.js,
backend/src/services/verificacion.js, frontend/src/pages/PanelAdmin.jsx,
frontend/src/pages/PanelEspecialista.jsx,
frontend/src/pages/RegistroEspecialista.jsx.

**Diagrama de secuencia y capturas:**

![Diagrama de secuencia: Verificar especialista](diagramas/secuencia/casos-de-uso/verificar_especialista.png)

*Diagrama de secuencia: Verificar especialista.*

![Captura: verificación de la cédula por el administrador](img/cu04_verificar.png)

*Captura: el administrador ejecuta verificar(servicio) y resuelve la
solicitud.*

## CU-05 Reservar cita

La reserva es atómica: si dos pacientes piden el mismo horario al mismo
tiempo, uno obtiene 201 y el otro 409, y el especialista recibe un solo
correo.

**Precondición:** especialista verificado con horarios libres futuros.

**Flujo principal**

1.  El paciente elige especialista y horario (GET
    /api/especialistas/:id/horarios).

2.  Con POST /api/citas, en una transacción, la API bloquea el horario
    con SELECT … FOR UPDATE, comprueba que siga LIBRE, lo marca
    RESERVADO y crea la cita PENDIENTE.

3.  El especialista de la cita se copia del horario bloqueado; nunca se
    recibe del cliente.

4.  Después del COMMIT se envía el aviso por correo al especialista.

5.  El especialista confirma la cita (PATCH /api/citas/:id/confirmar):
    pasa a CONFIRMADA y el paciente recibe un correo. Mientras la cita
    no esté cancelada, el especialista puede ver la evaluación del
    paciente.

**Flujos alternos**

| Situación                                                                                                        | Respuesta                                            |
|------------------------------------------------------------------------------------------------------------------|------------------------------------------------------|
| Horario ya reservado                                                                                             | 409 y la interfaz pide otro horario                  |
| Especialista no verificado u horario ya pasado                                                                   | 409                                                  |
| Horario inexistente                                                                                              | 404                                                  |
| Cancelación de una cita PENDIENTE o CONFIRMADA por el paciente o el especialista (PATCH /api/citas/:id/cancelar) | La cita pasa a CANCELADA y el horario vuelve a LIBRE |
| Falla el correo                                                                                                  | La reserva se conserva                               |
| Otro especialista intenta ver la evaluación                                                                      | 403                                                  |

**Código:** backend/src/routes/citas.js,
backend/src/routes/especialistas.js (agenda),
frontend/src/pages/Reservar.jsx, frontend/src/pages/MisCitas.jsx,
frontend/src/pages/PanelEspecialista.jsx.

**Diagrama de secuencia y capturas:**

![Diagrama de secuencia: Reservar cita](diagramas/secuencia/casos-de-uso/reservar_cita.png)

*Diagrama de secuencia: Reservar cita.*

![Captura: horarios libres del especialista](img/cu05_horarios.png)

*Captura: horarios libres del especialista.*

![Captura: confirmación de la reserva](img/cu05_confirmacion.png)

*Captura: confirmación de la reserva.*

## Diferencias con los diagramas y pruebas

El código es la fuente de verdad; los diagramas de secuencia muestran el
flujo base y el código agrega los pasos que el sistema necesita. Los 5
diagramas de este documento son los del equipo, sin cambios.

- **Autenticación y archivos:** los diagramas usan Supabase Auth y
  Supabase Storage. El código hace el registro y la sesión con bcrypt +
  JWT, y guarda el documento de la cédula como liga en
  solicitud_verificacion.documento_url.

- **Pasos agregados:** consentimiento de datos de salud (CU-01, CU-02),
  alerta de riesgo que interrumpe la evaluación (CU-02) y transacción
  con bloqueo en la reserva (CU-05).

- **Verificación:** el paso verificar(servicio) informa al
  administrador, pero no cambia el estado; la decisión siempre es suya.

Cada caso tiene pruebas de aceptación contra PostgreSQL real
(backend/test/casos-de-uso.test.js); la batería completa pasa 14 de 14
(10 pruebas de casos de uso y agenda, y 4 del motor de recomendación y
las escalas).

| Caso  | Qué comprueba la prueba                                                                                                             |
|-------|-------------------------------------------------------------------------------------------------------------------------------------|
| CU-01 | Consentimiento obligatorio, mayoría de edad, correo duplicado (409), hash bcrypt, login                                             |
| CU-02 | Puntajes CESD-7 y GAD-7, nivel orientativo, 15 respuestas, alerta de riesgo con GAD-7 omitido, 403 sin consentimiento               |
| CU-03 | Exige evaluación, filtros por modalidad y presupuesto, orden por disponibilidad, solo verificados, lista vacía con mensaje |
| CU-04 | Una solicitud a la vez, solo el administrador aprueba, lector QR solo acepta ligas oficiales, rechazo con motivo y correo           |
| CU-05 | Dos reservas simultáneas (una gana), correo, confirmación, acceso a la evaluación, cancelar libera el horario                       |
