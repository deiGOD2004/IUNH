# Despliegue en Render

IUHN se despliega como **un solo servicio web** (la API de Express también entrega el frontend compilado) y **una base de datos PostgreSQL 16**. Al compartir dominio no hace falta configurar CORS ni `VITE_API_BASE`.

> **Desde la integración con Supabase:** la base de datos y la autenticación viven en Supabase. En el servicio web, `DATABASE_URL` es la cadena del pooler de Supabase (no la de `iuhn-db`) y además se capturan `DATABASE_SSL=true`, `AUTH_PROVIDER=supabase`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Ver la tabla de variables en el README.

## Opción A: Blueprint (recomendada)

1. Fusiona el código en `main` (o elige la rama en el paso 3).
2. En Render: **New → Blueprint** y conecta el repositorio. Render lee `render.yaml` y propone `iuhn` (web) e `iuhn-db` (Postgres).
3. Captura las variables marcadas como `sync: false`:
   - `ADMIN_NOMBRE`, `ADMIN_CORREO`, `ADMIN_CONTRASENA` (mín. 8 caracteres): el administrador único.
   - `ESPECIALISTA_PRUEBA_NOMBRE`, `ESPECIALISTA_PRUEBA_CORREO`, `ESPECIALISTA_PRUEBA_CONTRASENA`: cuenta de especialista de prueba.
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`: para enviar correos reales (por ejemplo, Gmail con contraseña de aplicación: `smtp.gmail.com`). Vacíos, los correos solo se escriben en el log.
   - `CORS_ORIGIN` y `SEP_CONSULTA_URL`: déjalos vacíos.
4. **Apply**. El primer arranque crea el esquema y las cuentas; los siguientes solo aplican migraciones pendientes (`npm run db:preparar`, no borra datos).
5. Abre `https://iuhn.onrender.com` (o el nombre que asigne Render) y entra con la cuenta de administrador.

## Opción B: manual

| Paso | Valor |
|---|---|
| New → PostgreSQL | Versión 16, plan Free. Copia la **Internal Database URL**. |
| New → Web Service | Runtime Node, repositorio de IUHN, rama `main` |
| Build Command | `cd frontend && npm ci && npm run build && cd ../backend && npm ci --omit=dev` |
| Start Command | `cd backend && npm run db:preparar && npm start` |
| Health Check Path | `/api/salud` |
| Variables | `DATABASE_URL` (Internal URL), `JWT_SECRET` (texto largo aleatorio), `NODE_VERSION=22` y las del paso 3 |

## Datos de demostración (opcional)

Para cargar los pacientes y especialistas de ejemplo, abre la **Shell** del servicio y corre `cd backend && npm run db:seed`, y después `npm run db:articulo-prueba`. No lo hagas con usuarios reales: `db:seed` crea cuentas con la contraseña conocida `Iuhn2026!`.

## Cosas a saber

- **Fotos de perfil:** se guardan en la BD (tabla `foto_archivo`), porque el disco del servicio se borra en cada despliegue.
- **Google Calendar:** no requiere variables. IUHN genera la liga "Agregar a Google Calendar" y el archivo `.ics`; la sincronización con OAuth está en el roadmap.
- **HTTPS (RNF-04):** Render sirve solo por HTTPS con certificado automático.
- **Plan Free:** el servicio se duerme tras 15 min sin tráfico (el primer acceso tarda unos 30–60 s) y la base de datos gratuita expira a los 30 días; para el piloto conviene el plan Starter de Postgres.
- **Disponibilidad (RNF-02):** agrega un monitor externo (por ejemplo UptimeRobot) a `/api/salud` para medir el 99.5 % mensual.
