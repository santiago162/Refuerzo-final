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

El repositorio está publicado en
`https://github.com/santiago162/Refuerzo-final`. `main` conserva la
documentación, SQL y colección; las cuatro ramas de despliegue ya están
separadas y cada una tiene su aplicación en la raíz. Las carpetas siguen
disponibles en `main` para desarrollo local. En producción, `SERVICE_API_URL`
debe ser la URL HTTPS pública del servicio de negocio.

Las cuentas OAuth y los clientes registrados son entidades separadas. Para
mantener el alcance sin roles de esta evaluación, cualquier cuenta autenticada
puede administrar el catálogo completo de clientes; no se guarda una relación
de propiedad entre cuenta y cliente.

## Componentes

| Componente | Carpeta y rama | Plataforma | URL prevista (pendiente de desplegar) | Responsabilidad |
|---|---|---|---|---|
| Autenticación | `auth-service/` · [`srv-autenticacion`](https://github.com/santiago162/Refuerzo-final/tree/srv-autenticacion) | Render Web | `https://servicios-publicos-auth.onrender.com` | OAuth 2.0 Google, códigos de un solo uso, JWT |
| Servicios públicos | `public-services/` · [`srv-servicios`](https://github.com/santiago162/Refuerzo-final/tree/srv-servicios) | Render Web | `https://servicios-publicos-api.onrender.com` | Clientes, servicios, consumos, facturas, PQRS |
| Reportes e IA | `reports-service/` · [`srv-reportes`](https://github.com/santiago162/Refuerzo-final/tree/srv-reportes) | Render Web | `https://servicios-publicos-reports.onrender.com` | Tres reportes PDF, integración Gemini |
| Interfaz | `frontend/` · [`frontend-react`](https://github.com/santiago162/Refuerzo-final/tree/frontend-react) | Render Static Site | `https://servicios-publicos-web.onrender.com` | Aplicación React/Vite |

El despliegue de Render se preconfiguró en `render.yaml` para estas ramas. Las
URLs definidas son las esperadas por la plantilla; después de aplicar el
Blueprint confirma las URLs asignadas por Render y actualiza las variables si
Render asigna un dominio diferente.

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

Ejecute `npm test` dentro de cada backend para validaciones unitarias. Para
iniciar el despliegue en Render, abra **New → Blueprint**, seleccione este
repositorio y aplique `render.yaml`. Render pedirá las variables marcadas
`sync: false`: use la misma `DATABASE_URL` y el mismo `JWT_SECRET` en auth y
servicios; reutilice ese `JWT_SECRET` también en reportes. La clave Gemini es
opcional. En Google Cloud registre como redirect URI
`https://servicios-publicos-auth.onrender.com/api/auth/google/callback` y como
origen autorizado `https://servicios-publicos-web.onrender.com`. Si Render
asigna otras URLs, actualice `GOOGLE_CALLBACK_URL`, `APP_REDIRECT_URL`,
`ALLOWED_ORIGIN`, `SERVICE_API_URL` y las `VITE_*`, y vuelva a desplegar.

La colección Postman inicial está en `postman/servicios-publicos.postman_collection.json`.
No se incluyen direcciones de despliegue, credenciales, capturas ni PDFs de
ejemplo porque requieren cuentas y datos reales del aprendiz.

## Video de demostración

[Ver el video de demostración del proyecto](videos/node-js-2.mp4)

El archivo se almacena con Git LFS debido a su tamaño.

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
