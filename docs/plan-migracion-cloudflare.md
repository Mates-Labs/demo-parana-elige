> **ARCHIVADO: descartado por decisión del usuario (09/12/2026). El plan vigente es `docs/plan-supabase.md`. Este archivo queda solo como referencia histórica.**

# Plan de arquitectura: migración a Cloudflare y lanzamiento comercial

> Paraná Elige (`Mates-Labs/demo-parana-elige`). Base: `main` @ `d8a66e6`. Fecha del plan: 09/12/2026.
> Autor: `@architect`. Este documento **no** es código: es el plan ejecutable que siguen `backend-specialist`, `developer`, `frontend-specialist`, `demanding-client-qa` y `devops-deployer`.
> Los números de Cloudflare se verificaron en la documentación oficial el 09/12/2026. Lo que no se pudo verificar está marcado **[sin verificar]**.

---

## Índice

- [Resumen ejecutivo](#resumen-ejecutivo)
- [A. Auditoría de lo que existe](#a-auditoría-de-lo-que-existe)
- [B. Arquitectura objetivo en Cloudflare](#b-arquitectura-objetivo-en-cloudflare)
- [C. Autenticación sin Supabase](#c-autenticación-sin-supabase)
- [D. Modelo de datos D1](#d-modelo-de-datos-d1)
- [E. Contratos y capa de datos](#e-contratos-y-capa-de-datos)
- [F. Seguridad y privacidad](#f-seguridad-y-privacidad)
- [G. Límites del plan gratuito](#g-límites-del-plan-gratuito-de-cloudflare)
- [H. Plan de ejecución](#h-plan-de-ejecución-por-fases)
- [I. Monetización y arranque](#i-monetización-y-arranque-borrador)
- [J. Riesgos y decisiones abiertas](#j-riesgos-y-decisiones-abiertas)

---

## Resumen ejecutivo

| Decisión | Elección | Por qué (una línea) |
|---|---|---|
| Runtime | **Cloudflare Workers** con **`@opennextjs/cloudflare`** (OpenNext) | Soporta todas las versiones de Next 16, `"use cache"`, PPR e ISR. vinext todavía no tiene Cache Components ni PPR completos, y este repo usa `cacheComponents: true`. |
| Plan de Workers | **Workers Paid (USD 5/mes) desde el lanzamiento** (PREGUNTA ABIERTA 1) | El plan Free da **10 ms de CPU por invocación** y **100.000 requests/día**. Un render de Next con RSC suele pasar los 10 ms y un pico viral supera las 100k. Hasta el lanzamiento se puede trabajar en Free. |
| Base de datos | **D1** (SQLite) | Relacional: el voto único, los rankings y la moderación necesitan `UNIQUE`, FK, triggers y window functions. |
| Archivos | **R2**: un bucket privado para pendientes y otro público para aprobadas | No cobra egress. Las fotos pendientes nunca son públicas. |
| Caché de Next | Incremental cache en **R2** + tag cache en **D1** + queue en **Durable Object** | Es la receta que OpenNext recomienda para sitios chicos con revalidación. |
| Rankings | Tabla `ranking_cache` precalculada por **Cron** cada 5 min + `"use cache"` | Una visita lee 1 fila de D1 o nada (hit de caché). Votar no invalida la caché en cada clic. |
| Auth | **Arctic** (OAuth Google con PKCE) + **sesiones propias en D1** | Agrega poco al bundle (el límite de Free es 3 MiB comprimido), no tiene magia y la cookie es `HttpOnly`. Auth.js y Better Auth suman peso y abstracciones que acá no hacen falta. |
| Admin | Lista `ADMIN_EMAILS` (email verificado de Google), revisada en cada acción + **Cloudflare Access** en `/admin` como segunda capa | No hay roles en la base que sincronizar ni nadie que pueda darse admin. |
| Anti-bots | **Turnstile** en votar, reseñar, proponer, reclamar y reportar + binding **Rate Limiting** | Es gratis, invisible para la mayoría y se verifica en el servidor. |
| Reseñas | Propias: 1 a 5 estrellas + texto de hasta 500 caracteres, **pre-moderadas al lanzamiento** | Reemplazan el rating de Google, que se copió sin permiso. |
| Mapa | **Protomaps (PMTiles) en R2** con `protomaps-leaflet` (PREGUNTA ABIERTA 6) | Los planes gratis de MapTiler y Stadia son no comerciales y los servidores de OSM no admiten tráfico alto. |
| Analítica | **Cloudflare Web Analytics** (sin cookies) + **Workers Logs / Workers Observability** con alertas | Gratis, sin banner de cookies y sin datos personales. |
| Modo simulación | Se reemplaza por **D1 local (miniflare) + semilla demo + ingreso de desarrollo** | Una sola implementación y no dos. La simulación en `localStorage` se borra en la fase 6. |

**Lo que necesita el usuario y cuándo** (detalle en [H.0](#h0-lo-que-necesita-el-usuario-y-cuándo)): cuenta Cloudflare + `wrangler login` (fase 0), cliente OAuth de Google (fase 1), widget de Turnstile (fase 2), dominio propio en Cloudflare (antes de la fase 6), y la decisión sobre Workers Paid (antes del lanzamiento). **Nunca se piden secretos por chat**: el usuario los carga con `wrangler secret put` o en el panel.

---

## A. Auditoría de lo que existe

### A.1 Mapa del código actual

| Área | Dónde | Estado |
|---|---|---|
| Lecturas públicas (simulación) | `src/lib/simulacion/consultas.ts` | **Es lo que usa la web hoy.** Funciones síncronas que arman rankings con votos fijos. |
| Escrituras (simulación) | `src/lib/simulacion/store.ts` | Sesión, votos y propuestas en `localStorage`. Incluye "quitar voto" (`quitado`), que **no existe** en el backend real. |
| Datos de lugares | `src/lib/simulacion/datos.ts` (~55 lugares OSM/Wikimedia) + `lugares-google.ts` (~245 lugares, generado por `scripts/importar-google.mjs`) | Unos 300 lugares reales. Los de Google traen `rating`, `resenas` y `maps` (place_id), que **no se pueden conservar**. |
| Lecturas reales (sin usar) | `src/lib/datos/*` (categorías, lugares, ranking, temporada, usuario, admin, mapeos) | Están completas sobre Supabase, con `"use cache"` + `cacheTag`. |
| Acciones reales (sin usar) | `src/lib/acciones/*` (votar, participación, admin, común, ingreso-dev) | Están completas sobre Supabase: validaciones, mensajes y `Resultado<T, C>`. |
| Auth | `src/lib/auth.ts`, `src/lib/admins.ts`, `src/lib/supabase/*`, `src/app/auth/*`, `src/proxy.ts` | Supabase Auth con Google + `ADMIN_EMAILS` sincronizado a `perfiles.rol`. |
| Base de datos | `supabase/migrations/*.sql` (5 migraciones, 1.333 líneas) | 13 tablas, vistas `ranking` y `totales_categoria`, `emitir_voto()`, anti-fraude, RLS y Storage. |
| Admin UI | `src/app/admin/*` | Resumen, lugares (lista y editor), moderación de lugares, categorías y fotos. |
| Legal | `src/app/privacidad/page.tsx` | Solo privacidad. Faltan términos, cookies, bases del ranking y normas de reseñas. |
| SEO | `src/lib/seo.ts`, `generateMetadata` en lugar y ranking | Faltan `sitemap.ts`, `robots.ts`, JSON-LD y OG por categoría. |
| Google Maps (a eliminar) | `EstrellasGoogle.tsx`, `lib/google.ts` (`FECHA_CONSULTA_GOOGLE`), campos `ratingGoogle/resenasGoogle/mapsUrl` en `tipos.ts`, `mapeos.ts` (`SIN_DATOS_GOOGLE`), `AccionesLugar.tsx`, `ExploradorRanking.tsx`, `ExploradorMapa.tsx`, `lugar/[slug]/page.tsx`, `mapa/page.tsx` | Se elimina en la fase 3 (ver D.6). |

### A.2 Qué cubre cada requisito hoy

| Requisito | Qué hay | Se reutiliza | Se reescribe |
|---|---|---|---|
| **(1) Voto real** | `emitir_voto()` en Postgres: rate limit, temporada, validaciones, `FOR UPDATE`, historial y `detectar_anomalias()`. `acciones/votar.ts` con códigos y mensajes. Restricción `UNIQUE (usuario, categoría, temporada)`. | Las reglas de negocio completas, los códigos `CodigoErrorVoto`, los mensajes, `ResultadoVoto`, `ajustes_antifraude` (umbrales y valores por defecto) y `anular_votos_alerta()` como lógica. | Pasar plpgsql a TypeScript + `D1.batch()` (transaccional). El conteo pasa a triggers de SQLite. El rate limit pasa del Postgres al binding. Realtime se reemplaza por caché + polling. Se agrega **quitar voto** (la UI ya lo usa). |
| **Auth** | Supabase Auth + Google, `obtenerUsuarioActual()`, `requerirUsuario()`, `requerirAdmin()`, `proxy.ts` y el ingreso de desarrollo. | La API pública de `auth.ts` (mismos nombres y tipos `UsuarioActual`), `emailsAdmin()` y `esEmailAdmin()`, y el patrón del `proxy.ts`. | El proveedor (Arctic + sesiones D1). Se elimina `sincronizarRol()`: ya no hay rol en la base. |
| **Admin** | `acciones/admin.ts` (moderar lugar, categoría y foto; guardar lugar; categorías; temporadas; alertas; borrar ejemplos) y `datos/admin.ts` + UI. | La UI de `/admin`, las validaciones y los mensajes de `acciones/admin.ts`, y los tipos `LugarAdmin`, `FotoAdmin`, `AlertaAdmin`, etc. | Las consultas (SQL D1 en lugar del cliente Supabase). Se suman reseñas, reportes, solicitudes de dueños y auditoría. |
| **Moderación** | El enum `estado_moderacion`, los triggers `proteger_moderacion` y `limitar_pendientes` y la RLS. | Los estados y el límite de pendientes (10 lugares y 20 fotos por persona). | En D1 no hay RLS: **toda la autorización vive en la capa de servicio** (ver F.2). |
| **(5) Propuestas** | `proponerLugar()` en `acciones/participacion.ts`: lugar `pendiente` + `lugar_categorias` pendientes. Hoja de UI `HojaPropuesta`. | El modelo (una propuesta es un lugar `pendiente`), la validación y la UI. | El SQL, más Turnstile y la detección de duplicados (nombre parecido o coordenadas a menos de 50 m). |
| **(5) Reclamo de dueños / corrección / baja** | No existe. | — | Nuevo: tablas `solicitudes` y `lugar_responsables`, flujo y panel. |
| **(6) Fotos** | Compresión WebP en el navegador (`lib/cliente/fotos.ts`), subida firmada a Storage, buckets `fotos-pendientes` / `fotos` y moderación. | La compresión en el cliente, el modelo `fotos` (crédito, portada, estado) y la UI de moderación. | El almacenamiento pasa a R2 (subida a través del Worker), con validación por magic bytes y variantes 640/1280. |
| **(2) Reseñas propias** | No existe (hay estrellas de Google). | — | Nuevo: tablas `resenas` y `reportes`, agregados en `lugares` y UI. |
| **(7) Contacto y horarios** | `whatsapp` e `instagram` en `lugares`. | Esas columnas y sus `CHECK`. | Se agregan `telefono`, `web`, `horarios` (JSON validado) y `rubro`. |
| **(8) SEO** | `metadatosPagina()` y `generateMetadata` en 2 rutas. | `lib/seo.ts`. | Nuevo: sitemap, robots, JSON-LD, paginación y OG por categoría. |
| **(9) Analítica y alertas** | No existe. | — | Nuevo: Web Analytics, Workers Logs y Observability con alertas. |
| **(3) Legal** | `/privacidad`. | La estructura de página. | Se reescribe privacidad y se agregan `/terminos`, `/cookies`, `/bases`, `/normas` y `/datos-personales`. |

**Conclusión:** se aprovecha cerca del 60 % del trabajo de backend: las reglas, las validaciones, los mensajes, los tipos y toda la UI de admin y participación. Se reescribe todo lo que hablaba con Supabase (cliente, RPC, RLS, Storage, Auth y Realtime). `supabase/` queda como referencia hasta la fase 6 y después se borra (sigue en el historial de git).

---

## B. Arquitectura objetivo en Cloudflare

### B.1 Cómo correr Next 16.5 en Cloudflare

Lo verificado el 09/12/2026:

| Opción | Estado | Para este repo |
|---|---|---|
| **`@opennextjs/cloudflare`** | "All minor and patch versions of Next.js 16 … are supported". Soporta `"use cache"` (Composable Caching), PPR, ISR y Server Actions. `proxy.ts` es **experimental** desde la 1.20.3. Tamaño máximo del Worker: **3 MiB comprimido en Free y 10 MiB en Paid**. | **Elegida.** |
| vinext (Vite) | Es la que Cloudflare recomienda para proyectos **nuevos**. La doc dice que "full `cacheComponents` behavior is still incomplete", que PPR y Cache Components están entre los "remaining gaps" y que `next/image` no optimiza en build. Advierte "with caution" para producción. | No, porque el repo depende de `cacheComponents` y `partialPrefetching`. Se reevalúa con `npx vinext check` cuando cierre esos gaps. |
| Adapter API oficial de Next (`adapterPath`) | La doc de Next 16.5 (`node_modules/next/dist/docs/app/getting-started/deploying.md`) dice que "Cloudflare and Netlify are working on verified adapters". Todavía no hay uno publicado. | Futuro: se migra cuando salga el adapter verificado de Cloudflare. |
| Pages + `output: "export"` | Estático: sin Server Actions ni auth. | Descartada. |

**Riesgos de OpenNext y cómo mitigarlos (los valida la fase 0 antes de tocar nada más):**

1. **CPU de 10 ms en Free.** Un render RSC con datos frescos supera los 10 ms con facilidad. *Mitigación:* hacer caché agresiva y medir en staging con Workers Observability. *Gate:* si más del 1 % de las requests da `exceededCpu`, se pasa a Workers Paid (USD 5) antes del lanzamiento.
2. **Tamaño del Worker en Free (3 MiB comprimido).** Next 16 + React 19 + motion/leaflet del lado servidor puede quedar cerca del límite. *Mitigación:* que `leaflet`, `lenis` y `motion` queden solo en el cliente (`dynamic(..., { ssr: false })` donde ya se hace), usar Arctic y no Auth.js, y revisar el bundle con `wrangler deploy --dry-run --outdir`. *Gate:* si pasa de 3 MiB, Workers Paid.
3. **`proxy.ts` experimental en OpenNext.** *Mitigación:* el proxy solo hace un chequeo **barato** (si existe la cookie de sesión en `/admin`, `/mi-cuenta` y `/dueños`). La autorización real va en el layout y en cada acción. Si el proxy falla en la fase 0, se borra y se usa solo la verificación en el layout: no se pierde seguridad.
4. **Prerender en el build con D1.** Con `cacheComponents`, `next build` prerenderiza las funciones `"use cache"`, y en el build D1 apunta a la base **local** (vacía). *Mitigación (se valida en el spike):* las lecturas públicas se cachean con `"use cache"` pero las páginas que dependen de datos hacen `await connection()` antes de pedirlos, así el contenido se genera en runtime y queda en la incremental cache (R2). La alternativa es buildear con el binding D1 `remote: true` (lee producción en el build). Se decide en la fase 0 según lo que mida el spike.
5. **`next/image`.** OpenNext necesita Cloudflare Images para optimizar. *Decisión:* `images.loader = "custom"` con un loader que elige variantes **pre-generadas** (640w y 1280w en WebP) al subir o al aprobar la foto. Así no hay costo por transformación. Wikimedia y los avatares de Google se sirven con `unoptimized`.

**Fallbacks en orden:** (a) Workers Paid USD 5/mes si fallan el CPU o el tamaño; (b) vinext si OpenNext rompe Cache Components y vinext ya los soporta; (c) reescribir las rutas con datos como dinámicas sin `cacheComponents` (más CPU, más simple). **No** se vuelve a Vercel Hobby: es solo para uso no comercial.

### B.2 Topología

```
                          ┌──────────────── Cloudflare (zona: dominio propio) ────────────────┐
 Navegador ── HTTPS ──►   │ Workers Static Assets (/_next/static, /public)  ◄── sin invocar Worker │
                          │                                                                    │
                          │ Worker "parana-elige" (OpenNext)                                    │
                          │   ├─ fetch: páginas RSC, Server Actions, Route Handlers            │
                          │   ├─ scheduled (cron */5): ranking_cache + anti-fraude + limpieza  │
                          │   ├─ bindings:                                                      │
                          │   │   DB ............... D1  parana-elige          (datos)          │
                          │   │   NEXT_TAG_CACHE_D1  D1  parana-elige-cache    (tags de Next)   │
                          │   │   NEXT_INC_CACHE_R2_BUCKET  R2 parana-elige-cache               │
                          │   │   NEXT_CACHE_DO_QUEUE  Durable Object (SQLite) revalidación     │
                          │   │   FOTOS ............ R2  parana-elige-fotos     (público)       │
                          │   │   FOTOS_PENDIENTES . R2  parana-elige-pendientes (privado)      │
                          │   │   MAPA ............. R2  (puede ser el mismo de fotos, prefijo) │
                          │   │   RL_VOTOS, RL_FORMULARIOS, RL_AUTH  Rate Limiting               │
                          │   │   WORKER_SELF_REFERENCE  service binding (OpenNext)             │
                          │   └─ secrets: GOOGLE_CLIENT_SECRET, TURNSTILE_SECRET_KEY, …         │
                          │ R2 custom domain: fotos.<dominio>  → bucket FOTOS                   │
                          │ Cloudflare Access → /admin*                                         │
                          │ Web Analytics (beacon sin cookies)                                  │
                          └────────────────────────────────────────────────────────────────────┘
                 Google OAuth (accounts.google.com)  ·  Turnstile siteverify
```

**Cron en el mismo Worker:** OpenNext permite un *custom worker* (`worker.ts`) que reexporta el `fetch` del handler generado y agrega `scheduled`. El `scheduled`:
1. Recalcula `ranking_cache` de las categorías con `sucio = 1` (SQL directo sobre `env.DB`).
2. Corre `detectarAnomalias()` sobre la ventana de los últimos 10 y 60 minutos.
3. Invalida la caché de Next de esas categorías llamando a su propio `fetch` con `POST /api/interno/revalidar` y el header `x-cron-secret` (comparación en tiempo constante). Esa ruta ejecuta `revalidateTag("ranking:<id>")`.
4. Limpieza diaria (a las 03:00 ART, `0 6 * * *` UTC): sesiones vencidas, `votos_historial` de más de 18 meses (anonimizado, ver F.6), propuestas rechazadas de más de 90 días y fotos pendientes huérfanas en R2.

*Fallback:* si el custom worker choca con la versión de OpenNext, se usa un Worker aparte (`parana-elige-cron`) con los mismos bindings D1, que llama por HTTPS a `/api/interno/revalidar`. Free permite 5 cron triggers por cuenta y se usan 2.

### B.3 Caché: que los rankings no peguen a D1 en cada visita

Hay tres niveles:

| Nivel | Qué | Duración | Invalidación |
|---|---|---|---|
| 1. `ranking_cache` (D1) | JSON listo con puestos, porcentajes, `votosSemana` y total. **1 fila por categoría y temporada.** | Hasta el próximo cron (≤ 5 min). | El trigger de votos marca `sucio = 1` y el cron recalcula. |
| 2. `"use cache"` de Next (R2 + tag D1) | `obtenerRanking(slug)`, `obtenerLugar(slug)`, categorías, mapa e índice de búsqueda | `cacheLife({ stale: 60, revalidate: 300, expire: 86400 })` para rankings. `"hours"` para categorías y lugares. | `revalidateTag` desde el cron (rankings) o desde las acciones de admin (lugares y categorías). **Nunca por cada voto.** |
| 3. CDN / navegador | Estáticos inmutables. `GET /api/ranking/[slug]/vivo` con `Cache-Control: public, s-maxage=30` y Cache API. | 30 s | TTL |

**"En vivo" sin Supabase Realtime:**
- Quien vota ve su voto **al instante** (actualización optimista, como hace hoy `useRankingVivo`).
- El resto ve los números con un retraso de hasta 5 minutos (cron) más 30 segundos (CDN). Si la pestaña está visible, el ranking hace polling a `/api/ranking/[slug]/vivo` cada 60 s, sin pegar a D1 porque sirve `ranking_cache` desde la Cache API.
- Si más adelante hace falta tiempo real, se usa un Durable Object con WebSocket Hibernation por categoría. Hoy no hace falta.

**Paginación de rankings:** `ranking_cache.datos` guarda **todos** los puestos (≤ 200 por categoría; a ~200 bytes cada uno son ~40 KB, lejos del límite de fila de D1). La página `/ranking/[slug]?pagina=N` corta en memoria (24 por página). Las páginas 2+ tienen `rel=canonical` a sí mismas y `<link rel="prev/next">` no hace falta.

### B.4 Anti-fraude y rate limiting

| Capa | Dónde | Regla |
|---|---|---|
| Identidad | Google OAuth | `email_verified = true` obligatorio para votar, reseñar, proponer y reclamar. |
| Unicidad | D1 `UNIQUE (usuario_id, categoria_id, temporada_id)` | Un voto por persona, categoría y temporada. Se puede cambiar o quitar. |
| Bot | Turnstile (modo *managed*, `action` por formulario) | Se verifica en el servidor con `siteverify`: `success`, `hostname` esperado, `action` esperada y token de un solo uso. En votar alcanza con verificar **1 vez por sesión cada 30 min**: se guarda `sesiones.turnstile_ok_hasta` y no se pide un desafío por cada clic. |
| Velocidad | Binding Rate Limiting (ventana de 10 o 60 s, por ubicación, aproximado) | `RL_VOTOS`: 20/60 s por usuario. `RL_FORMULARIOS`: 5/60 s por usuario. `RL_AUTH`: 10/60 s por IP. Si se pasa, 429 con `Retry-After`. |
| Velocidad estricta | D1 (solo si hace falta) | Si el binding (que es aproximado) deja pasar abuso, se cuenta en `votos_historial` dentro del mismo batch (≤ 20 votos por usuario por hora). |
| Detección | Cron cada 5 min | Se porta `detectar_anomalias()`: *pico* (≥ 25 votos al mismo lugar en 10 min) e *IP repetida* (≥ 8 cuentas con el mismo `ip_hash` en 60 min, umbral alto por el CGNAT). Se agrega *cuenta nueva* (usuario creado hace menos de 10 min que vota 5 o más categorías). Todo editable en `ajustes_antifraude`. |
| Sanción | Admin | Anular los votos de una alerta (no se borran: `anulado = 1`) y suspender la cuenta (`usuarios.estado = 'suspendido'`). |
| IP | Nunca en texto plano | `ip_hash = SHA-256(IP_HASH_SALT + CF-Connecting-IP)`. Retención limitada (ver F.6). |

---

## C. Autenticación sin Supabase

### C.1 Recomendación: Arctic + sesiones propias en D1

| Opción | Pro | Contra | Veredicto |
|---|---|---|---|
| **Arctic + sesiones D1** | Muy chico, sin dependencias pesadas y fácil de auditar. Control total de la cookie y de la revocación. Es el patrón que documenta Lucia v3+. | Hay que escribir unas 150 líneas (sesiones, callback). | **Elegido** |
| Better Auth | Completo (plugins, admin, rate limit) y con adapter D1/Kysely. | Más bundle y más tablas propias. Su modelo de roles se superpone con `ADMIN_EMAILS`. | Reserva si después se agregan email y contraseña o passkeys. |
| Auth.js v5 | Conocido. | Pesado en Workers, adapter D1 poco usado y JWT por defecto (la revocación es más difícil). | No |

### C.2 Flujo

1. `GET /auth/google?siguiente=/ranking/pizzerias` genera `state` y `codeVerifier` (Arctic), los guarda en las cookies `__Host-pe_oauth_state` y `__Host-pe_oauth_verifier` (`HttpOnly; Secure; SameSite=Lax; Max-Age=600`) y redirige a Google con scopes `openid email profile`. `siguiente` se guarda en otra cookie y se valida como **ruta relativa** (empieza con `/` y no con `//`). Así se evita el open redirect.
2. `GET /auth/callback/google` compara `state`, intercambia el `code` con PKCE y lee el `id_token`. Llega directo desde el token endpoint de Google por TLS, así que alcanza con validar `iss`, `aud = GOOGLE_CLIENT_ID`, `exp` y `email_verified`. Después hace upsert de `usuarios` por `google_sub` (no por email, porque el email puede cambiar) y crea la sesión.
3. **Sesión:** el token es aleatorio de 32 bytes (base64url) y va en la cookie `__Host-pe_sesion` (`HttpOnly; Secure; SameSite=Lax; Path=/`). En D1 se guarda **solo el SHA-256 del token** como `sesiones.id`. Dura 30 días deslizantes: si faltan menos de 15 días se extiende, y eso es una escritura cada 15 días como mucho, no por request.
4. **Validación por request:** `obtenerUsuarioActual()` (con `React.cache`) hace 1 consulta `sesiones JOIN usuarios` (~2 filas leídas). Si `usuarios.estado != 'activo'`, la trata como si no hubiera sesión.
5. **Salir:** `POST /auth/salir` (no GET, por CSRF) borra la fila y la cookie. "Cerrar sesión en todos lados" borra todas las sesiones del usuario.
6. **Primer ingreso:** antes de votar se pide aceptar los Términos y la Privacidad (checkbox **no** premarcado). Se guardan `acepto_terminos_version` y `acepto_terminos_en`. Si cambia la versión, se vuelve a pedir.
7. **Ingreso de desarrollo:** se conserva la idea de `HABILITAR_INGRESO_DEV`. Solo existe si `process.env.NODE_ENV === "development"` **y** el binding DB es local (miniflare). Crea la sesión con un email ficticio sin pasar por Google.

### C.3 Admin

- `esAdmin = usuario.email_verificado && ADMIN_EMAILS.includes(usuario.email)`, calculado **en cada request**. No hay columna de rol, así que no hay nada que escalar.
- `requerirAdmin()` en `src/app/admin/layout.tsx` y `adminParaAccion()` **adentro** de cada Server Action de admin (las Server Actions son endpoints públicos).
- Segunda capa recomendada: **Cloudflare Access** (Zero Trust, gratis hasta 50 usuarios [sin verificar el número vigente]) sobre `/admin*` con política "emails = lista". Requiere el dominio en Cloudflare.
- Cada acción de admin escribe en `auditoria`.

### C.4 Reglas de voto

- Un voto por `(usuario, categoría, temporada)`. Solo se puede votar en la **temporada activa y abierta** (`inicia_en ≤ ahora < termina_en`).
- Se puede **cambiar** (cuenta como `cambio` en el historial) o **quitar** (`quitado`: se borra el voto, el historial lo registra y el trigger descuenta).
- Solo se vota a lugares `aprobado` con `lugar_categorias.estado = 'aprobado'`, en una categoría `activa`.
- Los dueños pueden votar como cualquier persona, pero **no** pueden reseñar su propio lugar (se verifica con `lugar_responsables`).
- Los votos de cuentas `suspendido` se anulan en lote desde el admin.

---

## D. Modelo de datos D1

### D.1 Patrones de acceso

| # | Patrón | Frecuencia | Cómo se resuelve |
|---|---|---|---|
| L1 | Ranking de una categoría (puestos + %) | Muy alta | `ranking_cache` (1 fila) + `"use cache"` |
| L2 | Ficha de lugar (datos, fotos, rankings, reseñas publicadas) | Alta | `lugares` por `slug` + `fotos` + `resenas` (paginadas) + `ranking_cache` de sus categorías. Cacheado por tag `lugar:<slug>`. |
| L3 | Mapa (lugares aprobados con coordenadas) | Media | Índice parcial `lugares_mapa_idx`. Cacheado en horas. |
| L4 | Sesión actual | Cada request autenticado | PK `sesiones.id` |
| L5 | Mi voto en una categoría | Alta (con sesión) | `UNIQUE (usuario_id, categoria_id, temporada_id)` |
| E1 | Votar, cambiar o quitar | Alta en picos | `D1.batch` + triggers |
| E2 | Reseñar | Media | `UNIQUE (lugar_id, usuario_id)` |
| A1 | Colas de moderación (lugares, fotos, reseñas, solicitudes, reportes) | Baja | Índices `(estado, creado_en)` |
| C1 | Cron: recalcular rankings sucios | Cada 5 min | `ranking_cache.sucio` + índice del ranking sobre `votos` |

### D.2 Convenciones

- Tablas `STRICT`. Nombres en español, `snake_case`, sin tildes ni ñ (igual que hoy).
- `id TEXT`: **UUIDv7** generado en la app (`src/lib/db/ids.ts`): es ordenable y no enumerable. Excepción: `votos_historial` y `auditoria` usan `INTEGER PRIMARY KEY` interno, que nunca se expone.
- Fechas: `TEXT` ISO-8601 en UTC (`2026-12-09T15:04:05Z`). Por defecto `strftime('%Y-%m-%dT%H:%M:%SZ','now')`. Se comparan como texto.
- Booleanos: `INTEGER CHECK (x IN (0,1))`.
- Dinero (monetización, fase 7): `monto_centavos INTEGER` + `moneda TEXT CHECK (moneda = 'ARS')`.
- D1 aplica las FK por defecto. Las escrituras de varias sentencias van en `env.DB.batch([...])`, que es atómico.
- D1 cuenta como "filas escritas" también **las actualizaciones de índice** [sin verificar el factor exacto en la doc vigente; se mide en el spike]. Por eso los índices son los mínimos necesarios.

### D.3 Migración inicial (`db/migrations/0001_inicial.sql`)

```sql
-- =============================================================================
-- Paraná Elige · D1 · Migración 0001: esquema inicial
-- Portado de supabase/migrations/* (Postgres) a SQLite/D1.
-- Sin RLS: la autorización vive en src/lib/servicios/* (ver plan, F.2).
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- Usuarios y sesiones
-- -----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id                       TEXT PRIMARY KEY,
  google_sub               TEXT NOT NULL UNIQUE,
  email                    TEXT NOT NULL,                          -- PII. Normalizado a minúsculas.
  email_verificado         INTEGER NOT NULL DEFAULT 0 CHECK (email_verificado IN (0,1)),
  nombre                   TEXT CHECK (length(nombre) <= 80),     -- PII
  avatar_url               TEXT CHECK (avatar_url IS NULL OR avatar_url LIKE 'https://%'),
  estado                   TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','suspendido')),
  motivo_suspension        TEXT CHECK (length(motivo_suspension) <= 300),
  acepto_terminos_version  TEXT,
  acepto_terminos_en       TEXT,
  creado_en                TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  ultimo_ingreso_en        TEXT
) STRICT;
CREATE INDEX usuarios_email_idx ON usuarios (email);

CREATE TABLE sesiones (
  id                   TEXT PRIMARY KEY,            -- SHA-256 (hex) del token de la cookie. Nunca el token.
  usuario_id           TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira_en            TEXT NOT NULL,
  turnstile_ok_hasta   TEXT,                        -- evita pedir Turnstile en cada voto
  creado_en            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX sesiones_usuario_idx ON sesiones (usuario_id);
CREATE INDEX sesiones_expira_idx  ON sesiones (expira_en);

-- -----------------------------------------------------------------------------
-- Secciones, categorías y temporadas
-- -----------------------------------------------------------------------------
CREATE TABLE secciones (
  id                 TEXT PRIMARY KEY,
  slug               TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  nombre             TEXT NOT NULL CHECK (length(nombre) BETWEEN 2 AND 40),
  descripcion        TEXT CHECK (length(descripcion) <= 200),
  orden              INTEGER NOT NULL DEFAULT 0,
  imagen_url         TEXT CHECK (imagen_url IS NULL OR imagen_url LIKE '/%' OR imagen_url LIKE 'https://%'),
  imagen_autor       TEXT CHECK (length(imagen_autor) <= 120),
  imagen_licencia    TEXT CHECK (length(imagen_licencia) <= 60),
  imagen_fuente_url  TEXT CHECK (imagen_fuente_url IS NULL OR imagen_fuente_url LIKE 'https://%'),
  creado_en          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;

CREATE TABLE categorias (
  id                 TEXT PRIMARY KEY,
  seccion_id         TEXT NOT NULL REFERENCES secciones (id) ON DELETE RESTRICT,
  slug               TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  nombre             TEXT NOT NULL CHECK (length(nombre) BETWEEN 2 AND 60),
  titulo             TEXT NOT NULL CHECK (length(titulo) BETWEEN 2 AND 80),
  descripcion        TEXT CHECK (length(descripcion) <= 300),
  activa             INTEGER NOT NULL DEFAULT 0 CHECK (activa IN (0,1)),      -- visible y votable
  destacada          INTEGER NOT NULL DEFAULT 0 CHECK (destacada IN (0,1)),
  es_portada         INTEGER NOT NULL DEFAULT 0 CHECK (es_portada IN (0,1)),
  orden              INTEGER NOT NULL DEFAULT 0,
  imagen_url         TEXT CHECK (imagen_url IS NULL OR imagen_url LIKE '/%' OR imagen_url LIKE 'https://%'),
  imagen_autor       TEXT CHECK (length(imagen_autor) <= 120),
  imagen_licencia    TEXT CHECK (length(imagen_licencia) <= 60),
  imagen_fuente_url  TEXT CHECK (imagen_fuente_url IS NULL OR imagen_fuente_url LIKE 'https://%'),
  creado_en          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actualizado_en     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE UNIQUE INDEX categorias_una_portada ON categorias (es_portada) WHERE es_portada = 1;
CREATE INDEX categorias_seccion_idx ON categorias (seccion_id, orden);

CREATE TABLE temporadas (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL CHECK (length(nombre) BETWEEN 2 AND 40),
  inicia_en   TEXT,
  termina_en  TEXT,
  activa      INTEGER NOT NULL DEFAULT 0 CHECK (activa IN (0,1)),
  creado_en   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  CHECK (inicia_en IS NULL OR termina_en IS NULL OR termina_en > inicia_en)
) STRICT;
CREATE UNIQUE INDEX temporadas_una_activa ON temporadas (activa) WHERE activa = 1;

-- -----------------------------------------------------------------------------
-- Lugares
-- -----------------------------------------------------------------------------
CREATE TABLE lugares (
  id                  TEXT PRIMARY KEY,
  slug                TEXT NOT NULL UNIQUE,
  nombre              TEXT NOT NULL CHECK (length(nombre) BETWEEN 2 AND 80),
  descripcion         TEXT CHECK (length(descripcion) <= 1000),
  rubro               TEXT CHECK (length(rubro) <= 40),                  -- "Pizzería", "Mirador"
  etiquetas           TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(etiquetas) AND json_type(etiquetas) = 'array'),
  -- Ubicación (datos factuales)
  direccion           TEXT CHECK (length(direccion) <= 150),
  barrio              TEXT CHECK (length(barrio) <= 60),
  lat                 REAL CHECK (lat BETWEEN -90 AND 90),
  lng                 REAL CHECK (lng BETWEEN -180 AND 180),
  -- Contacto (punto 7). Datos del NEGOCIO, públicos por decisión del responsable.
  telefono            TEXT CHECK (telefono IS NULL OR (telefono GLOB '+[0-9]*' AND length(telefono) BETWEEN 9 AND 16)),
  whatsapp            TEXT CHECK (whatsapp IS NULL OR (whatsapp NOT GLOB '*[^0-9]*' AND length(whatsapp) BETWEEN 8 AND 15)),
  instagram           TEXT CHECK (instagram IS NULL OR (instagram NOT GLOB '*[^A-Za-z0-9._]*' AND length(instagram) BETWEEN 1 AND 30)),
  web                 TEXT CHECK (web IS NULL OR (web LIKE 'https://%' AND length(web) <= 200)),
  -- Horarios: {"zona":"America/Argentina/Buenos_Aires","franjas":[{"dia":1,"abre":"08:00","cierra":"13:00"}],"nota":"..."}
  -- dia 0=domingo..6=sábado; "cierra" < "abre" = cruza medianoche. Validado con Zod en el servidor.
  horarios            TEXT CHECK (horarios IS NULL OR json_valid(horarios)),
  -- Moderación y ciclo de vida
  estado              TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobado','rechazado','baja')),
  motivo_rechazo      TEXT CHECK (length(motivo_rechazo) <= 300),
  baja_motivo         TEXT CHECK (length(baja_motivo) <= 300),
  -- Procedencia de los datos (ver D.6)
  origen              TEXT NOT NULL CHECK (origen IN ('relevamiento_inicial','osm','propuesta','admin','responsable')),
  verificado_en       TEXT,                                   -- última verificación por admin o responsable
  es_ejemplo          INTEGER NOT NULL DEFAULT 0 CHECK (es_ejemplo IN (0,1)),
  -- Reseñas propias (agregado desnormalizado, lo mantienen triggers)
  resenas_cantidad    INTEGER NOT NULL DEFAULT 0 CHECK (resenas_cantidad >= 0),
  resenas_suma        INTEGER NOT NULL DEFAULT 0 CHECK (resenas_suma >= 0),
  -- Monetización (fase 7). NUNCA afecta votos ni orden del ranking.
  destacado_hasta     TEXT,
  propuesto_por       TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  revisado_por        TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  revisado_en         TEXT,
  creado_en           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actualizado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  CHECK ((lat IS NULL) = (lng IS NULL))
) STRICT;
CREATE INDEX lugares_estado_idx      ON lugares (estado, creado_en);
CREATE INDEX lugares_propuesto_idx   ON lugares (propuesto_por, estado);
CREATE INDEX lugares_mapa_idx        ON lugares (estado) WHERE lat IS NOT NULL;
CREATE INDEX lugares_nombre_idx      ON lugares (nombre COLLATE NOCASE);   -- detección de duplicados

CREATE TABLE lugar_categorias (
  lugar_id       TEXT NOT NULL REFERENCES lugares (id) ON DELETE CASCADE,
  categoria_id   TEXT NOT NULL REFERENCES categorias (id) ON DELETE CASCADE,
  estado         TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobado','rechazado')),
  propuesto_por  TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  revisado_por   TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  revisado_en    TEXT,
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  PRIMARY KEY (lugar_id, categoria_id)
) STRICT;
CREATE INDEX lugar_categorias_cat_idx ON lugar_categorias (categoria_id, estado);

-- Responsables verificados de un lugar (dueños/encargados). Muchos a muchos.
CREATE TABLE lugar_responsables (
  lugar_id        TEXT NOT NULL REFERENCES lugares (id) ON DELETE CASCADE,
  usuario_id      TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  rol             TEXT NOT NULL DEFAULT 'dueno' CHECK (rol IN ('dueno','encargado')),
  verificado_por  TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  verificado_en   TEXT NOT NULL,
  PRIMARY KEY (lugar_id, usuario_id)
) STRICT;
CREATE INDEX lugar_responsables_usuario_idx ON lugar_responsables (usuario_id);

-- -----------------------------------------------------------------------------
-- Fotos (R2)
-- -----------------------------------------------------------------------------
CREATE TABLE fotos (
  id                      TEXT PRIMARY KEY,
  lugar_id                TEXT NOT NULL REFERENCES lugares (id) ON DELETE CASCADE,
  clave_r2                TEXT NOT NULL UNIQUE,        -- "l/{lugar_id}/{foto_id}" (sin extensión; variantes -640.webp, -1280.webp)
  ancho                   INTEGER CHECK (ancho > 0),
  alto                    INTEGER CHECK (alto > 0),
  peso_bytes              INTEGER CHECK (peso_bytes > 0 AND peso_bytes <= 2097152),
  texto_alt               TEXT CHECK (length(texto_alt) <= 200),
  origen                  TEXT NOT NULL CHECK (origen IN ('usuario','responsable','admin','licencia_libre')),
  autor                   TEXT CHECK (length(autor) <= 120),
  licencia                TEXT CHECK (length(licencia) <= 60),
  fuente_url              TEXT CHECK (fuente_url IS NULL OR fuente_url LIKE 'https://%'),
  declara_derechos        INTEGER NOT NULL DEFAULT 0 CHECK (declara_derechos IN (0,1)),  -- "la saqué yo / tengo permiso"
  subida_por              TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  estado                  TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobado','rechazado')),
  es_portada              INTEGER NOT NULL DEFAULT 0 CHECK (es_portada IN (0,1)),
  motivo_rechazo          TEXT CHECK (length(motivo_rechazo) <= 300),
  revisado_por            TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  revisado_en             TEXT,
  creado_en               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX fotos_lugar_idx      ON fotos (lugar_id, estado);
CREATE INDEX fotos_estado_idx     ON fotos (estado, creado_en);
CREATE INDEX fotos_subida_por_idx ON fotos (subida_por, estado);
CREATE UNIQUE INDEX fotos_una_portada ON fotos (lugar_id) WHERE es_portada = 1;

-- -----------------------------------------------------------------------------
-- Votos
-- -----------------------------------------------------------------------------
CREATE TABLE votos (
  id              TEXT PRIMARY KEY,
  usuario_id      TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  temporada_id    TEXT NOT NULL REFERENCES temporadas (id) ON DELETE RESTRICT,
  categoria_id    TEXT NOT NULL,
  lugar_id        TEXT NOT NULL,
  ip_hash         TEXT,
  anulado         INTEGER NOT NULL DEFAULT 0 CHECK (anulado IN (0,1)),
  anulado_motivo  TEXT CHECK (length(anulado_motivo) <= 200),
  creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actualizado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE (usuario_id, categoria_id, temporada_id),
  FOREIGN KEY (lugar_id, categoria_id) REFERENCES lugar_categorias (lugar_id, categoria_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX votos_ranking_idx ON votos (temporada_id, categoria_id, lugar_id) WHERE anulado = 0;

-- Historial (auditoría + detección). usuario_id sin FK: se anonimiza al borrar la cuenta (ver F.6).
CREATE TABLE votos_historial (
  id                 INTEGER PRIMARY KEY,
  usuario_id         TEXT,
  temporada_id       TEXT NOT NULL,
  categoria_id       TEXT NOT NULL,
  lugar_id           TEXT,                 -- NULL en 'quitado'
  lugar_anterior_id  TEXT,
  accion             TEXT NOT NULL CHECK (accion IN ('nuevo','cambio','quitado')),
  ip_hash            TEXT,
  creado_en          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX votos_historial_fecha_idx ON votos_historial (creado_en);
CREATE INDEX votos_historial_usuario_idx ON votos_historial (usuario_id, creado_en);

-- Conteo público (lo mantienen triggers; nadie lo escribe a mano).
CREATE TABLE conteo_votos (
  temporada_id    TEXT NOT NULL,
  categoria_id    TEXT NOT NULL,
  lugar_id        TEXT NOT NULL,
  votos           INTEGER NOT NULL DEFAULT 0 CHECK (votos >= 0),
  PRIMARY KEY (temporada_id, categoria_id, lugar_id)
) STRICT, WITHOUT ROWID;

-- Ranking precalculado: 1 fila por categoría/temporada. La lee la web; la escribe el cron.
CREATE TABLE ranking_cache (
  temporada_id   TEXT NOT NULL,
  categoria_id   TEXT NOT NULL,
  datos          TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(datos)),  -- [{lugar_id, votos, posicion, porcentaje, votos_semana}]
  total_votos    INTEGER NOT NULL DEFAULT 0,
  sucio          INTEGER NOT NULL DEFAULT 1 CHECK (sucio IN (0,1)),
  calculado_en   TEXT,
  PRIMARY KEY (temporada_id, categoria_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX ranking_cache_sucio_idx ON ranking_cache (sucio) WHERE sucio = 1;

-- Triggers de conteo. SQLite no tiene "FOR EACH STATEMENT": van por fila.
-- Si la versión de SQLite de D1 rechaza UPSERT dentro de un trigger, el PR 1.1 lo
-- reemplaza por el par equivalente: INSERT OR IGNORE (..., 0) + UPDATE ... SET votos = votos + 1.
CREATE TRIGGER votos_ai AFTER INSERT ON votos WHEN NEW.anulado = 0
BEGIN
  INSERT INTO conteo_votos (temporada_id, categoria_id, lugar_id, votos)
  VALUES (NEW.temporada_id, NEW.categoria_id, NEW.lugar_id, 1)
  ON CONFLICT (temporada_id, categoria_id, lugar_id) DO UPDATE SET votos = votos + 1;
  INSERT INTO ranking_cache (temporada_id, categoria_id, sucio) VALUES (NEW.temporada_id, NEW.categoria_id, 1)
  ON CONFLICT (temporada_id, categoria_id) DO UPDATE SET sucio = 1 WHERE sucio = 0;
END;

CREATE TRIGGER votos_ad AFTER DELETE ON votos WHEN OLD.anulado = 0
BEGIN
  UPDATE conteo_votos SET votos = max(votos - 1, 0)
   WHERE temporada_id = OLD.temporada_id AND categoria_id = OLD.categoria_id AND lugar_id = OLD.lugar_id;
  UPDATE ranking_cache SET sucio = 1
   WHERE temporada_id = OLD.temporada_id AND categoria_id = OLD.categoria_id AND sucio = 0;
END;

CREATE TRIGGER votos_au AFTER UPDATE OF lugar_id, anulado ON votos
BEGIN
  UPDATE conteo_votos SET votos = max(votos - 1, 0)
   WHERE OLD.anulado = 0
     AND temporada_id = OLD.temporada_id AND categoria_id = OLD.categoria_id AND lugar_id = OLD.lugar_id;
  INSERT INTO conteo_votos (temporada_id, categoria_id, lugar_id, votos)
  SELECT NEW.temporada_id, NEW.categoria_id, NEW.lugar_id, 1 WHERE NEW.anulado = 0
  ON CONFLICT (temporada_id, categoria_id, lugar_id) DO UPDATE SET votos = votos + 1;
  UPDATE ranking_cache SET sucio = 1
   WHERE temporada_id = NEW.temporada_id AND categoria_id = NEW.categoria_id AND sucio = 0;
END;

-- -----------------------------------------------------------------------------
-- Anti-fraude
-- -----------------------------------------------------------------------------
CREATE TABLE alertas_votos (
  id             TEXT PRIMARY KEY,
  tipo           TEXT NOT NULL CHECK (tipo IN ('pico_lugar','ip_repetida','cuenta_nueva')),
  temporada_id   TEXT NOT NULL REFERENCES temporadas (id) ON DELETE CASCADE,
  categoria_id   TEXT REFERENCES categorias (id) ON DELETE CASCADE,
  lugar_id       TEXT REFERENCES lugares (id) ON DELETE CASCADE,
  ip_hash        TEXT,
  usuario_id     TEXT REFERENCES usuarios (id) ON DELETE CASCADE,
  cantidad       INTEGER NOT NULL,
  ventana_desde  TEXT NOT NULL,
  ventana_hasta  TEXT NOT NULL,
  detalle        TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(detalle)),
  estado         TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta','revisada','descartada')),
  nota           TEXT CHECK (length(nota) <= 500),
  revisado_por   TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  revisado_en    TEXT,
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX alertas_votos_estado_idx ON alertas_votos (estado, creado_en);

CREATE TABLE ajustes (
  id                          INTEGER PRIMARY KEY CHECK (id = 1),
  votos_por_hora_usuario      INTEGER NOT NULL DEFAULT 20,
  pico_cantidad               INTEGER NOT NULL DEFAULT 25,
  pico_minutos                INTEGER NOT NULL DEFAULT 10,
  ip_cuentas                  INTEGER NOT NULL DEFAULT 8,
  ip_minutos                  INTEGER NOT NULL DEFAULT 60,
  cuenta_nueva_minutos        INTEGER NOT NULL DEFAULT 10,
  cuenta_nueva_categorias     INTEGER NOT NULL DEFAULT 5,
  max_lugares_pendientes      INTEGER NOT NULL DEFAULT 10,
  max_fotos_pendientes        INTEGER NOT NULL DEFAULT 20,
  resenas_premoderacion       INTEGER NOT NULL DEFAULT 1 CHECK (resenas_premoderacion IN (0,1)),
  resenas_minimo_para_promedio INTEGER NOT NULL DEFAULT 3,
  actualizado_en              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
INSERT INTO ajustes (id) VALUES (1);

-- -----------------------------------------------------------------------------
-- Reseñas propias (punto 2)
-- -----------------------------------------------------------------------------
CREATE TABLE resenas (
  id                 TEXT PRIMARY KEY,
  lugar_id           TEXT NOT NULL REFERENCES lugares (id) ON DELETE CASCADE,
  usuario_id         TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  estrellas          INTEGER NOT NULL CHECK (estrellas BETWEEN 1 AND 5),
  texto              TEXT CHECK (texto IS NULL OR length(texto) BETWEEN 10 AND 500),
  fecha_visita       TEXT CHECK (fecha_visita IS NULL OR fecha_visita GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),  -- "2026-11"
  estado             TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','publicada','rechazada','oculta')),
  motivo_moderacion  TEXT CHECK (length(motivo_moderacion) <= 300),
  marcas_filtro      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(marcas_filtro)),  -- ["insulto","telefono","url"]
  respuesta          TEXT CHECK (respuesta IS NULL OR length(respuesta) <= 500),     -- del responsable verificado
  respuesta_por      TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  respuesta_en       TEXT,
  respuesta_estado   TEXT CHECK (respuesta_estado IS NULL OR respuesta_estado IN ('pendiente','publicada','rechazada')),
  moderada_por       TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  moderada_en        TEXT,
  creado_en          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  editada_en         TEXT,
  UNIQUE (lugar_id, usuario_id)
) STRICT;
CREATE INDEX resenas_lugar_idx   ON resenas (lugar_id, estado, creado_en);
CREATE INDEX resenas_estado_idx  ON resenas (estado, creado_en);
CREATE INDEX resenas_usuario_idx ON resenas (usuario_id);

-- Agregado en lugares: solo cuentan las publicadas.
CREATE TRIGGER resenas_ai AFTER INSERT ON resenas WHEN NEW.estado = 'publicada'
BEGIN
  UPDATE lugares SET resenas_cantidad = resenas_cantidad + 1, resenas_suma = resenas_suma + NEW.estrellas WHERE id = NEW.lugar_id;
END;
CREATE TRIGGER resenas_ad AFTER DELETE ON resenas WHEN OLD.estado = 'publicada'
BEGIN
  UPDATE lugares SET resenas_cantidad = max(resenas_cantidad - 1, 0), resenas_suma = max(resenas_suma - OLD.estrellas, 0) WHERE id = OLD.lugar_id;
END;
CREATE TRIGGER resenas_au AFTER UPDATE OF estado, estrellas ON resenas
BEGIN
  UPDATE lugares SET resenas_cantidad = max(resenas_cantidad - 1, 0), resenas_suma = max(resenas_suma - OLD.estrellas, 0)
   WHERE id = OLD.lugar_id AND OLD.estado = 'publicada';
  UPDATE lugares SET resenas_cantidad = resenas_cantidad + 1, resenas_suma = resenas_suma + NEW.estrellas
   WHERE id = NEW.lugar_id AND NEW.estado = 'publicada';
END;

-- Reportes de contenido (reseña, foto, lugar, respuesta)
CREATE TABLE reportes (
  id              TEXT PRIMARY KEY,
  contenido_tipo  TEXT NOT NULL CHECK (contenido_tipo IN ('resena','respuesta','foto','lugar')),
  contenido_id    TEXT NOT NULL,
  usuario_id      TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  motivo          TEXT NOT NULL CHECK (motivo IN ('ofensivo','falso','difamatorio','datos_personales','spam','derechos_autor','otro')),
  detalle         TEXT CHECK (length(detalle) <= 500),
  estado          TEXT NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','resuelto','descartado')),
  resuelto_por    TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  resuelto_en     TEXT,
  creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE (contenido_tipo, contenido_id, usuario_id)
) STRICT;
CREATE INDEX reportes_estado_idx ON reportes (estado, creado_en);

-- -----------------------------------------------------------------------------
-- Solicitudes de responsables y correcciones (punto 5)
-- -----------------------------------------------------------------------------
CREATE TABLE solicitudes (
  id               TEXT PRIMARY KEY,
  tipo             TEXT NOT NULL CHECK (tipo IN ('reclamo','correccion','baja')),
  lugar_id         TEXT NOT NULL REFERENCES lugares (id) ON DELETE CASCADE,
  usuario_id       TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  -- reclamo: {rol, nombre_contacto, telefono_contacto, metodo:"instagram_dm"|"whatsapp"|"email_dominio"|"presencial"}
  -- correccion: {cambios:{campo:valor}, comentario}
  -- baja: {motivo, es_responsable:boolean}
  datos            TEXT NOT NULL CHECK (json_valid(datos)),
  codigo_verif     TEXT,                    -- código corto para verificar por el canal oficial del local
  estado           TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','en_verificacion','aprobada','rechazada')),
  respuesta        TEXT CHECK (length(respuesta) <= 500),
  resuelta_por     TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  resuelta_en      TEXT,
  creado_en        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX solicitudes_estado_idx  ON solicitudes (estado, tipo, creado_en);
CREATE INDEX solicitudes_usuario_idx ON solicitudes (usuario_id);
CREATE INDEX solicitudes_lugar_idx   ON solicitudes (lugar_id);

-- -----------------------------------------------------------------------------
-- Auditoría de acciones administrativas y de responsables
-- -----------------------------------------------------------------------------
CREATE TABLE auditoria (
  id           INTEGER PRIMARY KEY,
  actor_id     TEXT,                         -- sin FK: debe sobrevivir al borrado del actor
  actor_email  TEXT,                         -- solo para admins (rendición de cuentas)
  accion       TEXT NOT NULL,                -- 'lugar.aprobar', 'voto.anular_alerta', 'resena.ocultar'...
  entidad      TEXT NOT NULL,
  entidad_id   TEXT,
  antes        TEXT CHECK (antes IS NULL OR json_valid(antes)),
  despues      TEXT CHECK (despues IS NULL OR json_valid(despues)),
  creado_en    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
) STRICT;
CREATE INDEX auditoria_entidad_idx ON auditoria (entidad, entidad_id, creado_en);
CREATE INDEX auditoria_fecha_idx   ON auditoria (creado_en);
```

**Fuera de la 0001 (migraciones posteriores, expand → contract):**
- `0002_monetizacion.sql` (fase 7): `planes` (id, nombre, precio_centavos, moneda, dias) y `contrataciones` (lugar_id, plan_id, desde, hasta, estado, `referencia_pago` única para idempotencia de webhooks). La columna `lugares.destacado_hasta` ya existe.
- La tabla `revalidations` del tag cache de OpenNext vive en **otra** base (`parana-elige-cache`) y la crea el CLI de OpenNext.

### D.4 Consultas clave

**Recalcular el ranking (cron), por categoría sucia:**

```sql
-- 1) Puestos (lugares aprobados en la categoría, con 0 votos incluidos)
WITH base AS (
  SELECT lc.lugar_id, COALESCE(cv.votos, 0) AS votos
    FROM lugar_categorias lc
    JOIN lugares l ON l.id = lc.lugar_id AND l.estado = 'aprobado'
    LEFT JOIN conteo_votos cv
      ON cv.temporada_id = ?1 AND cv.categoria_id = lc.categoria_id AND cv.lugar_id = lc.lugar_id
   WHERE lc.categoria_id = ?2 AND lc.estado = 'aprobado'
),
semana AS (
  SELECT lugar_id, COUNT(*) AS votos_semana
    FROM votos_historial
   WHERE temporada_id = ?1 AND categoria_id = ?2 AND accion IN ('nuevo','cambio')
     AND creado_en >= strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 days')
   GROUP BY lugar_id
),
total AS (SELECT SUM(votos) AS t FROM base)
SELECT b.lugar_id, b.votos,
       RANK() OVER (ORDER BY b.votos DESC) AS posicion,
       CASE WHEN total.t > 0 THEN CAST(ROUND(b.votos * 100.0 / total.t) AS INTEGER) ELSE 0 END AS porcentaje,
       COALESCE(s.votos_semana, 0) AS votos_semana
  FROM base b CROSS JOIN total LEFT JOIN semana s ON s.lugar_id = b.lugar_id
 ORDER BY b.votos DESC;
-- 2) La app serializa a JSON y hace:
-- UPDATE ranking_cache SET datos = ?, total_votos = ?, sucio = 0, calculado_en = now WHERE temporada_id = ?1 AND categoria_id = ?2;
```

*Nota:* el desempate por nombre (`localeCompare("es")`) se hace en TypeScript al serializar, igual que `ordenarPuestos()` de hoy. La consulta de "semana" se apoya en `votos_historial_fecha_idx`. Si crece, se agrega el índice `(temporada_id, categoria_id, creado_en)`.

**Votar (servicio en TS, un `batch` atómico)** — reemplaza a `emitir_voto()`:

```
0. (fuera del batch) RL_VOTOS.limit({ key: usuario.id }) → 429 si se pasó.
1. SELECT temporada activa/abierta; categoria activa; lugar+lugar_categoria aprobados (1 consulta con JOINs).
2. SELECT voto actual (usuario, categoria, temporada).
3. Según el caso, batch([
     INSERT INTO votos ... ON CONFLICT (usuario_id, categoria_id, temporada_id) DO NOTHING   | nuevo
     UPDATE votos SET lugar_id=?, ip_hash=?, actualizado_en=now WHERE id=? AND lugar_id=?   | cambio (con lugar_id viejo = control optimista)
     DELETE FROM votos WHERE id=? AND lugar_id=?                                              | quitado
     INSERT INTO votos_historial (...)
   ])
4. Si el INSERT/UPDATE afectó 0 filas (carrera entre dos clics), se relee y se devuelve 'sin_cambios'.
```

**Promedio de reseñas que se muestra:** `CASE WHEN resenas_cantidad >= ajustes.resenas_minimo_para_promedio THEN ROUND(resenas_suma * 1.0 / resenas_cantidad, 1) END`.

### D.5 Semilla de categorías y temporada

`db/seeds/0001_base.sql`: las 4 secciones y las 18 categorías de `simulacion/datos.ts` (mismos slugs, para no romper URLs). Solo las de lanzamiento quedan con `activa = 1` (ver I.2). Temporada `2027` activa con las fechas que defina el usuario (PREGUNTA ABIERTA 4).

### D.6 Importar los ~300 lugares actuales y qué pasa con Google

**Script:** `scripts/generar-semilla-d1.ts` (se ejecuta con `npx tsx`; `tsx` como devDependency). Lee `LUGARES_SIM` (que ya fusiona `datos.ts` y `lugares-google.ts`) y escribe `db/seeds/0002_lugares.sql` (idempotente con `INSERT ... ON CONFLICT (slug) DO UPDATE`). Las fotos de Wikimedia se escriben como `fotos` con `origen = 'licencia_libre'`, autor, licencia y fuente. Esas fotos (que hoy están en `public/`) se suben a R2 con un paso del mismo script (`wrangler r2 object put`).

| Campo del relevamiento | Destino | Motivo |
|---|---|---|
| `nombre` | **Se conserva** | Es un hecho: el nombre comercial. Lo curó `importar-google.mjs`. |
| `direccion`, `barrio` | **Se conserva**, con `verificado_en = NULL` | Es un hecho. Se verifica con el reclamo del responsable o en una revisión de admin (ver abajo). |
| `lat`, `lng` | **Se conserva**, con `verificado_en = NULL` | Es un hecho. En lo posible se coteja con OSM. |
| `rubro` (traducido a mano en `RUBROS`) | **Se conserva** como `lugares.rubro` | Clasificación propia. |
| `categoria` (ranking) | **Se conserva** como `lugar_categorias` aprobada | Decisión editorial propia. |
| `rating` (`ratingGoogle`) | **Se elimina** | Es contenido de Google (agregado de reseñas de terceros). Mostrarlo o guardarlo viola los Términos de Google Maps Platform y de Google Maps. |
| `resenas` (`resenasGoogle`) | **Se elimina** | Mismo motivo. |
| `maps` (URL con `place_id`) | **Se elimina** | Se obtuvo sin la API. "Cómo llegar" pasa a armarse con coordenadas: `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}` (Google Maps URLs es un formato público que no necesita clave ni guarda contenido de Google). También se ofrece abrir en OSM. |
| `FECHA_CONSULTA_GOOGLE`, `EstrellasGoogle`, "según Google Maps" | **Se eliminan** del código y de la UI | No se atribuye a Google un contenido que ya no se muestra. |
| Lugares de `PUBLICOS` (OSM) | `origen = 'osm'` | Llevan atribución **"© colaboradores de OpenStreetMap (ODbL)"** en la ficha y en el mapa. Es un "trabajo producido": alcanza con atribuir. |
| Lugares relevados en Maps | `origen = 'relevamiento_inicial'` | En la ficha **no** se atribuye a Google. Se muestra "Datos cargados por Paraná Elige. ¿Es tu local? Reclamá la ficha" y "¿Ves un error? Sugerí una corrección". |

**Riesgo residual (honesto):** la *lista* de ~245 lugares se armó mirando Google Maps sin la API. Nombre, dirección y coordenadas son hechos y no tienen derecho de autor en sí, pero la extracción sistemática puede ir contra los Términos de servicio de Google. **Mitigación recomendada:** (a) un pase de verificación cruzando con OSM y con la cuenta de Instagram o la web oficial de cada local antes de activar su categoría, marcando `verificado_en`; (b) priorizar el reclamo de fichas por parte de los dueños; (c) no volver a correr `importar-google.mjs` (se borra en la fase 6). El usuario decide si acepta ese riesgo o si prefiere reconstruir la lista solo con OSM y propuestas (PREGUNTA ABIERTA 7).

---

## E. Contratos y capa de datos

### E.1 Estructura de carpetas

```
D:\Demo para elije\
├─ wrangler.jsonc                    # NUEVO (config exigida por el stack): bindings, cron, compat flags
├─ open-next.config.ts               # NUEVO (exigido por OpenNext): incrementalCache R2, tagCache D1, queue DO
├─ db/                               # NUEVO: reemplaza a supabase/ (actualizar la regla en CLAUDE.md, ver J)
│  ├─ migrations/0001_inicial.sql    #   esquema D1 (wrangler d1 migrations apply)
│  └─ seeds/
│     ├─ 0001_base.sql               #   secciones, categorías, temporada
│     ├─ 0002_lugares.sql            #   GENERADO por scripts/generar-semilla-d1.ts
│     └─ demo_votos.sql              #   SOLO local/staging: votos de demostración
├─ scripts/
│  ├─ generar-semilla-d1.ts          # NUEVO: simulacion → SQL (sin campos de Google)
│  ├─ subir-fotos-r2.mjs             # NUEVO: public/fotos → R2 (variantes 640/1280)
│  ├─ generar-pmtiles.md             # NUEVO: cómo recortar el extracto de Paraná (si se elige Protomaps)
│  └─ procesar-fotos.mjs             # existe
├─ src/
│  ├─ worker.ts                      # NUEVO: custom worker OpenNext (fetch + scheduled)
│  ├─ proxy.ts                       # se reescribe: solo presencia de cookie en rutas privadas
│  ├─ app/
│  │  ├─ auth/google/route.ts              # NUEVO: inicia OAuth
│  │  ├─ auth/callback/google/route.ts     # reescribe auth/callback
│  │  ├─ auth/salir/route.ts               # pasa a POST
│  │  ├─ api/ranking/[slug]/vivo/route.ts  # NUEVO: JSON cacheado 30 s
│  │  ├─ api/fotos/route.ts                # NUEVO: subida a R2 (POST multipart)
│  │  ├─ api/interno/revalidar/route.ts    # NUEVO: solo cron (x-cron-secret)
│  │  ├─ api/salud/route.ts                # NUEVO: healthcheck sin datos
│  │  ├─ ranking/[slug]/opengraph-image.tsx  # NUEVO: OG por categoría
│  │  ├─ lugar/[slug]/opengraph-image.tsx
│  │  ├─ lugar/[slug]/resenas/page.tsx     # NUEVO: listado paginado
│  │  ├─ responsables/                     # NUEVO: panel del dueño (mis fichas, editar contacto/horarios, responder)
│  │  ├─ admin/{resenas,reportes,solicitudes,alertas,auditoria}/  # NUEVAS secciones del panel
│  │  ├─ (legal)/{terminos,privacidad,cookies,bases,normas,datos-personales}/page.tsx
│  │  ├─ sitemap.ts, robots.ts, manifest.ts
│  ├─ lib/
│  │  ├─ cf.ts                       # NUEVO: getEnv() tipado (getCloudflareContext) + tipos de bindings
│  │  ├─ db/                         # NUEVO: cliente D1, ids (uuidv7), fechas, helpers de batch
│  │  ├─ repos/                      # NUEVO: ÚNICO lugar con SQL. Un archivo por agregado.
│  │  │  ├─ lugares.ts, categorias.ts, ranking.ts, votos.ts, resenas.ts, fotos.ts,
│  │  │  ├─ solicitudes.ts, reportes.ts, usuarios.ts, sesiones.ts, auditoria.ts, alertas.ts
│  │  ├─ servicios/                  # NUEVO: reglas de negocio sin HTTP (votar, reseñar, moderar…)
│  │  ├─ esquemas/                   # NUEVO: Zod (fuente única de tipos de entrada)
│  │  ├─ auth/                       # NUEVO: google.ts (Arctic), sesion.ts, cookies.ts  (auth.ts queda como fachada)
│  │  ├─ seguridad/                  # NUEVO: turnstile.ts, limites.ts (binding), ip.ts (hash), origen.ts
│  │  ├─ moderacion/filtro.ts        # NUEVO: filtro de texto (insultos, teléfonos, URLs, emails, DNI)
│  │  ├─ cron/                       # NUEVO: ranking.ts, antifraude.ts, limpieza.ts
│  │  ├─ datos/*                     # SE CONSERVAN LOS NOMBRES: lecturas "use cache" que llaman a repos/
│  │  ├─ acciones/*                  # SE CONSERVAN LOS NOMBRES: Server Actions que llaman a servicios/
│  │  ├─ tipos.ts, resultado.ts      # se ajustan (sin Google; con reseñas/contacto)
│  │  ├─ supabase/                   # SE BORRA (fase 6)
│  │  └─ simulacion/                 # SE BORRA (fase 6); antes alimenta la semilla
│  └─ components/
│     ├─ resenas/                    # NUEVO
│     ├─ lugares/Contacto.tsx, Horarios.tsx   # NUEVO
│     ├─ seguridad/Turnstile.tsx     # NUEVO (carga perezosa del script)
│     └─ ui/EstrellasGoogle.tsx      # SE BORRA → ui/Estrellas.tsx (propias)
└─ supabase/                         # SE BORRA en la fase 6 (queda en el historial de git)
```

Capas: **`app/` (páginas y rutas) → `lib/acciones` o `lib/datos` → `lib/servicios` → `lib/repos` → D1.** Las páginas nunca importan `repos/`. `servicios/` no conoce `Request` ni cookies: recibe `UsuarioActual` y los datos ya validados.

### E.2 Interfaz única de lectura (`src/lib/datos/*`)

Mantiene los nombres que hoy exponen `simulacion/consultas.ts` y `datos/*`, así el cambio en las páginas es solo de import y `await`. Todas son `async`, `server-only` y `"use cache"` con su tag.

```ts
// src/lib/datos/index.ts (barrel)
export function obtenerSecciones(): Promise<SeccionConCategorias[]>;                 // tag: categorias
export function obtenerCategorias(): Promise<CategoriaConSeccion[]>;                 // tag: categorias
export function obtenerCategoria(slug: string): Promise<CategoriaConSeccion | null>;
export function obtenerCategoriaPortada(): Promise<CategoriaConSeccion | null>;
export function obtenerTemporadaActual(): Promise<TemporadaActual | null>;           // tag: temporada
export function obtenerRanking(slug: string, opciones?: { pagina?: number; porPagina?: number })
  : Promise<RankingCategoria | null>;                                                // tag: ranking:<categoriaId>
export function obtenerTotalesPorCategoria(): Promise<Record<string, number>>;       // tag: rankings
export function obtenerLugar(slug: string): Promise<LugarDetalle | null>;            // tag: lugar:<slug>
export function obtenerSlugsLugares(): Promise<string[]>;                            // tag: lugares (sitemap)
export function obtenerLugaresMapa(): Promise<LugarMapa[]>;                          // tag: lugares
export function obtenerIndiceBusqueda(): Promise<EntradaIndice[]>;                   // tag: rankings
export function obtenerResenas(lugarId: string, cursor?: string)
  : Promise<{ resenas: ResenaPublica[]; siguiente: string | null }>;                 // tag: resenas:<lugarId>
// Con sesión (sin "use cache", dentro de <Suspense>):
export function obtenerMiVoto(categoriaId: string): Promise<{ voto: MiVoto | null } | null>;
export function obtenerMisVotos(): Promise<MiVotoDetalle[] | null>;
export function obtenerMisLugares(): Promise<MiLugar[] | null>;
export function obtenerMisFotos(): Promise<MiFoto[] | null>;
export function obtenerMisResenas(): Promise<MiResena[] | null>;
export function obtenerMisFichas(): Promise<FichaResponsable[] | null>;              // lugares donde soy responsable
export function obtenerMiActividad(limite?: number): Promise<MiActividad[] | null>;
// Admin (requieren admin adentro):
export function obtenerResumenAdmin(): Promise<ResumenAdmin | null>;
export function obtenerColaModeracion<T extends TipoCola>(tipo: T, cursor?: string): Promise<PaginaCola<T>>;
```

**Cambios en `src/lib/tipos.ts`:**

```ts
// SE ELIMINA: DatosGoogle, ratingGoogle, resenasGoogle, mapsUrl, rubroGoogle.
export type Contacto = {
  telefono: string | null;      // E.164: "+543434000000"
  whatsapp: string | null;      // solo dígitos: "5493434000000"
  instagram: string | null;     // usuario sin @
  web: string | null;           // https://
};
export type FranjaHoraria = { dia: 0 | 1 | 2 | 3 | 4 | 5 | 6; abre: `${number}:${number}`; cierra: `${number}:${number}` };
export type Horarios = { zona: "America/Argentina/Buenos_Aires"; franjas: FranjaHoraria[]; nota: string | null };
export type Valoracion = { promedio: number | null; cantidad: number };   // promedio null si cantidad < mínimo
export type OrigenLugar = "relevamiento_inicial" | "osm" | "propuesta" | "admin" | "responsable";

export type Lugar = {
  id: string; slug: string; nombre: string; descripcion: string | null; rubro: string | null;
  etiquetas: string[]; direccion: string | null; barrio: string | null; lat: number | null; lng: number | null;
  contacto: Contacto; horarios: Horarios | null;
  estado: "pendiente" | "aprobado" | "rechazado" | "baja";
  origen: OrigenLugar; verificado: boolean; tieneResponsable: boolean;
  valoracion: Valoracion; destacado: boolean; es_ejemplo: boolean;
};
export type LugarResumen = Pick<Lugar, "id" | "slug" | "nombre" | "barrio" | "direccion" | "lat" | "lng" | "rubro" | "valoracion" | "destacado" | "es_ejemplo"> & { foto: Foto | null };
export type PuestoRanking = { lugar: LugarResumen; votos: number; posicion: number; porcentaje: number; votosSemana: number; etiquetas: string[] };
export type RankingCategoria = { categoria: CategoriaConSeccion; temporada: TemporadaActual | null; puestos: PuestoRanking[]; totalVotos: number; pagina: number; totalPaginas: number; calculadoEn: string | null };
export type ResenaPublica = { id: string; estrellas: 1 | 2 | 3 | 4 | 5; texto: string | null; autor: string /* "Lucía F." */; fechaVisita: string | null; creadaEn: string; respuesta: { texto: string; en: string } | null };
```

`PuestoSim` y `RankingSim` desaparecen: `votosSemana` y `etiquetas` pasan a ser reales.

### E.3 Server Actions (`src/lib/acciones/*`)

Todas devuelven `Resultado<T, C>` (`src/lib/resultado.ts`, ya existe) y **nunca lanzan errores hacia la UI**. Todas hacen, en este orden: validar con Zod `.strict()`, verificar sesión y permiso, rate limit, Turnstile si corresponde, llamar al servicio y registrar auditoría si es de admin o responsable.

| Acción | Entrada (Zod) | Salida `datos` | Códigos de error | Auth | Turnstile | Rate limit |
|---|---|---|---|---|---|---|
| `votar(entrada)` | `{ categoriaId: uuid, lugarId: uuid, turnstile?: string }` | `ResultadoVoto { resultado: "nuevo"\|"cambio"\|"sin_cambios"; categoriaId; lugarId; lugarAnteriorId }` | `sin_sesion, terminos_pendientes, datos_invalidos, limite, turnstile, temporada_cerrada, categoria_inactiva, lugar_invalido, cuenta_suspendida, error` | usuario | 1 vez cada 30 min por sesión | `RL_VOTOS` 20/60 s |
| `quitarVoto(entrada)` | `{ categoriaId: uuid }` | `{ lugarAnteriorId: string }` | `sin_sesion, no_encontrado, temporada_cerrada, limite, error` | usuario | no | `RL_VOTOS` |
| `aceptarTerminos(entrada)` | `{ version: string }` | `null` | `sin_sesion, datos_invalidos` | usuario | no | no |
| `crearResena(entrada)` | `{ lugarId, estrellas: 1..5, texto?: 10..500, fechaVisita?: "YYYY-MM", turnstile }` | `{ id, estado: "pendiente"\|"publicada" }` | `sin_sesion, terminos_pendientes, datos_invalidos, turnstile, limite, ya_existe, es_responsable, lugar_invalido, error` | usuario | sí | `RL_FORMULARIOS` 5/60 s + máximo 10 reseñas por día |
| `editarResena(entrada)` | `{ id, estrellas, texto? }` | `{ estado }` (vuelve a `pendiente` si cambia el texto) | `sin_sesion, no_autorizado, no_encontrado, datos_invalidos, limite` | autor | no | sí |
| `borrarResena(id)` | `uuid` | `null` | `sin_sesion, no_autorizado, no_encontrado` | autor | no | no |
| `responderResena(entrada)` | `{ resenaId, texto: 10..500 }` | `{ estado }` | `sin_sesion, no_autorizado (no es responsable), no_encontrado, datos_invalidos` | responsable | no | sí |
| `reportar(entrada)` | `{ tipo, contenidoId, motivo, detalle?, turnstile }` | `{ id }` | `datos_invalidos, turnstile, limite, ya_existe` | usuario | sí | sí |
| `proponerLugar(entrada)` | `{ nombre, categoriaIds: uuid[1..3], barrio?, direccion?, lat?, lng?, contacto?, comentario?, turnstile }` | `LugarPropuesto { id, slug, nombre, posiblesDuplicados: {slug,nombre}[] }` | `sin_sesion, datos_invalidos, turnstile, limite (pendientes), duplicado_probable, error` | usuario | sí | sí |
| `solicitarReclamo(entrada)` | `{ lugarId, rol, nombreContacto, telefonoContacto, metodo, turnstile }` | `{ id, codigoVerificacion }` (código a enviar desde el canal oficial del local) | `sin_sesion, datos_invalidos, turnstile, ya_es_responsable, solicitud_abierta` | usuario | sí | sí |
| `sugerirCorreccion(entrada)` | `{ lugarId, cambios: Partial<{nombre,direccion,barrio,lat,lng,rubro} & Contacto & {horarios}>, comentario?, turnstile }` | `{ id }` | `sin_sesion, datos_invalidos, turnstile, limite` | usuario | sí | sí |
| `solicitarBaja(entrada)` | `{ lugarId, motivo, turnstile }` | `{ id }` | ídem | usuario | sí | sí |
| `editarFicha(entrada)` | `{ lugarId, descripcion?, contacto?, horarios?, rubro? }` | `null` (se publica directo y queda en auditoría; nombre y ubicación van por `sugerirCorreccion`) | `sin_sesion, no_autorizado, datos_invalidos` | responsable | no | sí |
| `borrarMiCuenta(entrada)` | `{ confirmacion: "BORRAR" }` | `null` (cierra la sesión) | `sin_sesion, datos_invalidos` | usuario | no | no |
| `exportarMisDatos()` | — | `{ url }` o JSON descargable | `sin_sesion` | usuario | no | 1 por día |
| **Admin** `moderarLugar`, `moderarCategoriaDeLugar`, `guardarLugar`, `moderarFoto`, `marcarFotoPortada`, `actualizarCategoria`, `guardarTemporada`, `cerrarTemporada`, `resolverAlerta`, `moderarResena`, `moderarRespuesta`, `resolverReporte`, `resolverSolicitud`, `suspenderUsuario`, `actualizarAjustes`, `marcarVerificado` | Firmas actuales de `acciones/admin.ts` más las nuevas | — | `sin_sesion, no_autorizado, datos_invalidos, no_encontrado, error` | admin | no | no |

`resolverSolicitud` con `tipo = 'reclamo'` y `aprobada` inserta en `lugar_responsables` y cambia `origen` a `'responsable'`. Con `'baja'` y `aprobada` pone `lugares.estado = 'baja'`: el lugar sale de los rankings y sus votos dejan de contar porque `ranking_cache` filtra por `aprobado`. Los votos no se borran.

### E.4 Route Handlers

```ts
// POST /api/fotos  — multipart: { lugarId: uuid, archivo: File(image/webp|jpeg, ≤ 2 MiB), textoAlt?: string, declaraDerechos: "true", turnstile: string }
// Auth: usuario (cookie). Origin == URL_SITIO. RL_FORMULARIOS. Máximo 20 pendientes por usuario.
type RespuestaSubida =
  | { ok: true; datos: { fotoId: string; estado: "pendiente" } }
  | { ok: false; codigo: "sin_sesion" | "datos_invalidos" | "tipo_no_permitido" | "muy_grande" | "limite" | "turnstile" | "error"; mensaje: string };
// 201 | 400 | 401 | 403 (origen) | 413 | 415 | 422 | 429 | 500
// Validación: magic bytes (RIFF....WEBP / FF D8 FF), dimensiones ≤ 4096 px, se descarta EXIF (re-encode en cliente + verificación en servidor).
// Guarda en FOTOS_PENDIENTES con clave "p/{usuarioId}/{fotoId}.webp". Al aprobar, el servicio copia a FOTOS como "l/{lugarId}/{fotoId}-{640|1280}.webp".

// GET /api/ranking/[slug]/vivo  — público
type RespuestaVivo = { calculadoEn: string | null; totalVotos: number; puestos: { lugarId: string; votos: number; posicion: number; porcentaje: number }[] };
// Cache-Control: public, s-maxage=30, stale-while-revalidate=60 · 404 si la categoría no está activa

// GET  /auth/google?siguiente=/ruta     → 302 a Google
// GET  /auth/callback/google?code&state → 302 a `siguiente` · 400 si el state no coincide · 403 si el email no está verificado
// POST /auth/salir                       → 303 a "/" (verifica Origin)
// POST /api/interno/revalidar  { tags: string[] }  — header x-cron-secret · 401 si no coincide · 204
// GET  /api/salud → 200 { ok: true }  (sin datos)
```

### E.5 Modo simulación / desarrollo local

- **Se reemplaza** la simulación en `localStorage` por **D1 local** (miniflare, vía `initOpenNextCloudflareForDev()` en `next.config.ts`) con `db/seeds/*` + `demo_votos.sql`. `npm run db:local` aplica las migraciones y las semillas. `npm run dev` funciona sin cuenta de Cloudflare.
- Ingreso de desarrollo sin Google (C.2 punto 7) para probar como persona común, como responsable y como admin.
- Turnstile en local: claves de prueba oficiales (*always passes*). Son públicas y documentadas por Cloudflare; van en `.env.example` como valores de desarrollo.
- Costo: casi cero, porque se mantiene **una** implementación. Mantener la simulación en paralelo costaría el doble en cada feature. Por eso `src/lib/simulacion/` se usa solo como fuente de la semilla y se borra en la fase 6.

### E.6 Variables de entorno y bindings

| Nombre | Tipo | Público | Uso |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | var | sí | canonical, OG, verificación de Origin |
| `NEXT_PUBLIC_FOTOS_URL` | var | sí | base del dominio de R2 (`https://fotos.<dominio>`) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | var | sí | widget |
| `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` | var | sí | beacon de Web Analytics (si no se usa la inyección automática de la zona) |
| `NEXT_PUBLIC_MAPA_PMTILES_URL` | var | sí | URL del extracto PMTiles (si se elige Protomaps) |
| `GOOGLE_CLIENT_ID` | var | no (no hace falta en el cliente) | OAuth |
| `GOOGLE_CLIENT_SECRET` | **secret** | no | OAuth |
| `TURNSTILE_SECRET_KEY` | **secret** | no | siteverify |
| `IP_HASH_SALT` | **secret** | no | hash de IP (se conserva la del proyecto si ya existe, o se genera nueva) |
| `ADMIN_EMAILS` | **secret** | no | lista de admins |
| `CRON_SECRET` | **secret** | no | `/api/interno/revalidar` |
| `CACHE_PURGE_API_TOKEN`, `CACHE_PURGE_ZONE_ID` | **secret** (opcional) | no | purga automática de CDN de OpenNext (requiere dominio) |
| `HABILITAR_INGRESO_DEV` | var (solo local) | no | ingreso de desarrollo |
| `TERMINOS_VERSION` | var | no | versión vigente de los términos (ej. `2027-01`) |
| Bindings | `DB`, `NEXT_TAG_CACHE_D1`, `NEXT_INC_CACHE_R2_BUCKET`, `NEXT_CACHE_DO_QUEUE`, `WORKER_SELF_REFERENCE`, `FOTOS`, `FOTOS_PENDIENTES`, `RL_VOTOS`, `RL_FORMULARIOS`, `RL_AUTH`, `ASSETS` | — | ver B.2 |

**Se eliminan:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_MAPA_TILES_URL` y `NEXT_PUBLIC_MAPA_TILES_ATRIBUCION` (estas dos últimas solo si se elige Protomaps). En local, los secretos van en `.dev.vars` (no versionado; se agrega a `.gitignore`). Se documentan en `.env.example`, sin valores.

---

## F. Seguridad y privacidad

### F.1 Superficie

Entradas no confiables: Server Actions (todas son endpoints públicos), `/api/fotos` (multipart), `/auth/*` (parámetros de Google), `/api/ranking/*/vivo` (slug), el cuerpo de reseñas, respuestas, propuestas y solicitudes, y los archivos de imagen.

### F.2 Autorización (sin RLS)

- D1 **nunca** se expone al cliente. Todo pasa por `servicios/`, que reciben `UsuarioActual` y verifican la propiedad: reseñas por `usuario_id`, fichas por `lugar_responsables` y fotos pendientes por `subida_por`.
- Las lecturas públicas en `repos/` filtran **siempre** `estado = 'aprobado'` / `'publicada'`. Se agrega un test por repo que intenta leer un pendiente con una consulta pública.
- Mass assignment: los esquemas Zod son `.strict()`. El responsable solo puede editar `descripcion`, `contacto`, `horarios` y `rubro`. `estado`, `origen`, `destacado_hasta` y `es_ejemplo` solo los toca el admin.
- IDOR: cada acción que recibe un ID lo busca **junto con** el dueño (`WHERE id = ? AND usuario_id = ?`) y devuelve `no_encontrado` si no coincide, sin revelar si existe.

### F.3 Validación, CSRF, cabeceras

- Zod en todas las entradas, con límites de longitud, `trim` y normalización de Unicode NFC. Teléfonos en E.164 e Instagram con regex.
- **CSRF:** las Server Actions de Next ya comparan `Origin` con `Host`. En los Route Handlers que mutan (`/api/fotos`, `/auth/salir`) se verifica `Origin === NEXT_PUBLIC_SITE_URL` a mano. Las cookies son `SameSite=Lax` con prefijo `__Host-`.
- **Cabeceras** (en `next.config.ts → headers()` y verificadas con `curl -sI`):
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'nonce-…' https://challenges.cloudflare.com https://static.cloudflareinsights.com; frame-src https://challenges.cloudflare.com; img-src 'self' data: https://fotos.<dominio> https://upload.wikimedia.org https://lh3.googleusercontent.com; connect-src 'self' https://cloudflareinsights.com <pmtiles>; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self' https://accounts.google.com`
  - El nonce se genera en `proxy.ts`. Si el proxy no corre (riesgo B.1-3), la CSP pasa a usar `'strict-dynamic'` con hashes.
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains` (con `preload` solo después de confirmar el dominio), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` (el mapa puede pedir la ubicación).
- **XSS:** el texto de reseñas y respuestas se renderiza como texto, nunca con `dangerouslySetInnerHTML`. Los links de contacto se arman en el servidor (`https://instagram.com/{usuario}`, `https://wa.me/{numero}`) y no se toman URLs libres, salvo `web`, que se valida como `https://` con un host que tenga un punto.
- **SSRF:** ninguna funcionalidad hace fetch a URLs del usuario.

### F.4 Turnstile

- Un widget en modo *managed*, con `action` distinta por formulario: `votar`, `resena`, `propuesta`, `reclamo`, `reporte` y `foto`.
- En el servidor: `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` con `secret`, `response`, `remoteip` e `idempotency_key`. Se exige `success`, `hostname ∈ {dominio, localhost}` y que `action` coincida. Timeout de 5 s y **fail-closed** (si Turnstile no responde, se pide reintentar).

### F.5 Moderación de reseñas (difamación e insultos)

1. **Filtro automático** (`lib/moderacion/filtro.ts`, sin servicios externos): lista de insultos y slurs en español rioplatense (se mantiene en el repo y se puede editar), más detección de teléfonos, emails, URLs, DNI/CUIT y nombres propios con apellido después de palabras como "el mozo", "la dueña", etc. Cada coincidencia agrega una marca en `marcas_filtro`.
2. **Al lanzamiento:** pre-moderación de **todas** las reseñas (`ajustes.resenas_premoderacion = 1`). Las de 1 o 2 estrellas o con marcas se muestran primero en la cola del admin.
3. **Después:** cuando el volumen lo pida, publicación automática de las que no tienen marcas y vienen de cuentas con 7 días o más y al menos una reseña aprobada. El resto se pre-modera y lo publicado se controla con reportes.
4. **Normas públicas** (`/normas`): contar la experiencia propia; sin insultos ni datos personales de empleados; sin acusaciones de delitos (por ejemplo "me robaron" o "intoxicación" se reformulan como experiencia y no como imputación); sin reseñas propias, de competidores ni pagadas; una reseña por lugar.
5. **Aviso y retirada:** cualquier persona, y en especial el local, puede reportar. Una reseña con 3 o más reportes de motivo `difamatorio` o `datos_personales` pasa a `oculta` hasta que la revise el admin. Base legal: la doctrina de la CSJN *Rodríguez c/ Google* (2014) dice que el intermediario responde cuando, con conocimiento efectivo de un contenido manifiestamente ilícito, no lo retira. Por eso el plazo objetivo de revisión es **≤ 72 h**, con registro en `auditoria`.
6. **Derecho de respuesta:** el responsable verificado puede contestar una vez por reseña. La respuesta también se modera.
7. Las reseñas **no** afectan el ranking de votos. Son dos señales separadas y así se dice en `/bases`.

### F.6 Retención, borrado y consentimiento (Ley 25.326)

| Dato | Retención | Al borrar la cuenta |
|---|---|---|
| `usuarios` (email, nombre, avatar) | Mientras la cuenta exista | Se **borra** la fila. Las FK con `CASCADE` borran sesiones, votos, reseñas, reportes propios y responsables. |
| `votos` de la temporada abierta | Mientras dure la temporada | Se borran (cascade) y el trigger descuenta. |
| `votos` de temporadas cerradas | Mientras se publique el ranking histórico | Se borran igual (cascade), pero `ranking_cache` de esas temporadas queda congelado: es un resultado agregado y anónimo. |
| `votos_historial` | 18 meses | Se pone `usuario_id = NULL` (anonimizado) y `ip_hash = NULL`. |
| `ip_hash` en `votos` y `votos_historial` | 90 días: un job diario lo pone en NULL | — |
| `sesiones` | Hasta que vencen (30 días) | Se borran. |
| `fotos` subidas | Mientras el lugar exista | Las pendientes se borran (fila y objeto en R2). Las aprobadas se borran también, salvo pedido explícito de conservarlas (en ese caso pasan a autor "Anónimo"). |
| `solicitudes` | 2 años (prueba de verificación) | `usuario_id = NULL` y se borra `telefono_contacto` de `datos`. |
| `auditoria` | 2 años | El `actor_id` se conserva sin datos personales (no hay FK). |
| Logs de Workers | 7 días (máximo de la plataforma) | Sin IP en texto plano en los logs de la app. |

- **Consentimiento:** al primer ingreso, checkbox no premarcado de Términos + Privacidad, versionado. Las cookies son solo **estrictamente necesarias** (sesión, estado OAuth y Turnstile), así que no hace falta banner de consentimiento. `/cookies` lista cada cookie con nombre, finalidad y duración. Web Analytics no usa cookies.
- **Derechos (ARCO):** en `/mi-cuenta` están "Descargar mis datos" (JSON) y "Borrar mi cuenta". Hay además un email de contacto. Plazos: acceso en 10 días corridos y rectificación o supresión en 5 días hábiles.
- **Transferencia internacional:** Cloudflare procesa datos fuera de Argentina. La política lo informa y se basa en el consentimiento del titular y en las cláusulas contractuales del DPA de Cloudflare (Disposición AAIP 60/2016). Hay que revisarlo con un abogado.
- **Registro de bases de datos (AAIP):** evaluar la inscripción de la base "Usuarios de Paraná Elige" (PREGUNTA ABIERTA 9).
- **Menores:** edad mínima de **13 años** para tener cuenta (es la edad mínima de Google en Argentina [sin verificar]). Reseñar puede exigir 18 años; lo decide el usuario.

### F.7 Textos legales (punto 3)

Las páginas van en `src/app/(legal)/*`, con el layout y la tipografía del sitio, "Última actualización" y versión, y están enlazadas en el `Pie` y en cada formulario.

| Ruta | Contenido mínimo |
|---|---|
| `/terminos` | Titular (`[[COMPLETAR: nombre/razón social, CUIT, domicilio, email]]`), servicio, cuentas, reglas de voto, contenido de usuarios y licencia sobre reseñas y fotos (no exclusiva, para mostrar en el sitio y en redes con crédito), conductas prohibidas, suspensión, responsabilidad (sin cláusulas abusivas, art. 37 de la Ley 24.240), modificaciones, ley argentina y jurisdicción (Paraná, Entre Ríos, sin perjuicio del domicilio del consumidor). |
| `/privacidad` | Se reescribe: responsable, datos (Google: nombre, email, foto y `sub`; hash de IP; contenido), finalidades y base legal, encargados (Cloudflare, Google como proveedor de identidad), transferencia internacional, plazos (F.6), derechos y cómo ejercerlos, **texto obligatorio de la AAIP**, seguridad, menores y cambios. |
| `/cookies` | Tabla: `__Host-pe_sesion` (30 d), `__Host-pe_oauth_state` y `__Host-pe_oauth_verifier` (10 min), cookies de Turnstile (de `challenges.cloudflare.com`, necesarias para la seguridad), Web Analytics (sin cookies). |
| `/bases` | Bases del ranking: quién puede votar, un voto por persona, categoría y temporada, fechas, cómo se cuenta, anti-fraude y anulación, empates, que **los perfiles destacados pagos no alteran el ranking**, que no hay premios ni sorteo (si algún día los hay, hacen falta bases de promoción aparte y revisar la normativa de juegos y promociones de Entre Ríos), y cómo pide la baja un lugar. |
| `/normas` | Normas de reseñas y fotos (F.5) + derechos de autor de las fotos. |
| `/datos-personales` | Formulario o email para ejercer derechos y para pedidos de baja de fichas por parte de quien no tiene cuenta. |

> Estos textos son una base redactada con buenas prácticas y no reemplazan el asesoramiento de un abogado matriculado. Revisalos con un profesional antes de publicarlos.

---

## G. Límites del plan gratuito de Cloudflare

### G.1 Números verificados (09/12/2026)

| Producto | Free | Paid (cuenta USD 5/mes) | Fuente |
|---|---|---|---|
| Workers: requests | **100.000/día** | 10 M/mes incluidos | developers.cloudflare.com/workers/platform/limits, /pricing |
| Workers: CPU por invocación | **10 ms** | hasta 5 min (por defecto 30 s), 30 M CPU-ms/mes incluidos | ídem |
| Workers: subrequests por invocación | 50 | 10.000 | ídem |
| Worker: tamaño comprimido | **3 MiB** | 10 MiB | opennext.js.org/cloudflare |
| Cron Triggers por cuenta | 5 | 1.000 | limits |
| D1: filas leídas | **5 M/día** | 25.000 M/mes incluidas | d1/platform/pricing |
| D1: filas escritas | **100.000/día** | 50 M/mes incluidas | ídem |
| D1: almacenamiento | 5 GB total | 5 GB incluidos + USD 0,75/GB-mes | ídem |
| R2 | 10 GB-mes, 1 M Clase A/mes, 10 M Clase B/mes, **egress gratis** | USD 0,0185/GB-mes, USD 4,50/M A, USD 0,36/M B | r2/pricing |
| KV | 100k lecturas/día, **1.000 escrituras/día** | — | kv/platform/pricing (por eso **no** se usa KV para la caché de Next) |
| Durable Objects (SQLite) | 100k req/día, 13.000 GB-s/día, 5 M filas leídas/día, 100k escritas/día | — | durable-objects/platform/pricing |
| Turnstile | 20 widgets, 10 hostnames por widget | — | turnstile/plans |
| Rate Limiting binding | Ventanas de 10 o 60 s, aproximado y por ubicación | — | rate-limit docs (**disponibilidad en Free [sin verificar]**: se confirma en la fase 0; si no está, se usa el conteo en D1 de B.4) |
| Workers Logs | 7 días de retención | — | workers-logs (**cuota de Free [sin verificar]**) |
| Static Assets | Las requests a estáticos no invocan al Worker | — | **[sin verificar que no cuenten en las 100k]** |
| Web Analytics | Gratis, sin cookies | — | **[sin verificar en esta sesión]** |
| Cloudflare Access | Gratis hasta 50 usuarios | — | **[sin verificar en esta sesión]** |
| Uso comercial en Free | Ninguna página consultada lo prohíbe | — | **[sin verificar explícitamente]** (a diferencia de Vercel Hobby, que sí lo prohíbe) |

### G.2 Estimación para Paraná

Supuestos: Gran Paraná tiene unas 350.000 personas. Un lanzamiento exitoso en una ciudad así: **3.000–8.000 visitas/día** normales y **20.000–40.000 en un pico** (reel viral o nota en medios locales). Una página vista ≈ **4–10 invocaciones del Worker** (HTML/RSC + prefetch de links visibles con `partialPrefetching` + Server Actions + polling si la pestaña está abierta).

| Recurso | Día normal (5k visitas) | Día pico (30k visitas, 8k votos) | Límite Free | Veredicto |
|---|---|---|---|---|
| Requests del Worker | 20k–50k | **120k–300k** | 100k/día | **Free alcanza en días normales y se rompe en un pico.** |
| CPU por request | Hits de caché: ~2–5 ms. Miss de render RSC: **15–60 ms** (se estima; se mide en la fase 0) | — | 10 ms | **Riesgo alto en Free.** |
| D1 filas escritas | ~1k votos × ~10 filas (con índices) + sesiones y reseñas ≈ 12k | 8k × 10 + 5k ≈ **85k** | 100k/día | Justo en el pico. |
| D1 filas leídas | Caché: ~1–3 filas por miss de ranking + sesión 2 + cron ≈ 50k–200k | ~1 M | 5 M/día | Holgado. |
| R2 Clase A (cache de Next + subidas) | Cron 5 min × categorías sucias (≤ 4 al lanzar) ≈ 1,2k/día + subidas | ~3k/día | 1 M/mes (~33k/día) | Holgado. |
| R2 almacenamiento | 300 lugares × ~3 fotos × 2 variantes × ~150 KB ≈ 0,3 GB | — | 10 GB | Holgado. |

**Umbrales para pasar a Paid (USD 5/mes):**
1. Más del 1 % de requests con `exceededCpu` en staging o producción → **antes del lanzamiento** si la fase 0 lo muestra.
2. El Worker comprimido pasa de 3 MiB.
3. Requests diarias por encima de 70.000 tres días seguidos, o cualquier campaña de difusión planificada (reel pagado, nota en medios o acuerdo con influencers).
4. D1 con más de 70.000 filas escritas en un día.

**Recomendación:** desarrollar y probar en Free y **activar Workers Paid la semana del lanzamiento** (USD 5/mes ≈ el costo de un dominio .com.ar al año dividido en meses). Así el sitio no da error 1027 justo en el pico viral, que es cuando más importa.

---

## H. Plan de ejecución por fases

### H.0 Lo que necesita el usuario y cuándo

| Cuándo | Qué | Cómo (sin pasar secretos por chat) |
|---|---|---|
| Antes de la fase 0 | Cuenta de Cloudflare (gratis) y `npx wrangler login` en su PC | Él mismo, en la terminal. |
| Fase 0 | Crear D1 (`parana-elige`, `parana-elige-cache`) y R2 (`parana-elige-fotos`, `parana-elige-pendientes`, `parana-elige-cache`) | El agente devops corre `wrangler d1 create` y `wrangler r2 bucket create` con la sesión del usuario. Los IDs (no son secretos) van a `wrangler.jsonc`. |
| Fase 1 | Cliente OAuth "Web application" en Google Cloud (puede reutilizar el proyecto actual) con redirect URIs `http://localhost:3000/auth/callback/google`, `https://<staging>.workers.dev/auth/callback/google` y `https://<dominio>/auth/callback/google` | Carga el secret con `npx wrangler secret put GOOGLE_CLIENT_SECRET`; en local lo pone en `.dev.vars`. |
| Fase 1 | Generar `IP_HASH_SALT`, `CRON_SECRET` y `ADMIN_EMAILS` | `wrangler secret put …` |
| Fase 2 | Widget de Turnstile (panel → Turnstile → Add widget, hostnames: dominio + workers.dev + localhost) | `wrangler secret put TURNSTILE_SECRET_KEY`. La site key es pública. |
| Antes de la fase 6 | **Dominio propio** (ej. `paranaelige.com.ar` en NIC.ar) con DNS en Cloudflare | El usuario lo compra y cambia los nameservers. Desbloquea R2 con dominio propio, Access, purga de CDN y Web Analytics automático. |
| Antes del lanzamiento | Decidir Workers Paid (USD 5) | Panel → Workers → Plans. |
| Antes del lanzamiento | Datos del titular para los textos legales (nombre o razón social, CUIT, domicilio, email) | Por chat se puede (no son secretos), o editando `[[COMPLETAR]]`. |
| Antes del lanzamiento | Publicar la app de OAuth en Google (salir de *Testing*) | Panel de Google Auth Platform. |

### H.1 Fases, tareas y PRs

Cada PR es chico, pasa `npm run build`, `npm run lint` y `tsc --noEmit`, y no rompe producción: **Vercel sigue sirviendo la demo hasta el corte de la fase 6.**

#### Fase 0: spike de plataforma (gate de la arquitectura)

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 0.1 | Instalar `@opennextjs/cloudflare` y `wrangler`. Crear `wrangler.jsonc` y `open-next.config.ts` (R2 incremental cache, D1 tag cache, DO queue). Agregar scripts `preview`, `deploy`, `cf-typegen`, `db:local` y `db:migrar`. Llamar a `initOpenNextCloudflareForDev()` en `next.config.ts`. | devops + backend | cuenta CF | `npm run preview` levanta la demo actual (simulación) en workerd local, y `opennextjs-cloudflare deploy` publica en `*.workers.dev`. |
| 0.2 | Medir: tamaño comprimido del Worker, CPU p50/p99 por ruta (Observability) y si funcionan `proxy.ts`, `"use cache"` + `cacheTag` + `revalidateTag`, `cacheComponents` y `partialPrefetching`. Probar el prerender con D1 (B.1-4) y el binding Rate Limiting en Free. | backend | 0.1 | Informe en el PR con números. **Decisión:** Free o Paid, y `connection()` o D1 remoto en el build. |
| 0.3 | Custom worker `src/worker.ts` con `scheduled` (no-op que loguea) y cron `*/5 * * * *`. | backend | 0.1 | Los logs muestran la ejecución cada 5 min en staging. |

#### Fase 1: base de datos y auth

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 1.1 | `db/migrations/0001_inicial.sql` + `db/seeds/0001_base.sql`. `lib/cf.ts`, `lib/db/*` (ids uuidv7, fechas, batch). | backend | 0.2 | `wrangler d1 migrations apply --local` sin errores. Test de triggers: insertar, cambiar, quitar y anular votos y que el conteo cuadre. |
| 1.2 | `scripts/generar-semilla-d1.ts` → `db/seeds/0002_lugares.sql` **sin campos de Google** + `scripts/subir-fotos-r2.mjs`. | developer | 1.1 | Unos 300 lugares en D1 local. `grep -i "rating\|resenas\|place_id" db/seeds` no da resultados. Las fotos con crédito están en R2. |
| 1.3 | Auth: `lib/auth/*` (Arctic, sesiones), `/auth/google`, `/auth/callback/google`, `POST /auth/salir`, fachada `lib/auth.ts` con la misma API, ingreso de desarrollo y `proxy.ts` reescrito. | backend | 1.1, OAuth del usuario | Login real en staging. La cookie es `__Host-`, `HttpOnly`, `Secure`. Con un `state` alterado da 400. Un email no verificado no puede votar. Un admin por `ADMIN_EMAILS` entra a `/admin` y un no admin ve 404. |
| 1.4 | `lib/repos/*` y `lib/datos/*` de lectura sobre D1 (misma interfaz de E.2). Tipos nuevos en `tipos.ts`, ya sin Google. | backend | 1.1 | Tests de repos (filtros de aprobados). `tsc` pasa. |

#### Fase 2: voto real

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 2.1 | `servicios/votos.ts` (votar, quitar, anti-fraude), `acciones/votar.ts` (misma firma + `quitarVoto`), Turnstile (`lib/seguridad/turnstile.ts`) y rate limit. | backend | 1.3, 1.4, widget Turnstile | Votar, cambiar y quitar en staging. Dos clics simultáneos dejan 1 solo voto. Más de 20 votos/min da `limite`. Un token de Turnstile inválido da `turnstile`. |
| 2.2 | Cron: `cron/ranking.ts` (ranking_cache), `cron/antifraude.ts` y `/api/interno/revalidar`. | backend | 2.1, 0.3 | Un voto aparece en el ranking público en ≤ 5 min + 30 s. Un pico simulado de 30 votos genera una alerta. |
| 2.3 | Conectar las páginas (`/`, `/categorias`, `/ranking/[slug]`, `/lugar/[slug]`, `/mapa`, `/mi-cuenta`) a `lib/datos` y la participación (`Participacion.tsx`, `useRankingVivo`) a las acciones reales + `/api/ranking/[slug]/vivo`. Aceptación de términos en el primer voto. | developer | 2.1, 2.2 | Sin imports de `@/lib/simulacion/store` en páginas ni componentes. Recargar mantiene el voto. |
| 2.4 | UI: estados de voto (enviando, límite, temporada cerrada, Turnstile visible solo si hace falta), aceptación de términos y aviso "se actualiza cada pocos minutos". | frontend | 2.3 | Revisión a 360/390/768/1440. |
| QA-2 | `demanding-client-qa` | QA | 2.4 | `APROBADO FINAL` |

#### Fase 3: quitar Google, reseñas propias, contacto y horarios

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 3.1 | Eliminar `EstrellasGoogle`, `lib/google.ts`, `ratingGoogle/resenasGoogle/mapsUrl/rubroGoogle` y `SIN_DATOS_GOOGLE`. "Cómo llegar" con coordenadas. Atribución OSM. | developer | 2.3 | `rg -i "google maps\|ratingGoogle\|FECHA_CONSULTA_GOOGLE" src` solo encuentra el login. **Este PR puede adelantarse y salir en la demo de Vercel ya mismo (recomendado: reduce el riesgo legal hoy).** |
| 3.2 | `servicios/resenas.ts`, `moderacion/filtro.ts`, acciones de reseñas y reportes, y tests del filtro. | backend | 1.4, 2.1 | Una reseña duplicada da `ya_existe`. Un responsable no puede reseñar su lugar. El agregado cuadra después de moderar. |
| 3.3 | Contacto y horarios: esquemas Zod, `Contacto.tsx`, `Horarios.tsx` ("Abierto ahora" calculado en el cliente con la zona AR) y el editor admin. | developer + frontend | 1.4 | Un horario que cruza medianoche se muestra bien. Los links de WhatsApp e Instagram se arman en el servidor. |
| 3.4 | UI de reseñas: formulario, estrellas propias, listado paginado, respuesta del local y reportar. Promedio solo con 3 o más reseñas. | frontend | 3.2 | Estados vacío, de carga y de error diseñados. |
| 3.5 | Admin: colas de reseñas y reportes. | developer | 3.2 | Moderar queda en `auditoria`. |
| QA-3 | QA | QA | 3.x | `APROBADO FINAL` |

#### Fase 4: propuestas, responsables y fotos

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 4.1 | `proponerLugar` sobre D1 + detección de duplicados + Turnstile. | backend | 2.1 | Un nombre parecido o coordenadas a menos de 50 m devuelve `posiblesDuplicados`. Respeta el límite de pendientes. |
| 4.2 | `solicitudes`: reclamo (con código de verificación por canal oficial), corrección y baja + `resolverSolicitud` + `lugar_responsables`. | backend | 1.4 | Al aprobar un reclamo, el usuario ve `/responsables`. Una baja saca el lugar de los rankings en el próximo cron. |
| 4.3 | `/api/fotos` → R2 pendientes. Al aprobar, se copia a público con variantes 640 y 1280 (el cliente sube las dos variantes ya generadas y el servidor las valida). Loader de `next/image`. | backend + developer | 0.2 | Un PNG renombrado a .webp da 415. Más de 2 MiB da 413. Una foto pendiente no es accesible por URL pública. |
| 4.4 | UI: "Reclamá esta ficha", "Sugerí una corrección", "Pedir baja", panel `/responsables` y subida de fotos. | frontend | 4.1–4.3 | Revisión responsive. |
| 4.5 | Admin: colas de solicitudes y fotos y el botón "marcar verificado". | developer | 4.2, 4.3 | — |
| QA-4 | QA | QA | 4.x | `APROBADO FINAL` |

#### Fase 5: legal, SEO, analítica y alertas

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 5.1 | Páginas legales (F.7) + checkbox de términos versionado + "Descargar mis datos" y "Borrar mi cuenta" + job de retención (F.6). | developer (texto) + frontend (página) + backend (borrado) | 2.3 | Borrar la cuenta en staging deja 0 filas con ese `usuario_id` y los conteos cuadran. |
| 5.2 | `sitemap.ts` (categorías activas y lugares aprobados), `robots.ts` (bloquea `/admin`, `/mi-cuenta`, `/responsables`, `/api`, `/auth`) y `manifest.ts`. | developer | 1.4 | El sitemap es válido. |
| 5.3 | JSON-LD: `LocalBusiness` (o subtipo según el rubro: `Restaurant`, `BarOrPub`, `CafeOrCoffeeShop`, `TouristAttraction`) con `name`, `address`, `geo`, `telephone`, `openingHoursSpecification`, `url` y `sameAs` (Instagram). `aggregateRating` **solo** con 3 o más reseñas propias. `ItemList` en cada ranking. `BreadcrumbList`. | developer | 3.2, 3.3 | Pasa el Rich Results Test sin errores. Google no permite `aggregateRating` auto-servido para el propio negocio; acá las reseñas son de terceros sobre terceros, así que es válido, pero se vigila. |
| 5.4 | `opengraph-image.tsx` por categoría (top 3) y por lugar. Paginación de rankings (`?pagina=`). | frontend | 2.2 | La preview de WhatsApp se ve bien. |
| 5.5 | Web Analytics (sin cookies) + Observability: alertas de Workers Issues para 5xx y excepciones, y monitor de `exceededCpu`. Email o webhook al usuario. | devops | 0.1 | Un error provocado en staging llega como alerta. |
| QA-5 | QA (incluye `seo-audit` y `legal:compliance-check`) | QA | 5.x | `APROBADO FINAL` |

#### Fase 6: corte a producción en Cloudflare

| PR | Tarea | Dueño | Depende de | Aceptación |
|---|---|---|---|---|
| 6.1 | Dominio propio en el Worker + `fotos.<dominio>` en R2 + Cloudflare Access en `/admin*` + CSP final + HSTS. | devops | dominio | `curl -sI` muestra las cabeceras. `/admin` pide Access. |
| 6.2 | Borrar `src/lib/simulacion/`, `src/lib/supabase/`, `supabase/`, `BotonGoogleSim`, `PanelIngresoSim`, `@supabase/*` y `scripts/importar-google.mjs`. Actualizar README. | developer | 2–5 | Build y lint pasan. `rg supabase src` no da resultados. |
| 6.3 | Migraciones y semillas en el D1 remoto. Cargar los responsables verificados de antemano, si hay. | devops | 6.2 | Conteos de filas iguales a staging. |
| 6.4 | Redirección 301 desde `parana-elige.vercel.app` al dominio (via `vercel.json` con redirect) y después pausar el proyecto de Vercel. | devops | 6.1 | Los links viejos llegan al dominio nuevo. |
| QA-6 | QA final en producción | QA | 6.x | `APROBADO FINAL` → anuncio. |

#### Fase 7: monetización (después de tener tracción, ver I)

`0002_monetizacion.sql`, perfil destacado (insignia + posición en el *listado* de categoría y en el mapa, **nunca** en el orden por votos), cobro con Mercado Pago (Checkout Pro + webhook con firma e idempotencia por `referencia_pago`), panel de facturación del responsable.

### H.2 Orden de PRs

`3.1 (ya, sobre Vercel)` → `0.1` → `0.2` → `0.3` → `1.1` → `1.2` ∥ `1.3` → `1.4` → `2.1` → `2.2` → `2.3` → `2.4` → QA → `3.2` → `3.3` ∥ `3.5` → `3.4` → QA → `4.1` ∥ `4.2` ∥ `4.3` → `4.4` → `4.5` → QA → `5.1` … `5.5` → QA → `6.1` → `6.2` → `6.3` → `6.4` → QA final.

---

## I. Monetización y arranque (borrador)

### I.1 Principio no negociable

**El voto no se vende.** Ningún pago cambia votos, puestos ni el orden del ranking. Lo pago se rotula **"Destacado"** o **"Publicidad"** de forma visible (Ley 24.240 y Ley de Lealtad Comercial, DNU 274/2019: la publicidad tiene que ser identificable). Si el ranking deja de ser creíble, el producto vale cero.

### I.2 Arranque con 3–4 categorías

Propuesta (la decide el usuario, PREGUNTA ABIERTA 2):

| Categoría | Por qué |
|---|---|
| **Pizzerías** | Mucha oferta en Paraná, discusión natural ("¿cuál es la mejor?") y locales que suelen pagar publicidad. |
| **Hamburgueserías y lomiterías** | Público joven que comparte en redes y muchos locales nuevos que quieren visibilidad. |
| **Cafeterías** | Muy instagrameable y con buenos candidatos para perfil destacado. |
| **Atardeceres** (no comercial) | Gancho de orgullo local y viral, sin conflicto de intereses. Le da al sitio identidad de "ciudad" y no solo de guía comercial. |

El resto de las categorías queda `activa = 0` y se abre una nueva cada 2 o 3 semanas como "evento", que funciona como excusa de contenido.

### I.3 Opciones de ingreso

| Opción | Qué es | Precio orientativo | Cuándo |
|---|---|---|---|
| **Perfil destacado** | Insignia, fotos ilimitadas, botón de WhatsApp o reservas, prioridad en el listado de categoría y en el mapa (no en el ranking), estadísticas de visitas a su ficha | `[[DECIDIR]]`: referencia ARS por mes, plan trimestral con descuento | Con 2.000 o más usuarios registrados o 10.000 o más visitas al mes |
| **Kit de ganador** | Calco o placa "Elegido por Paraná 2027" + piezas para redes. Solo para el top 3 real al cierre de la temporada. | Pago único | Al cerrar la temporada |
| **Publicidad nativa** | Un bloque rotulado "Publicidad" por página de categoría, vendido directo a comercios locales (sin redes de anuncios: así no hay cookies de terceros ni banner) | Por mes | Con tráfico estable |
| **Alianzas** | Medios locales (notas sobre resultados), Municipalidad o turismo (categorías de paisajes y patrimonio), cámaras de comercio y gastronómicas | Canje o patrocinio | Desde el lanzamiento |
| **Datos agregados** | Informe anual "Paraná elige" para el sector (anónimo y agregado) | Por informe | Después de 1 temporada |

### I.4 Métricas

- **Tracción:** usuarios registrados, votantes únicos por semana, votos por votante y % de visitas que terminan en voto.
- **Calidad:** % de votos anulados (objetivo < 2 %), reseñas publicadas por semana y tiempo medio de moderación (< 72 h).
- **Oferta:** fichas reclamadas por responsables (objetivo: 20 % de los lugares de las categorías activas en 90 días) y fichas con contacto y horario completos.
- **Negocio:** clics a WhatsApp, Instagram o "Cómo llegar" por ficha (es el valor que se le vende al local), conversión de ficha reclamada a destacado y churn mensual.
- Todas salen de Web Analytics (sin cookies) más eventos propios agregados en D1 (`clics_contacto` por lugar y día, **sin** identificar a la persona). Esa tabla entra en la fase 7.

### I.5 Decisiones del usuario

Precio y planes, si se cobra desde el día 1 o después de la primera temporada, quién vende (él o un comercial a comisión), si hay premios (requiere bases de promoción y revisar la normativa provincial), facturación (monotributo, factura electrónica AFIP/ARCA) y el medio de cobro (Mercado Pago recomendado).

---

## J. Riesgos y decisiones abiertas

### J.1 Riesgos (qué se rompe primero y cómo se mitiga)

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | La CPU de 10 ms en Free da errores en renders sin caché | Alta | Alto | Caché en 3 niveles, gate de la fase 0 y Workers Paid antes del lanzamiento. |
| R2 | 100k requests/día se agotan en un pico viral (error 1027) | Media | Alto | Workers Paid durante campañas y prefetch moderado (`prefetch={false}` en listas largas). |
| R3 | El Worker pasa los 3 MiB comprimidos | Media | Medio | Arctic en lugar de Auth.js, dependencias solo de cliente y Paid como plan B. |
| R4 | `proxy.ts` experimental en OpenNext | Media | Bajo | El proxy no es la barrera de seguridad. Se puede borrar. |
| R5 | El prerender en build con D1 vacío deja páginas sin datos | Media | Alto | `connection()` o D1 remoto en el build (fase 0). |
| R6 | Compatibilidad Next 16.5 ↔ OpenNext en futuras versiones | Media | Medio | Fijar las versiones de `next` y `@opennextjs/cloudflare`, actualizar con un PR dedicado y probar en staging. Migrar al adapter oficial cuando salga. |
| R7 | Votos falsos con cuentas de Google creadas en masa | Media | Alto | Turnstile, alertas (pico, IP, cuenta nueva), anulación auditable y bases que lo explican. No hay sistema perfecto: así se dice en `/bases`. |
| R8 | Una reseña difamatoria genera un reclamo legal | Media | Alto | Pre-moderación al lanzamiento, normas, reportes con ocultamiento preventivo, revisión ≤ 72 h y derecho de respuesta. |
| R9 | Origen de la lista de lugares (relevamiento en Maps) | Baja–media | Medio | Se eliminan rating, reseñas y place_id, verificación cruzada, reclamo de fichas y no se repite el relevamiento. |
| R10 | Tiles de mapa con uso comercial | Alta si se queda en OSM público | Medio | Protomaps (PMTiles) en R2 o un proveedor pago. |
| R11 | Contadores en D1 con mucha concurrencia (una sola base, escrituras serializadas) | Baja (escala Paraná) | Medio | Las escrituras de voto son pocas filas y en batch. Si se satura, se pasa el conteo a un Durable Object por categoría. |
| R12 | Pérdida de datos | Baja | Alto | D1 Time Travel (restauración puntual, ventana según el plan **[sin verificar]**) + export semanal (`wrangler d1 export`) a R2 por cron. |

### J.2 Preguntas abiertas para el usuario

1. **Workers Paid (USD 5/mes):** ¿se aprueba activarlo antes del lanzamiento? Recomendado: sí. Free probablemente no aguanta un pico ni los renders de Next 16 (R1, R2).
2. **Categorías de lanzamiento:** ¿Pizzerías, Hamburgueserías, Cafeterías + Atardeceres, u otras?
3. **Dominio:** ¿cuál? (`.com.ar` en NIC.ar). Es necesario antes de la fase 6.
4. **Temporada 2027:** fechas de inicio y cierre. ¿Se puede cambiar el voto durante toda la temporada (recomendado: sí)?
5. **Moderación de reseñas:** ¿pre-moderar todo al inicio (recomendado) o publicar automáticamente con filtro? ¿Quién modera y con qué tiempo disponible? Define si 72 h es realista.
6. **Mapa:** ¿Protomaps self-hosted en R2 (gratis y comercial, más trabajo inicial) o un proveedor pago?
7. **Lista de lugares:** ¿se acepta el riesgo residual de la lista relevada en Maps (con verificación cruzada) o se reconstruye solo con OSM + propuestas + reclamos? Recomendado: conservar y verificar.
8. **Titular legal:** nombre o razón social, CUIT, domicilio y email de contacto para Términos y Privacidad. ¿Litoral Labs como titular o una figura aparte para Paraná Elige?
9. **AAIP:** ¿inscribir la base de datos en el Registro Nacional? (consultar con un abogado).
10. **Edad mínima** para reseñar (13 o 18).
11. **Fotos aprobadas al borrar la cuenta:** ¿se borran siempre (recomendado) o se ofrece conservarlas como anónimas?
12. **Monetización:** precio, momento y medio de cobro (I.5).
13. **Regla del repo:** `CLAUDE.md` dice "base de datos y migraciones en `supabase/`". El plan propone `db/`. El usuario tiene que actualizar esa línea (los agentes no editan `CLAUDE.md`).
14. **PR 3.1 inmediato:** ¿sacar ya las estrellas de Google de la demo en Vercel, antes de la migración? Recomendado: sí.
