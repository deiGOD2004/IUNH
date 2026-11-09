# IUHN · Primera versión (MVP)

Plataforma web de salud emocional que conecta pacientes con especialistas verificados.
Esta versión implementa 5 casos de uso sobre la base de datos v2 (`db/iuhn_db_v2.dbml`).

| Caso de uso | Actor | Objetivo específico |
|---|---|---|
| CU-01 Registrarse con consentimiento e iniciar sesión | Paciente | 1 |
| CU-02 Contestar la evaluación emocional de 3 pasos | Paciente | 1 |
| CU-03 Verificar la cédula del especialista | Especialista, Administrador | 2 |
| CU-04 Recibir especialistas recomendados | Paciente | 3 |
| CU-05 Reservar una cita | Paciente, Especialista | 4 |

## Requisitos

- Node.js 20 o superior
- PostgreSQL 14 o superior (o Docker)

## Puesta en marcha

```bash
# 1. Base de datos
docker compose up -d            # o usa tu propio PostgreSQL

# 2. API
cd backend
cp .env.example .env            # ajusta DATABASE_URL y JWT_SECRET
npm install
npm run db:init                 # crea el esquema desde db/schema.sql (borra el anterior)
npm run db:seed                 # datos de demostración
npm run dev                     # http://localhost:3000

# 3. Frontend (otra terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Cuentas de demostración (contraseña `Iuhn2026!`):

| Rol | Correo |
|---|---|
| Administrador | admin@demo.iuhn.mx |
| Paciente | paciente@demo.iuhn.mx |
| Especialista verificada | laura@demo.iuhn.mx |
| Especialista pendiente | paola@demo.iuhn.mx |

Sin SMTP configurado, los correos se escriben en la consola de la API.

## Pruebas

```bash
cd backend
DATABASE_URL=postgres://postgres:postgres@localhost:5432/iuhn_test npm test
```

Las pruebas borran y recrean la base indicada: usa una base exclusiva para pruebas.

## Documentación

Todo el material del proyecto está en [`docs/`](docs/README.md): protocolo, modelo E-R, casos de uso y diagramas.

## Estructura

```
docs/          documentos y diagramas
db/            esquema SQL (v2) y DBML
backend/src/
  routes/      auth (CU-01), evaluaciones (CU-02, CU-04), verificacion (CU-03),
               especialistas (directorio y agenda), citas (CU-05)
  services/    escalas, motorRecomendacion, verificacion, correo
  scripts/     initDb, seed
backend/test/  pruebas de aceptación y unitarias
frontend/src/  React + Vite
```

## Pendiente para siguientes versiones

- Consulta automática al Registro Nacional de Profesionistas (hoy pasa a revisión manual).
- Cifrado de respuestas en reposo y despliegue con HTTPS (RNF-04).
- Cotejar los textos de CESD-7, GAD-7 e ítem 9 del PHQ-9 con las versiones publicadas.
- Blog, reportes y revocación del consentimiento desde la interfaz.
