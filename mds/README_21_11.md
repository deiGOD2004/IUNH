# IUHN · Bitácora de trabajo del 21/11/2026

Resumen de lo que se revisó, se cambió y se verificó en el proyecto, y cómo probar el sistema con Supabase.

---

## 1. Contexto del proyecto

IUHN es una plataforma web de orientación en salud mental. El paciente contesta una evaluación de tamizaje (CESD-7, GAD-7 y un ítem de riesgo), recibe especialistas verificados ordenados por compatibilidad y reserva citas con bloqueo atómico del horario.

**Stack:** React 18 + Vite (frontend), Node.js 20 + Express 4 (backend), PostgreSQL alojado en Supabase, pruebas con `node:test` + Supertest.

**Estructura principal:**

```
backend/src/     routes · services · middleware · scripts · db.js
backend/test/    casos-de-uso.test.js (aceptación) · motor.test.js (unitarias)
frontend/src/    App · api.js · auth.jsx · supabase.js · pages/
db/              schema.sql · iuhn_db.dbml
docs/            diagramas, capturas y documentos de metodología
mds/             documentación de trabajo (este archivo)
```

---

## 2. Revisión inicial del repositorio

- Historial: 4 commits, rama limpia salvo un cambio sin commitear en `backend/src/db.js`.
- El cambio sin commitear activaba SSL de forma incondicional con `rejectUnauthorized: false`. Eso rompe el PostgreSQL local de Docker (no tiene SSL) y acepta cualquier certificado. Se corrigió (ver sección 4).
- La base de datos real es **PostgreSQL 17.12 en Supabase** (pooler `aws-0-us-east-2.pooler.supabase.com:5432`, proyecto `ungrjikvvsqayjlctuvi`). El README decía PostgreSQL 16.
- `backend/.env` no está en el historial de git (está ignorado por `.gitignore`).

---

## 3. Análisis del documento de requerimientos (V3 corregida)

Se leyó el PDF `Proyecto IUHN Requerimientos y Planificación (V3 corregida) (1) (2).pdf` (ubicado en `C:\Users\GIAN\Downloads`, 35 páginas). Puntos principales:

- **Alcance MVP:** RF-01 a RF-10 y RF-12. Fuera del MVP: RF-11 (chat), pagos, videollamada, notificaciones push.
- **Arquitectura:** 3 niveles + MVC. Supabase para PostgreSQL, Auth y Storage.
- **RNF clave:** RNF-03 (contraseñas gestionadas por Supabase Auth), RNF-10 (RLS y acceso restringido al PEE), RNF-11 (cifrado en reposo y registro de accesos), RNF-12 (transparencia algorítmica y disclaimer).

**Brechas detectadas entre el documento y la implementación:**

| Tema | Documento V3 | Estado antes de hoy |
|---|---|---|
| Autenticación | Supabase Auth | JWT propio + bcrypt |
| Archivos de cédula | Supabase Storage privado | Solo URL de texto |
| RLS | Tablas sensibles con RLS | No existe en el esquema |
| Cifrado del PEE | Obligatorio | No implementado |
| Blog (RF-08, RF-09) | Dentro del MVP | No implementado |
| Panel del especialista (RF-10) | Visualizaciones y notificaciones | Solo citas y agenda |
| Etiqueta Premium | Mencionada en RF-05 y Sprint 6 | No implementada |
| Reserva atómica | Restricción de unicidad en BD | `FOR UPDATE` en código, sin constraint |

**Inconsistencias del documento** (para corregir antes de entregar):

- Falta la sección RF-06, aunque se referencia.
- Numeración de CU inconsistente entre el catálogo y los detalles; aparecen CU-16 y CU-17 sin definir.
- Nombre del proyecto: IUNH e IUHN.
- Portada dice "Propuesta V1" en un archivo V3.
- Portada lista 4 integrantes; el Anexo A lista 5.
- Premium aparece en RF-05 pero RNF-12 prohíbe que altere el orden.

---

## 4. Cambios realizados

### 4.1 Base de datos

- `db/schema.sql`:
  - `usuario.contrasena_hash` pasa a ser nullable.
  - Nueva columna `usuario.auth_user_id uuid UNIQUE`, que enlaza con `auth.users.id` de Supabase.
- `db/iuhn_db.dbml`: reflejo de los mismos cambios.
- `backend/src/db.js`: SSL condicional.
  - `DATABASE_SSL=true|false` tiene prioridad.
  - Si no está definido, se desactiva para `localhost` y se activa para cualquier otro host.

### 4.2 Autenticación con Supabase (backend)

- **`backend/src/services/supabase.js`** (nuevo): crea dos clientes.
  - Cliente de autenticación con la anon/publishable key.
  - Cliente admin con la service_role/secret key (solo servidor).
- **`backend/src/services/authProvider.js`** (nuevo): abstracción del proveedor.
  - `AUTH_PROVIDER=supabase` (por defecto): crea usuarios, inicia sesión y valida tokens con Supabase.
  - `AUTH_PROVIDER=local`: bcrypt + JWT propio. Solo para pruebas automáticas sin red.
  - Los errores de login devuelven siempre "Correo o contraseña incorrectos", sin revelar qué dato falló.
- **`backend/src/routes/auth.js`** (reescrito):
  - Registro de paciente y especialista: crea la cuenta en Auth y el perfil en `usuario` dentro de una transacción. Si la transacción falla, elimina la cuenta de Auth para no dejar huérfanos.
  - Login: valida credenciales con Supabase y luego busca el perfil por `auth_user_id`.
  - `GET /api/auth/yo`: devuelve el perfil del token actual.
- **`backend/src/middleware/auth.js`** (reescrito): en **cada petición**:
  1. Valida el token con Supabase (o JWT local).
  2. Busca el usuario en la base por `auth_user_id`.
  3. Comprueba que exista y que `estado_cuenta = 'ACTIVA'`. Si no, responde 403.
  4. Deduce el rol de las tablas de subtipo, no del token.

### 4.3 Frontend

- **`frontend/src/supabase.js`** (nuevo): cliente de Supabase con la anon key. Si faltan variables, la app compila y muestra un error claro.
- **`frontend/src/auth.jsx`** (reescrito):
  - Sesión gestionada por Supabase, con refresco automático de token.
  - Escucha `onAuthStateChange`.
  - Carga el perfil con `/api/auth/yo`.
  - Al recibir un 401 cierra sesión.
  - Elimina la sesión antigua de `localStorage`.
  - Expone `cargando` para no redirigir antes de tiempo.
- **`frontend/src/api.js`**: los errores HTTP incluyen `status`.
- **`frontend/src/App.jsx`**: `Protegida` espera a que termine `cargando`.
- **`Login.jsx`, `RegistroPaciente.jsx`, `RegistroEspecialista.jsx`**: usan `entrar` / `entrarConSesion`.

### 4.4 Scripts y configuración

- **`backend/src/scripts/migrarAuth.js`** (nuevo, comando `npm run db:migrar-auth`):
  - Añade `auth_user_id` si no existe y permite `contrasena_hash` nulo. No borra datos.
  - Para cada usuario sin vínculo, busca o crea su cuenta en Auth y guarda el `uuid`.
  - Contraseña para cuentas nuevas: `Iuhn2026!` (configurable con `MIGRAR_AUTH_PASSWORD`).
- **`backend/.env.example`**: añade `DATABASE_SSL`, `AUTH_PROVIDER`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- **`frontend/.env.example`** (nuevo): `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- **`backend/.env`**: se añadieron claves vacías de Supabase. **Pendiente de llenar.**
- **`backend/package.json`**: script `db:migrar-auth`. Dependencia `@supabase/supabase-js@2`.
- **`frontend/package.json`**: dependencia `@supabase/supabase-js@2`.

### 4.5 Pruebas

- **`backend/test/casos-de-uso.test.js`**:
  - Fuerza `AUTH_PROVIDER=local` para no depender de la red.
  - Nueva prueba **RNF-10**: una cuenta suspendida recibe 403 aunque su token siga vigente.

### 4.6 Documentación

- **`README.md`**:
  - Stack y seguridad actualizados (Supabase Auth en lugar de JWT + bcrypt).
  - Pasos de ejecución con variables de Supabase y `db:migrar-auth`.
  - Badge de pruebas: 13 pasan.
  - Tabla de pruebas con la fila RNF-10.

---

## 5. Verificación realizada

| Verificación | Resultado |
|---|---|
| `npm test` (backend, con PostgreSQL temporal y `AUTH_PROVIDER=local`) | **13/13 pasan** |
| `npm test` con `motor.test.js` aislado | 4/4 pasan |
| Carga de `src/app.js` | Correcta |
| Función `crearUsuarioAuth` y `verificarToken` en modo local | Correcta (hash bcrypt y token válido) |
| `npm run build` (frontend) | Correcto (186 kB) |
| Login real contra Supabase | **No ejecutado**: faltan las llaves en `.env` |
| Migración `db:migrar-auth` sobre Supabase | **No ejecutada** |

**Notas sobre la verificación:**

- Las pruebas de aceptación se corrieron contra un PostgreSQL 17 temporal en el puerto 55432, para no tocar la base de Supabase. Ese servidor ya fue detenido y eliminado.
- La base local de Windows en el puerto 5432 rechazó el usuario `postgres` con contraseña `postgres`. No se investigó más.
- Docker no está disponible en esta máquina.

---

## 6. Cómo probar el sistema con Supabase

### 6.1 Recomendación previa

`npm run db:init` y `npm run db:seed` **borran y recrean el esquema `public`**. No los ejecutes contra el proyecto que usas en serio.

Lo más seguro es crear un proyecto gratuito de prueba en Supabase (por ejemplo `iuhn-test`) y usar sus llaves mientras pruebas.

Además, `npm test` también ejecuta `initDb.js`. Si el `.env` apunta a Supabase y no defines `DATABASE_URL` en la terminal, `dotenv` carga la URL del `.env` y **se borra la base de producción**. Por eso las pruebas automáticas siempre deben correrse con una `DATABASE_URL` de prueba definida explícitamente en la sesión.

### 6.2 Llaves

En Supabase: **Project Settings → API**.

- `Project URL` → `SUPABASE_URL` / `VITE_SUPABASE_URL`
- `anon` o `publishable` → `SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY`
- `service_role` o `secret` → `SUPABASE_SERVICE_ROLE_KEY` (solo backend)

Nunca pongas la service_role en el frontend ni la subas a git.

### 6.3 Configuración

`backend/.env`:

```env
DATABASE_URL=postgresql://postgres.<ref>:<clave>@aws-0-us-east-2.pooler.supabase.com:5432/postgres
DATABASE_SSL=true
AUTH_PROVIDER=supabase
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_ANON_KEY=<anon o publishable>
SUPABASE_SERVICE_ROLE_KEY=<service_role o secret>
JWT_SECRET=cambia-esto
PORT=3000
CORS_ORIGIN=http://localhost:5173
```

`frontend/.env`:

```env
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon o publishable>
```

### 6.4 Pasos

**Paso 1. Base de datos (solo en el proyecto de prueba):**

```bash
cd backend
npm run db:init
npm run db:seed
```

**Paso 2. Vincular cuentas con Supabase Auth (seguro en cualquier base):**

```bash
npm run db:migrar-auth
```

Añade la columna `auth_user_id` si falta, permite `contrasena_hash` nulo y crea o vincula las cuentas demo en Auth. No borra datos. Si lo repites, debe responder "ya vinculado".

**Paso 3. Arrancar:**

```bash
# Terminal 1
cd backend && npm run dev        # http://localhost:3000

# Terminal 2
cd frontend && npm run dev       # http://localhost:5173
```

**Paso 4. Probar la API (PowerShell):**

```powershell
# Login correcto -> rol PACIENTE
$r = Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/auth/login `
  -ContentType "application/json" `
  -Body '{"correo":"paciente@demo.iuhn.mx","contrasena":"Iuhn2026!"}'
$r.usuario.rol

# Ruta protegida con token -> perfil
Invoke-RestMethod -Uri http://localhost:3000/api/auth/yo `
  -Headers @{ Authorization = "Bearer $($r.token)" }

# Contraseña incorrecta -> 401
try { Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/auth/login `
  -ContentType "application/json" -Body '{"correo":"paciente@demo.iuhn.mx","contrasena":"mala"}' }
catch { $_.Exception.Response.StatusCode.value__ }

# Sin token -> 401
try { Invoke-RestMethod -Uri http://localhost:3000/api/auth/yo }
catch { $_.Exception.Response.StatusCode.value__ }
```

**Paso 5. Probar el frontend:**

| Caso | Resultado esperado |
|---|---|
| `paciente@demo.iuhn.mx` | Va a `/paciente` |
| `laura@demo.iuhn.mx` | Va a `/especialista` |
| `admin@demo.iuhn.mx` | Va a `/admin` |
| Contraseña incorrecta | "Correo o contraseña incorrectos" |
| Recargar estando dentro | Sigue dentro sin pedir login |
| Cerrar sesión y entrar a `/paciente` | Redirige a `/login` |
| Registrar paciente nuevo | Entra y llega a la evaluación |

**Paso 6. Registro con cuidado:** registrar crea una cuenta real en Supabase Auth. Usa un correo de prueba como `test+01@tudominio.mx` y elimínalo después desde **Authentication → Users** y las filas de la base (`consentimiento_datos_salud`, `paciente`, `usuario`, en ese orden). En el proyecto de prueba no hace falta limpiar.

### 6.5 Pruebas automáticas (sin Supabase)

```powershell
cd backend
$env:DATABASE_URL = "postgres://postgres:postgres@localhost:5432/iuhn_test"
$env:DATABASE_SSL = "false"
$env:AUTH_PROVIDER = "local"
$env:JWT_SECRET = "test"
npm test
```

Debe dar **13 pruebas pasando**. Usa un PostgreSQL vacío (en Docker: `docker compose up -d`).

```bash
cd frontend && npm run build     # debe compilar sin errores
```

---

## 7. Pendientes

**Bloqueantes para probar con Supabase:**

1. Llenar `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` en `backend/.env`.
2. Crear `frontend/.env` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Ejecutar `npm run db:migrar-auth` y revisar el resumen.

**Pendientes del proyecto:**

- Prueba automática del login contra Supabase real (script de humo que no toque el esquema).
- Pruebas de frontend (Vitest o Playwright). Hoy solo se verifica que compile.
- RLS en las tablas sensibles (RNF-10) y cifrado del PEE (RNF-11).
- Blog (RF-08, RF-09) y panel del especialista con métricas y notificaciones (RF-10), o declararlos como recorte formal.
- Subida de cédulas a Supabase Storage con bucket privado y URLs firmadas.
- Restricción de unicidad en `cita.horario_id` para cumplir lo que dice el documento.
- Pruebas de carga con k6 (100 solicitudes concurrentes, RNF-09).
- Corregir las inconsistencias del documento de requerimientos (sección 3).
- Actualizar `docker-compose.yml` o quitarlo si ya no se usa como referencia.

---

## 8. Seguridad: acciones recomendadas

- **Rotar la contraseña de la base de datos** en Supabase. Apareció en texto plano en la salida de una herramienta durante la sesión.
- **Rotar `service_role`** si alguna vez se copió fuera de `.env`.
- Confirmar que `backend/.env` y `frontend/.env` siguen fuera de git (`.gitignore` ya incluye `.env`).
- Cambiar `JWT_SECRET` antes de cualquier despliegue. El valor de `.env.example` es un placeholder.
- No usar `AUTH_PROVIDER=local` en producción. Existe solo para pruebas.

---

## 9. Archivos de esta sesión

**Nuevos:**

- `backend/src/services/supabase.js`
- `backend/src/services/authProvider.js`
- `backend/src/scripts/migrarAuth.js`
- `frontend/src/supabase.js`
- `frontend/.env.example`
- `mds/README_21_11.md` (este archivo)

**Modificados:**

- `backend/src/db.js`
- `backend/src/routes/auth.js`
- `backend/src/middleware/auth.js`
- `backend/test/casos-de-uso.test.js`
- `backend/package.json` y `backend/package-lock.json`
- `backend/.env.example`
- `backend/.env` (solo claves vacías de Supabase)
- `frontend/src/auth.jsx`
- `frontend/src/api.js`
- `frontend/src/App.jsx`
- `frontend/src/pages/Login.jsx`
- `frontend/src/pages/RegistroPaciente.jsx`
- `frontend/src/pages/RegistroEspecialista.jsx`
- `frontend/package.json` y `frontend/package-lock.json`
- `db/schema.sql`
- `db/iuhn_db.dbml`
- `README.md`

**Sin relación con esta sesión:** la carpeta `documentos/` (sin seguimiento en git) contiene accesos directos `.lnk` del equipo. No se modificó.
