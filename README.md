# Servicios públicos — plataforma distribuida

Aplicación académica de gestión de clientes, servicios domiciliarios, consumos,
facturas y PQRS. El repositorio está organizado en cuatro carpetas ejecutables
independientemente: autenticación, servicios públicos, reportes/IA y React.

## Arquitectura local

```text
React :5173
  ├─ Auth :3001 ── PostgreSQL/Supabase (authentication)
  ├─ Servicios :3000 ── PostgreSQL/Supabase (servicios_publicos)
  │                    └─ Open-Meteo (clima; tolerante a fallas)
  └─ Reportes :3002 ── HTTPS → Servicios (JWT reenviado)
                       └─ Gemini (borradores; fallback local)
```

En local, configure `SERVICE_API_URL=http://localhost:3000`. En producción
configúrelo con la URL HTTPS pública. Las carpetas sustituyen temporalmente a
las ramas independientes que exige la entrega; al publicar en Git, coloque el
contenido de cada carpeta en su rama correspondiente.

Las cuentas OAuth y los clientes registrados son entidades separadas. Para
mantener el alcance sin roles de esta evaluación, cualquier cuenta autenticada
puede administrar el catálogo completo de clientes; no se guarda una relación
de propiedad entre cuenta y cliente.

## Componentes

| Componente | Carpeta | Puerto | Responsabilidad |
|---|---|---:|---|
| Autenticación | `auth-service/` | 3001 | OAuth 2.0 Google, códigos de un solo uso, JWT |
| Servicios públicos | `public-services/` | 3000 | Clientes, servicios, consumos, facturas, PQRS |
| Reportes e IA | `reports-service/` | 3002 | Tres reportes PDF, integración Gemini |
| Interfaz | `frontend/` | 5173 | Aplicación React/Vite |

Cada backend tiene su propio `package.json`, `.env.example`, `.gitignore`,
comando `npm start` y organización por capas `routes → middleware →
controllers → services → repositories/models`.

## Requisitos

- Node.js 20.12+ y npm.
- PostgreSQL en Supabase (o PostgreSQL local para desarrollo).
- Credenciales OAuth de Google y, opcionalmente, una clave Gemini.
- Clave JWT compartida por los tres servicios.

## Instalación local

1. Ejecute `parametrization/schema.sql` en el SQL Editor de Supabase.
2. Copie cada `.env.example` a `.env` en `auth-service/`,
   `public-services/` y `reports-service/`; use los mismos `JWT_SECRET` y
   `DATABASE_URL` en auth/servicios.
3. Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y las URL de callback.
   En Google Cloud agregue `http://localhost:3001/api/auth/google/callback`
   como URI de redirección autorizada y `http://localhost:5173` como origen.
4. En cada backend, ejecute `npm install` y luego `npm start`.
5. En `frontend/`, copie `.env.example` a `.env`, ejecute `npm install` y
   `npm run dev`.

Todos los secretos se cargan desde `.env` (excluido por `.gitignore`). El
frontend usa `VITE_*` únicamente para URLs públicas; nunca para secretos.

## Variables de entorno

Consulte cada `.env.example`. `DATABASE_URL` debe apuntar al pooler de Supabase
con SSL. Para Render use el pooler en modo sesión (5432); para Vercel use modo
transacción (6543) y desactive prepared statements. `JWT_SECRET` debe ser una
clave aleatoria larga idéntica en los tres servicios. Open-Meteo no requiere
clave; Gemini es opcional, con texto alternativo cuando no hay clave/cuota.

## API principal

Todas las rutas salvo salud y OAuth público requieren `Authorization: Bearer
<JWT>`.

| Servicio | Rutas |
|---|---|
| Auth | `GET /api/auth/google`, `GET /api/auth/google/callback`, `POST /api/auth/oauth/token`, `GET /api/auth/oauth/resultado`, `GET /api/auth/perfil` |
| Negocio | `/api/clientes`, `/api/servicios`, `/api/consumos`, `/api/facturas`, `/api/pqrs` (ver handlers en `public-services/src/routes/`) |
| Reportes | `GET /api/reportes/factura/:facturaId`, `GET /api/reportes/consumos/:clienteId`, `GET /api/reportes/pqrs` |

Los endpoints de reportes obtienen datos exclusivamente por HTTP desde el
microservicio de servicios públicos y reenvían el JWT. En local se permite
HTTP solo para `localhost`; producción debe usar HTTPS.

## Patrones implementados

| Patrón | Servicio y archivo | Problema que resuelve / justificación |
|---|---|---|
| Repository | Servicios, `src/repositories/business.repository.js` | Aísla SQL parametrizado de la lógica de negocio y controladores. |
| Strategy | Servicios, `src/services/rates/` | Calcula tarifas por tipo de servicio sin mezclar reglas en el flujo de facturación. |
| Adapter | Servicios, `src/integrations/openMeteo.adapter.js` | Convierte la respuesta externa de Open-Meteo a un dato de clima del dominio. |
| Circuit Breaker | Servicios, `src/integrations/circuitBreaker.js` | Pausa llamadas repetidas a clima cuando falla; el registro del consumo continúa. |
| Facade | Reportes, `src/services/report.facade.js` | Coordina consulta remota, texto de IA y generación del PDF. |

## API externa e IA

Open-Meteo proporciona temperatura media diaria según las coordenadas del
cliente; el valor se guarda con el consumo y aparece en historial/PDF. Si falla,
se registra el error en el backend y se conserva `null`. Gemini recibe
información resumida de consumos/clima o de PQRS abiertas; el borrador se marca
como sugerido por IA y no cambia el estado de la PQRS.

## PDF

Los tres reportes se generan con `pdfkit` instalado desde npm y se envían como
`application/pdf` con `Content-Disposition: attachment`. Se incorporan título,
fecha, correo del solicitante, paginación y “Sin registros” cuando corresponde.

## Pruebas y despliegue

Ejecute `npm test` dentro de cada backend para validaciones unitarias. Despliegue
cada carpeta como proyecto independiente en Render o Vercel y defina su `PORT`
y variables en el panel. En Vercel adapte el arranque a funciones serverless;
en Render el servidor Express puede ejecutarse directamente con `npm start`.
Configure CORS con los dominios reales y mantenga los cuatro componentes
activos para la evaluación.

La colección Postman inicial está en `postman/servicios-publicos.postman_collection.json`.
No se incluyen direcciones de despliegue, credenciales, capturas ni PDFs de
ejemplo porque requieren cuentas y datos reales del aprendiz.

## Guion de exposición (5 minutos)

1. (45 s) Tres servicios: identidad, negocio y reportes, aislados por
responsabilidad y configuración.
2. (60 s) OAuth Authorization Code: `state` persistido, callback, código de
   un uso y canje por JWT firmado HS256.
3. (45 s) Open-Meteo enriquece consumos; Circuit Breaker permite registrar aun
   si clima falla.
4. (45 s) Gemini propone tendencias/recomendaciones y borradores revisables,
   nunca respuestas automáticas al usuario.
5. (60 s) Repository, Strategy, Adapter, Circuit Breaker y Facade en sus flujos.
6. (45 s) JWT se verifica en cada servicio; reportes consulta negocio por
   HTTPS y reenvía el token.
7. (40 s) Decisión de resiliencia: clima/IA pueden fallar sin detener el caso
   principal, mientras errores internos no filtran SQL ni trazas.
