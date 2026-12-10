# Plan de arquitectura: Fase 2 de Paraná Elige (7 puntos)

> Repo `Mates-Labs/demo-parana-elige`, base `main` @ `9898723` (09/12/2026 + 10/12/2026). Autor: `@architect`. Sin código de producción: lo ejecutan `backend-specialist`, `developer`, `frontend-specialist`, `demanding-client-qa` y `devops-deployer`.
> Cierra y extiende `docs/plan-supabase.md`. Límites free: 500 MB de base, 1 GB de Storage, Vercel Hobby (2 crons, ya usados).
> AGENTS.md manda: antes de tocar `proxy.ts`, caché, `opengraph`, `manifest`, `instrumentation` o Route Handlers, leer `node_modules/next/dist/docs/` (Next 16.5, `cacheComponents: true`).
> Restricciones de toda la fase: sin cookies de tracking (no hay banner nuevo), **ninguna cuenta ni clave nueva**, **ninguna variable de entorno nueva**, ningún archivo generado en Storage, marca propia (tokens en `src/app/globals.css`, logo `MarcaLogo`), Ley 25.326.

## 0. Hallazgos de la auditoría (cambian el plan)

1. **`/api/cron/diario` NO llama a `aplicar_retencion()`**. Solo hace un ping. `/privacidad` §6 promete un proceso diario que anula IP a 90 días y purga auditoría y reportes. Es un incumplimiento de lo que decimos: se arregla en la Tanda 1 (el cron pasa a llamar `aplicar_retencion()` y las purgas nuevas).
2. `resenas` ya guarda `estrellas smallint not null 1..5`, y `valoraciones_lugar.promedio` espera 1..5. La decisión de producto (punto 1) cambia eso con una migración no destructiva.
3. `solicitudes_lugar` + `resolver_solicitud()` ya crean `lugar_responsables` y ponen `verificado_en`, pero **no guardan un contacto** del solicitante ni distinguen dueño de encargado en lo público. Falta la columna y el rol público.
4. `/privacidad` §11 y `/cookies` dicen "no usamos analítica de terceros": al sumar Vercel Analytics hay que reescribirlos (aunque no use cookies).
5. `proxy.ts` ya excluye `api/og`, `api/salud`, `api/cron` del refresco de sesión. Hay que sumar `api/buscar`, `api/errores`, `api/resenas`, `sw.js`, `offline.html`, `manifest.webmanifest`, `icons/`.
6. No existen `error.tsx`, `global-error.tsx`, `instrumentation.ts`, `manifest.ts` ni `opengraph-image`. La búsqueda cliente `obtenerIndiceBusqueda` solo sirve dentro de un ranking; no se toca.
7. Los PNG de la marca no existen (solo `src/app/favicon.ico` y el SVG inline `MarcaLogo`, colores `#f26422` y `#f7b32b`). Los íconos PWA se rasterizan desde ese mismo SVG con `sharp` (ya lo usa `scripts/procesar-fotos.mjs`).
8. `restaurar-respaldo.mjs` y el respaldo semanal (se conserva el actual y el previo = hasta 14 días) pueden revivir una cuenta borrada: se documenta y se mitiga (punto 5).

## 1. Orden de entrega: 4 tandas (un PR por tanda, cada una pasa backend → developer → frontend → QA → deploy)

| Tanda | Puntos | Por qué en este orden |
|---|---|---|
| T1 | **2** (errores + analítica) y **6** (PWA) | Infraestructura transversal: toca `proxy.ts`, `next.config.ts`, `layout.tsx` una sola vez. Da visibilidad de errores a las tandas siguientes. Arregla el cron de retención. |
| T2 | **7** (búsqueda) y **4** (compartir + OG) | Tocan encabezado, ficha y ranking, sin tablas de contenido nuevas. |
| T3 | **1** (reseñas) y **3** (reclamar) | Misma ficha, mismas tablas de moderación; comparten admin y antispam. |
| T4 | **5** (cuenta: exportar y eliminar) | Depende de saber qué datos existen tras T3. Cierra el texto legal. |

Migraciones (se aplican en este orden numérico; el usuario las pega en el SQL Editor, como las anteriores; idempotentes; RLS activa en toda tabla nueva; GRANT explícito):

| N.º | Archivo | Tanda | Contenido |
|---|---|---|---|
| 13 | `20261210000100_errores_app.sql` | T1 | tabla `errores_app`, `registrar_error()`, `purgar_errores()`, `resumen_admin_fase2()` |
| 14 | `20261210000200_busqueda.sql` | T2 | `pg_trgm`, `unaccent`, `normalizar_busqueda()`, `lugares.busqueda` + trigger + índice GIN, RPC `buscar()` |
| 15 | `20261210000300_resenas_recomendacion.sql` | T3 | `resenas.recomienda/aspectos`, `valoraciones_lugar.recomiendan`, triggers reemplazados, vista `resenas_publicas` |
| 16 | `20261210000400_reclamos_ediciones.sql` | T3 | `solicitudes_lugar.contacto`, `lugares.verificado_por_rol`, `validar_solicitud` y `resolver_solicitud` reemplazadas, tope de pendientes, `purgar_solicitudes()`, `resumen_admin_fase2()` ampliada |
| 17 | `20261210000500_cuenta_datos.sql` | T4 | `exportar_mis_datos()`, `eliminar_datos_usuario()`, `perfiles.eliminacion_en` |

Reglas de migración para el backend: nunca reescribir `resumen_admin()` (se suma `resumen_admin_fase2()` y `obtenerResumenAdmin` mezcla los dos jsonb); al reemplazar una función existente (`proteger_resena`, `recalcular_valoracion`, `validar_solicitud`, `resolver_solicitud`) partir del cuerpo de la migración vigente (7 y 8) y cambiar solo lo descrito; documentar cada tanda en `docs/aplicar-migraciones-3.md` (misma forma que `aplicar-migraciones-2.md`); sumar a `src/lib/respaldo.ts` `TABLAS` las tablas con datos de usuario (no `errores_app`).

## 2. Reparto entre especialistas y dueño único de archivos

Regla: **un archivo, un escritor por tanda**. Quien necesite algo de un archivo ajeno lo pide en su HANDOFF.

| Especialista | Posee |
|---|---|
| `backend-specialist` | `supabase/migrations/*`, `docs/aplicar-migraciones-3.md`, `src/proxy.ts`, `next.config.ts`, `vercel.json`, `src/instrumentation.ts`, `src/app/api/**` (route handlers), `src/lib/acciones/*` (todas, incluidas las nuevas), `src/lib/datos/*` (incluida `mapeos.ts`), `src/lib/tipos.ts`, `src/lib/respaldo.ts`, `scripts/restaurar-respaldo.mjs`, `.env.example` (solo para confirmar "sin variables nuevas") |
| `developer` | `src/app/layout.tsx`, `src/app/manifest.ts`, `public/sw.js`, `scripts/generar-iconos.mjs`, `public/icons/*`, `src/lib/compartir.ts`, `src/lib/cliente/*` (compartir, errores, buscador), hooks (`useBuscador`), `src/lib/seo.ts`, `src/lib/og/fuentes.ts`, `src/components/pwa/RegistrarSW.tsx`, `package.json` (solo `@vercel/analytics` y `@vercel/speed-insights`) |
| `frontend-specialist` | todo lo visual: `src/components/{resenas,reclamo,compartir,busqueda}/*`, `components/layout/*`, `components/lugares/*`, `components/ranking/*`, `src/app/{error,global-error}.tsx`, `public/offline.html`, `src/lib/og/plantillas.tsx` (JSX de las imágenes), `src/app/lugar/[slug]/page.tsx`, `src/app/ranking/[slug]/page.tsx`, `src/app/mi-cuenta/*`, `src/app/admin/**` (UI), páginas legales (`privacidad`, `cookies`, `terminos`) |

Entre tandas el orden de merge ordena los archivos compartidos (`lugar/[slug]/page.tsx` lo tocan T2 y T3, en PR distintos).

---

## 3. Punto 1: reseñas públicas de usuarios (T3)

### Decisión de producto
**Sin puntaje numérico ni estrellas. Reseña = "Lo recomiendo / No lo recomiendo" + texto obligatorio (10 a 500 caracteres) + hasta 3 aspectos de una lista cerrada** (`atencion, precio, ambiente, calidad, limpieza, rapidez`).
Por qué: el producto ya tiene un puntaje propio, el voto por categoría (un voto por persona, antifraude). Estrellas serían un segundo ranking sin controles y la forma más barata de hacer review-bombing y de exponer a difamación. Una recomendación binaria con texto es honesta, se lee rápido y no compite con el ranking. Si el usuario prefiere estrellas, `resenas.estrellas` sigue en la base (queda nullable): reversible sin perder datos.
Resumen público: "87 % lo recomienda · 14 reseñas" solo con ≥ 5 reseñas publicadas (constante `UMBRAL_RESUMEN = 5` en `src/lib/resenas.ts`, usada por servidor y cliente); con menos, solo "3 reseñas". **No** se emite `aggregateRating` en JSON-LD (`seo-lugar.ts` ya lo evita; se mantiene). No altera el orden del ranking.
Moderación al lanzar: `premoderar_texto = true` (ya es el default): toda reseña lleva texto, así que todas pasan por `/admin/resenas`. Cuando el volumen sea alto, el admin puede apagar la premoderación (ajuste existente) y quedan los 3 reportes para auto-ocultar.

### Modelo de datos (migración 15)
- `resenas`: `recomienda boolean` (backfill `estrellas >= 4`, luego `not null`), `aspectos text[] not null default '{}'` con `cardinality <= 3 and aspectos <@ array[...]`; `estrellas` pasa a nullable y deja de pedirse; `texto` pasa a **not null** para filas nuevas (`check (texto is not null) not valid` + validado tras el backfill; las viejas solo-estrellas se dejan en `oculta` si no tienen texto, con nota al admin).
- `valoraciones_lugar`: `recomiendan integer not null default 0`; `promedio` nullable y sin `check`. `recalcular_valoracion()` reemplazada: cuenta `publicada`, `recomiendan = count(*) filter (where recomienda)`.
- `proteger_resena()` reemplazada: (a) la edición se detecta también por cambios en `recomienda`/`aspectos`; (b) **bloquea reseñar un lugar propio**: `exists (select 1 from lugar_responsables where lugar_id=new.lugar_id and usuario_id=new.usuario_id)` → `errcode P0001`, mensaje "No podés reseñar un lugar del que sos responsable."; (c) el resto (cuenta ≥ 24 h, Términos + 18, baneo, tope diario, `pendiente`/`publicada` según ajustes) queda igual.
- Vista `resenas_publicas` (`create or replace`, columnas nuevas al final): + `recomienda`, `aspectos`. Sigue sin `usuario_id`, email ni `ip_hash`.
- Índice de lectura pública ya existe (`resenas_lugar_idx`). Presupuesto: 5.000 reseñas × ~0,8 KB ≈ 4 MB.

### RLS
Sin cambios de políticas: lectura pública solo por `resenas_publicas`; la autora lee/edita/borra la suya; admin modera; `resenas_internas` (hash de IP) sin acceso cliente. Cualquier alta/edición va por Server Action con la sesión (RLS + triggers) y cupo por `consumir_limite`.

### Contratos
```ts
// src/lib/resenas.ts (puro, sin server-only)
export const ASPECTOS = ["atencion","precio","ambiente","calidad","limpieza","rapidez"] as const;
export type Aspecto = (typeof ASPECTOS)[number];
export const UMBRAL_RESUMEN = 5;
export const TEXTO_MIN = 10, TEXTO_MAX = 500;

export type EstadoResena = "pendiente" | "publicada" | "rechazada" | "oculta";
export type ResenaPublica = { id: string; recomienda: boolean; texto: string; aspectos: Aspecto[]; autor: string; creadoEn: string };
export type ResumenResenas = { cantidad: number; recomiendan: number; porcentaje: number | null /* null si cantidad < UMBRAL */ };
export type MiResena = { id: string; recomienda: boolean; texto: string; aspectos: Aspecto[]; estado: EstadoResena; motivoRechazo: string | null; actualizadaEn: string };

// src/lib/acciones/resenas.ts ("use server")
export type DatosResena = { lugarId: string; recomienda: boolean; texto: string; aspectos: Aspecto[]; trampa?: string };
export type CodigoResena = CodigoErrorComun | "cuenta_nueva" | "propio_lugar" | "texto_invalido" | "duplicada";
export function guardarResena(datos: unknown): Promise<Resultado<{ id: string; estado: EstadoResena }, CodigoResena>>; // alta o edición (upsert por lugar+persona)
export function borrarMiResena(lugarId: string): Promise<Resultado<null>>;
export function denunciarResena(resenaId: string, motivo: MotivoDenuncia, detalle?: string): Promise<Resultado<null>>;

// src/lib/datos/resenas.ts
export function obtenerResenasPublicas(lugarId: string, opciones?: { antes?: string; limite?: number /* ≤ 20, def. 10 */ }): Promise<{ items: ResenaPublica[]; siguiente: string | null }>; // "use cache", cacheTag(tagResenas(lugarId))
export function obtenerResumenResenas(lugarId: string): Promise<ResumenResenas>;
export function obtenerResumenPorLugares(ids: string[]): Promise<Record<string, ResumenResenas>>; // 1 sola consulta .in(); para tarjetas de ranking
export function obtenerMiResena(lugarId: string): Promise<MiResena | null>; // con sesión (cookies): va en <Suspense>
export const tagResenas = (lugarId: string) => `resenas:${lugarId}`;
```
`GET /api/resenas?lugar=<uuid>&antes=<iso>` → `200 { items: ResenaPublica[]; siguiente: string | null }`, `400` si falta o es inválido, `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` ("Ver más" sin Server Action).

### Validación y antispam (en `guardarResena`, zod, antes de tocar la base)
1. `usuarioParaAccion()` (sesión, Términos, 18+, baneo) y lugar `aprobado`.
2. Honeypot `trampa` (misma práctica que `proponerLugar`: responde éxito falso).
3. `consumirCupoDiario("resena", usuario.id, 5, 20)`; en edición no consume cupo.
4. Texto: `limpiarTexto`, 10–500; rechaza URLs (`https?://`, `www.`), correos, secuencias de ≥ 8 dígitos (teléfonos), más de 8 caracteres iguales seguidos, más de 70 % en mayúsculas; mensaje claro, código `texto_invalido`.
5. Duplicado: mismo texto normalizado que una reseña propia de los últimos 30 días → `duplicada`.
6. Errores de los triggers (mensajes nuestros, aptos para mostrar) se mapean: "muy nueva" → `cuenta_nueva`; "responsable" → `propio_lugar`; `23505` (una por lugar) no ocurre porque es upsert.
7. Tras guardar: `updateTag(tagResenas(lugarId))` solo si quedó `publicada`; en `pendiente` no se invalida nada público; siempre `refresh()`.
8. **Reportar**: `denunciarResena` copia el patrón de `denunciarFoto` (20/día, `reportes` tipo `resena`, único por persona); a los 3 reportes distintos se auto-oculta (trigger ya existente) y aparece en `/admin/reportes`.
9. Borrar la propia: `delete` por RLS; el trigger recalcula la valoración; `updateTag`. Auditoría: los cambios de estado ya los audita un trigger.

### Archivos
- Backend: migración 15, `src/lib/acciones/resenas.ts`, `src/lib/datos/resenas.ts`, `src/app/api/resenas/route.ts`, `src/lib/datos/admin-revision.ts` (reemplaza `estrellas` por `recomienda`/`aspectos`), `src/lib/respaldo.ts` (sin cambios de lista, `resenas` ya está con `*`), `proxy.ts` (excluir `api/resenas`).
- Developer: `src/lib/resenas.ts`, validación zod compartida `src/lib/validacion/resena.ts` (cliente y servidor).
- Frontend: `src/components/resenas/{SeccionResenas,FormularioResena,TarjetaResena,ResumenRecomendacion,ListaResenas}.tsx`, ampliar `DenunciarFoto.tsx` → `DenunciarContenido.tsx` (tipo `foto|resena`), `src/app/lugar/[slug]/page.tsx` (sección "Reseñas" debajo de "Dónde compite"; `<Suspense>` para la reseña propia, porque lee cookies), chip de resumen en la tarjeta del ranking (`components/ranking/*`) solo con `porcentaje !== null`, `src/app/admin/resenas/Resenas.tsx`.
- UI: estados vacío ("Sé el primero en contar cómo te fue"), cargando, error; la autora ve su tarjeta con estado ("En revisión: se publica cuando la revisemos", "Publicada", "Rechazada: <motivo>. Editala y la revisamos de nuevo", "Oculta por moderación"); control binario con dos botones grandes (≥ 44 px) con ícono y texto, sin estrellas; contador de caracteres; foco visible; sin cuenta: "Ingresá para reseñar" (usa `pedirIngreso`); cuenta < 24 h: mensaje del trigger.
- Legal: `/terminos` §5 ya cubre reseñas y moderación; `/privacidad` debe decir que la reseña publica "Nombre + inicial" y que las reseñas se borran con la cuenta (T4).

### Riesgos
Difamación a locales: premoderación + derecho de reporte + canal de contacto para dueños (`/contacto`). Reseñas falsas de competidores: cuenta ≥ 24 h, 5/día, una por lugar, bloqueo al responsable, reportes. Carga de moderación: constante a vigilar en el contador del resumen admin.

---

## 4. Punto 2: analítica sin cookies y alertas de errores (T1)

### Decisión de analítica: Vercel Web Analytics + Speed Insights (no tabla propia)
| | `@vercel/analytics` + `@vercel/speed-insights` | Tabla propia |
|---|---|---|
| Cookies / banner | Sin cookies, sin banner | Sin cookies |
| Costo | Hobby: **50.000 eventos/mes** incluidos y sin cobro extra; al pasarlo se pausa la recolección (verificado 10/12/2026 en vercel.com/docs/analytics/limits-and-pricing). Speed Insights Hobby **[sin verificar el cupo exacto]** | Una invocación y una escritura en la base por visita |
| Qué da | Páginas vistas, referrers, país, dispositivo, Web Vitals reales | Solo contadores por ruta y día |
| Espacio | 0 MB | Chico, pero consume cuota de función |
| Contras | Eventos personalizados son de Pro (no se usan); dato sale a Vercel (encargado de tratamiento, EE. UU.) | Mantenimiento propio |
Decisión: Vercel. Las métricas de contacto siguen en `clics_lugar`. Los eventos del admin y de la cuenta se descartan con `beforeSend` (rutas `/admin`, `/mi-cuenta`, `/ingresar`, `/auth`).
**Acción manual del usuario** (sin claves): panel de Vercel → proyecto → pestañas **Analytics** y **Speed Insights** → "Enable"; luego redeploy. El código no falla si no están activados.
**Legal** (frontend, T1): reescribir `/privacidad` §11 y `/cookies` (secciones 3 y "Analítica en el futuro"): "medimos visitas con Vercel Web Analytics, sin cookies y sin identificador persistente; no se guardan datos que te identifiquen"; nombrar a Vercel Inc. como proveedor y la transferencia internacional (art. 12 Ley 25.326, igual que Supabase); sin banner. Confirmar la redacción técnica contra https://vercel.com/docs/analytics/privacy-policy al implementar **[sin verificar]**.

### Alertas de errores sin servicios externos
Flujo:
- **Cliente**: `src/app/error.tsx` (boundary de segmentos) y `src/app/global-error.tsx` (con `<html><body>` propios, estilos inline de marca) llaman a `reportarError()` en un `useEffect`. Envío con `navigator.sendBeacon('/api/errores', Blob JSON)` (fallback `fetch keepalive`). Dedupe en memoria por huella en la misma pestaña. Ambas pantallas muestran el diseño de marca, botón "Reintentar" (`reset()`) y "Volver al inicio".
- **Servidor**: `src/instrumentation.ts` exporta `onRequestError(error, request, context)` (Node runtime): ignora `NEXT_NOT_FOUND`, redirecciones y `AbortError`; sanea el mensaje (emails, UUID y números largos → placeholders); llama `registrar_error` con la clave secreta; dedupe en memoria 60 s por huella para no martillar la base en un loop de errores; todo en `try/catch` sin relanzar.
- **Qué se guarda**: huella, origen, mensaje (≤ 300), ruta sin query (≤ 200), `digest` de Next, contador. **Nunca** usuario, IP, cookies ni user-agent completo.

### Modelo de datos (migración 13)
```ts
// public.errores_app
type ErrorApp = {
  id: number;            // bigint identity
  huella: string;        // sha256 hex de origen|ruta normalizada (/lugar/:slug)|mensaje sin dígitos, 64 chars
  dia: string;           // date en hora de Argentina; unique (huella, dia)
  origen: "cliente" | "servidor";
  mensaje: string;       // ≤ 300
  ruta: string;          // ≤ 200
  digest: string | null; // ≤ 40
  veces: number;         // default 1
  primera_en: string; ultima_en: string;
  visto_en: string | null;
};
```
Índices: `unique (huella, dia)`, `(ultima_en desc)`, parcial `(ultima_en) where visto_en is null`. RLS activa: `select`/`update`/`delete` solo `es_admin()`; sin acceso `anon`. Escritura solo por `registrar_error(p_huella, p_origen, p_mensaje, p_ruta, p_digest)` (`security definer`, `execute` solo `service_role`): upsert que suma `veces`; **tope de 1.000 filas**: si ya hay 1.000 y la huella del día no existe, descarta en silencio. `purgar_errores()` (solo `service_role`) borra `ultima_en < now() - 14 días`. Peso máximo ≈ 0,4 MB. `resumen_admin_fase2()` (admin): `{ errores_nuevos }` = filas con `visto_en is null` y `ultima_en > now() - 24 h`.

### Contratos
```ts
// POST /api/errores  (Route Handler; body ≤ 2 KB)
type CuerpoError = { origen: "cliente"; mensaje: string /*≤300*/; ruta: string /*≤200*/; digest?: string /*≤40*/ };
// 204 sin cuerpo | 400 forma inválida | 413 cuerpo grande | 429 límite | 403 Origin ajeno. Siempre "Cache-Control: no-store".
// Límite: consumir_limite("errores:ip:<hash>", 20, "1 hour"); sin IP_HASH_SALT → "errores:global", 200/hora. Si no se puede comprobar, 204 sin guardar (nunca abierto ni bloqueante).

// src/lib/acciones/admin-errores.ts ("use server")
export function marcarErroresVistos(ids: number[] | "todos"): Promise<Resultado<null>>;
export function borrarErroresVistos(): Promise<Resultado<{ borrados: number }>>;
// src/lib/datos/admin-errores.ts
export type ErrorAdmin = { id: number; origen: "cliente" | "servidor"; mensaje: string; ruta: string; digest: string | null; veces: number; primeraEn: string; ultimaEn: string; visto: boolean };
export function obtenerErroresAdmin(filtro: "nuevos" | "todos"): Promise<ErrorAdmin[] | null>; // límite 200
```
Admin: `/admin/errores` (lista agrupada, "Marcar visto", "Borrar vistos", estado vacío "Sin errores en 14 días"), ítem "Errores" en `NavAdmin`, fila "Errores nuevos (24 h)" en "Para revisar" de `/admin` y alerta roja si > 0. `/api/salud` queda como está (sin exponer contadores). Cron diario: además de `aplicar_retencion()` llama `purgar_errores()` y deja en el log `console.error` si `errores_nuevos > 20`.

### Archivos
Backend: migración 13, `src/instrumentation.ts`, `src/app/api/errores/route.ts`, `src/app/api/cron/diario/route.ts` (agrega retención + purgas), `src/lib/acciones/{limites.ts (exporta consumirLimite genérico), admin-errores.ts}`, `src/lib/datos/{admin.ts (mezcla resumen_admin_fase2), admin-errores.ts}`, `proxy.ts`. Developer: `src/lib/cliente/errores.ts`, `src/app/layout.tsx` (`<Analytics beforeSend/>`, `<SpeedInsights/>`), `package.json`. Frontend: `error.tsx`, `global-error.tsx`, `app/admin/errores/*`, `NavAdmin.tsx`, `admin/page.tsx`, textos legales.

### Riesgos
Tormenta de errores: dedupe en cliente, en servidor y por (huella, día), tope de 1.000 filas, 20/hora por IP. Mensajes con datos personales: sanear y truncar en origen. `onRequestError` en producción de Hobby: confirmar en docs de `instrumentation.md` que corre en Node y no rompe el build.

---

## 5. Punto 3: reclamar un lugar y edición del dueño (T3)

### Flujo
1. Ficha: botón secundario "¿Es tu lugar?" (si `verificado_en` es null). Sin sesión → `pedirIngreso`; sin Términos → `pedirConsentimiento` (patrones de `DenunciarFoto`). Si el lugar ya está verificado: se muestra la insignia y no el botón.
2. `HojaReclamo` (modal): relación (dueño, encargado, empleado, otro), mensaje (10–1000, "Contanos cómo podemos confirmarlo"), **contacto de verificación** obligatorio (teléfono o correo, 5–120), **evidencia opcional como texto/enlace** (`prueba`, ≤ 500: perfil de Instagram del local, web, Google Maps). **No hay subida de archivos.** Aviso: "Te escribimos solo para verificar; borramos tu contacto 30 días después de resolver."
3. `/admin/solicitudes` (ya existe): se muestra contacto, relación, evidencia como enlace seguro (`rel="noopener noreferrer"`, solo `https://`) y otras solicitudes abiertas sobre el mismo lugar (disputas). Aprobar → `resolver_solicitud()`.
4. Aprobado: `lugares.verificado_en` + `verificado_por_rol` ('duenio' o 'encargado') y fila en `lugar_responsables`. La ficha muestra **"Verificado por el dueño"** (o "…por el encargado") con ícono de sello, sin tocar el ranking. Solo `duenio` y `encargado` se aprueban; `empleado`/`otro` el admin los rechaza o los pasa a `encargado` a mano (se avisa en la UI).
5. La persona ve el estado en `/mi-cuenta` ("Tus reclamos": en revisión / aprobado / rechazado + `nota_admin`). No hay correo (no hay servicio de mail): el estado se consulta en la cuenta.

### Edición limitada del dueño verificado
Reusa `solicitudes_lugar` con `tipo = 'correccion'` y la cola de moderación existente: **toda edición es una solicitud pendiente, nunca se publica sola**. Campos editables: `telefono`, `whatsapp`, `instagram`, `web`, `horario_nota`, `horarios` (hasta 14 tramos). Nombre, dirección, coordenadas, rubro, descripción y categorías siguen siendo solo de admin.
UI: `/mi-cuenta/lugares/[slug]` (formulario con valores actuales, vista "antes/después" y estado de la solicitud pendiente) y botón "Pedir cambios" en la ficha para el responsable. Máximo una solicitud pendiente por lugar y persona (índice único ya existe).

### Modelo de datos (migración 16)
- `solicitudes_lugar.contacto text check (char_length(contacto) between 5 and 120)`.
- `lugares.verificado_por_rol text check (verificado_por_rol in ('duenio','encargado'))` (columna pública, sin datos personales; la protege `proteger_campos_sistema_lugar`, que hay que ampliar a esta columna).
- `validar_solicitud()` reemplazada: claves permitidas + `horario_nota` (≤ 200) y `horarios` (array ≤ 14 de `{dia 0..6, abre 'HH:MM', cierra 'HH:MM'}`, `abre <> cierra`); `horario_nota` y `horarios` solo si la persona es responsable del lugar (`lugar_responsables`) o admin; `reclamo` exige `contacto`; límite de `cambios` sube a 2.500 caracteres; cuenta ≥ 24 h (`ajustes_resenas.cuenta_minima_horas`); **máx. 3 solicitudes pendientes por persona** (trigger).
- `resolver_solicitud()` reemplazada: en `reclamo` setea `verificado_por_rol`; en `correccion` aplica `horario_nota` y reemplaza `horarios_lugar` (delete + insert) en la misma transacción; resto igual; audita igual.
- `purgar_solicitudes()` (`service_role`): `contacto := null` a los 30 días de resuelta; borra solicitudes resueltas `correccion`/`baja` de más de 12 meses (los reclamos aprobados se conservan: su efecto vive en `lugar_responsables`).
- `resumen_admin_fase2()` (reemplazo): suma `ediciones_pendientes` (correcciones pendientes de responsables) a `errores_nuevos`.
- RLS: sin cambios (insertan las suyas, leen las suyas, admin todo; no hay update/delete cliente). Costo de espacio: despreciable.

### Contratos
```ts
// src/lib/acciones/reclamos.ts ("use server")
export type RelacionReclamo = "duenio" | "encargado" | "empleado" | "otro";
export type DatosReclamo = { lugarId: string; relacion: RelacionReclamo; mensaje: string; contacto: string; prueba?: string; trampa?: string };
export type CodigoReclamo = CodigoErrorComun | "ya_verificado" | "duplicado" | "cuenta_nueva";
export function solicitarReclamo(datos: unknown): Promise<Resultado<{ id: string }, CodigoReclamo>>;

export type HorarioTramo = { dia: 0|1|2|3|4|5|6; abre: string; cierra: string }; // "HH:MM"
export type CambiosDueno = Partial<{ telefono: string; whatsapp: string; instagram: string; web: string; horario_nota: string; horarios: HorarioTramo[] }>;
export type CodigoEdicion = CodigoErrorComun | "no_responsable" | "sin_cambios" | "duplicado";
export function proponerEdicionLugar(lugarId: string, cambios: unknown): Promise<Resultado<{ id: string }, CodigoEdicion>>;

// src/lib/datos/reclamos.ts
export type MiSolicitud = { id: string; tipo: "reclamo" | "correccion"; estado: "pendiente" | "aprobada" | "rechazada"; lugar: { slug: string; nombre: string }; notaAdmin: string | null; creadoEn: string };
export function obtenerMisSolicitudes(): Promise<MiSolicitud[]>;
export type LugarResponsable = { slug: string; nombre: string; rol: "duenio" | "encargado"; edicionPendiente: boolean };
export function obtenerMisLugaresResponsable(): Promise<LugarResponsable[]>;
// src/lib/datos/lugares.ts (backend): LugarDetalle suma  verificado: { rol: "duenio" | "encargado"; desde: string } | null  y  horarios: HorarioTramo[]
```
Antispam: honeypot, `consumirCupoDiario("reclamo", usuario.id, 3, 10)`, cuenta ≥ 24 h, tope de 3 pendientes, evidencia solo texto, lugar ya verificado → `ya_verificado` (el flujo de disputa va por `/contacto`). `ajustes`: sin tabla nueva.
Archivos: Backend migración 16, `acciones/reclamos.ts`, `datos/reclamos.ts`, `datos/lugares.ts`, `datos/admin-revision.ts` (contacto + otras abiertas), `lib/tipos.ts`, `lib/seo-lugar.ts` no cambia. Frontend: `components/reclamo/{BotonReclamo,HojaReclamo,InsigniaVerificado,FormularioEdicion}.tsx`, ficha, `mi-cuenta` ("Tus reclamos", "Tus lugares"), `admin/solicitudes/Solicitudes.tsx`.
Riesgos: reclamos fraudulentos (competidor) → verificación manual por el canal del local (DM del Instagram oficial, teléfono) y nunca por el contacto que dio el solicitante; fricción del admin → contador en resumen existente. Quitar un responsable hoy solo se puede por SQL: acción `quitarResponsable` (admin) queda como **mejora T3.1** si hace falta antes del lanzamiento comercial.

---

## 6. Punto 4: compartir y imágenes OG (T2)

### Compartir
`src/lib/compartir.ts` (developer, puro): `textoCompartirRanking({categoria, top, total})` → "Top 3 de Pizzerías en Paraná: 1. A, 2. B, 3. C. Votá el tuyo en Paraná Elige." (N = hasta 3 con votos > 0; sin votos: "Elegí lo mejor de <categoría> en Paraná."), `textoCompartirLugar({nombre, posicion?, categoria?})` → "<Nombre> es el n.º 2 de Pizzerías en Paraná.", `urlWhatsApp(texto, url)` → `https://wa.me/?text=` + texto + url, `urlCanonica(ruta)` (sin query ni hash; **sin UTM ni parámetros de seguimiento**).
`BotonCompartir` (frontend, props `{ titulo, texto, ruta, variante }`): en táctil (`pointer: coarse`) y con `navigator.share` → hoja nativa (se ignora `AbortError`); en escritorio → menú accesible (`role="menu"`) con "Copiar enlace" (clipboard + toast) y "WhatsApp" (`target="_blank" rel="noopener noreferrer"`); sin `clipboard` → seleccionar el texto en un campo. Reemplaza el `compartir()` actual de `AccionesLugar`. Se monta en: cabecera del ranking (`ExploradorRanking`/`VistaRanking`), ficha, y estado de voto exitoso (opcional).
No se mide quién comparte (sin tracking).

### Imágenes OG (sin archivos en Storage)
Route Handlers `GET /api/og/ranking/[slug]` y `GET /api/og/lugar/[slug]` (backend) con `ImageResponse` de `next/og`, 1200×630 PNG, Node runtime. Los llaman `<meta og:image>` desde `generateMetadata`. La ruta `api/og` ya está excluida en `proxy.ts`.
- Plantillas JSX en `src/lib/og/plantillas.tsx` (frontend): `PlantillaRanking({ categoria, top: {puesto, nombre, porcentaje}[], totalVotos })`, `PlantillaLugar({ nombre, rubro, barrio, puestos: {categoria, posicion}[] })`, `PlantillaMarca()` (genérica). Estilo de marca: fondo crema `#faf6f0`, texto marino `#131e30`, acento `#f26422`, durazno `#fcebd9`, pin `MarcaLogo` en SVG inline, tipografía Plus Jakarta Sans 800 (la de los títulos), puestos con numerales grandes, ola/rayitos de las ilustraciones como SVG. **Sin fotos** (Satori no garantiza WebP, pesan y evitan moderación/derechos de imagen).
- Fuente: un solo archivo `.ttf`/`.woff` (≤ 60 KB, subset latin, OFL) en `src/assets/og/`, cargado con `fs.readFile(new URL(…, import.meta.url))` por `src/lib/og/fuentes.ts` (developer). El archivo sale una vez de `@fontsource/plus-jakarta-sans` (se instala, se copia y se desinstala; no queda dependencia). Peso total del handler < 500 KB (límite de `ImageResponse`).
- Cache: `Cache-Control: public, max-age=0, s-maxage=3600, stale-while-revalidate=86400` en ranking; `s-maxage=86400` en lugar. Datos desde `obtenerRanking`/`obtenerLugar` (ya cacheados 60 s). Slug inexistente → `404` JSON (la ficha ya devolvía 404 por el proxy).
- `metadatosPagina` (`lib/seo.ts`, developer) acepta `imagen: { url, alt, ancho?, alto? }`; las páginas pasan `/api/og/...` (`metadataBase` lo vuelve absoluto) y mantienen el `IMAGEN_POR_DEFECTO` como fallback. `robots`/sitemap sin cambios.
Riesgos: cuota de funciones de Hobby (mitigada con CDN `s-maxage`; un crawler solo pide cada imagen una vez por ventana); nombres largos que desbordan (escala de fuente por largo y `lineClamp`); texto con `ñ`/tildes (subset latin-1).

---

## 7. Punto 5: autoservicio de cuenta (T4)

### Descargar mis datos
`GET /api/mi-cuenta/datos` (backend). Requiere sesión (`401`), cupo `consumirCupoDiario("exportar", id, 3, 10)` (`429`), `Cache-Control: no-store`, `Content-Disposition: attachment; filename="parana-elige-mis-datos-AAAA-MM-DD.json"`. Datos desde la RPC `exportar_mis_datos()` (`security definer`, `execute` solo `authenticated`, usa `auth.uid()`, **no** devuelve `ip_hash`: es una huella irreversible que se anula a los 90 días y no permite identificar a la persona sola).
```ts
type ExportacionDatos = {
  version: 1; generado_en: string;
  cuenta: { id: string; email: string; nombre: string | null; avatar_url: string | null; creada_en: string; terminos_aceptados_en: string | null; terminos_version: string | null; mayor_18_confirmado_en: string | null; suspension: { desde: string; motivo: string | null } | null };
  votos: { categoria: string; lugar: string; temporada: string; creado_en: string; anulado: boolean }[];
  historial_votos: { categoria: string; lugar: string; accion: "nuevo" | "cambio"; creado_en: string }[];
  resenas: { lugar: string; recomienda: boolean; texto: string; aspectos: string[]; estado: string; creado_en: string }[];
  lugares_propuestos: { nombre: string; estado: string; creado_en: string }[];
  fotos: { lugar: string; estado: string; creado_en: string }[];
  reportes_enviados: { tipo: string; motivo: string; creado_en: string }[];
  solicitudes: { tipo: string; estado: string; mensaje: string; contacto: string | null; creado_en: string }[];
  responsable_de: { lugar: string; rol: string }[];
  nota: string; // qué no se incluye y por qué
};
```

### Eliminar mi cuenta
Server Action `eliminarMiCuenta` en `src/lib/acciones/cuenta.ts`:
```ts
export type DatosEliminacion = { confirmacion: string /* "ELIMINAR" */; conservarFotosAprobadas: boolean };
export type CodigoEliminacion = CodigoErrorComun | "confirmacion_invalida" | "sesion_antigua" | "es_admin" | "cuenta_suspendida";
export function eliminarMiCuenta(datos: unknown): Promise<Resultado<{ eliminada: true }, CodigoEliminacion>>;
```
Guardas: sesión; texto exacto "ELIMINAR"; **reautenticación**: `last_sign_in_at` (vía `admin.auth.admin.getUserById`) dentro de los últimos 15 min, si no `sesion_antigua` (la UI ofrece "Volver a ingresar" con `?siguiente=/mi-cuenta`); 3 intentos/día; **admins**: bloqueado ("pedile a otro admin / sacá tu email de ADMIN_EMAILS"); **cuentas suspendidas**: bloqueado y se informa que escriban a contacto (evita evadir un baneo borrando la cuenta; base: interés legítimo, se aclara en `/privacidad`).
Secuencia (idempotente, reintentable): (1) leer rutas de fotos a borrar → (2) `storage.remove` en `fotos-pendientes` y, si no se conservan, en `fotos` → (3) RPC `eliminar_datos_usuario(p_usuario, p_conservar_fotos)` → (4) `admin.auth.admin.deleteUser(id)` (cascada: `perfiles` → `votos`, `resenas`, `solicitudes_lugar`, `lugar_responsables`) → (5) `auditar("cuenta.eliminar", "perfiles", id, {conteos})` sin datos personales → (6) cerrar cookies de sesión en el servidor (`signOut({scope:"local"})`) y el cliente redirige a `/` con toast. Si (4) falla, `perfiles.eliminacion_en` queda marcada y el reintento termina el trabajo; el error se muestra sin perder el progreso.

Tabla de destino de datos (también para `/privacidad` §8):
| Dato | Qué pasa |
|---|---|
| Cuenta de acceso y perfil (nombre, avatar, email, consentimientos) | **Se borra** |
| Votos | **Se borran** (el ranking se recalcula con el trigger de conteo) |
| Historial de votos y huellas de IP | **Se borran** |
| Reseñas (todas, con su `resenas_internas`) | **Se borran** (la valoración se recalcula) |
| Fotos pendientes/rechazadas | **Se borran** (archivo y fila) |
| Fotos aprobadas | **Se borran**, salvo que marque "dejar mis fotos aprobadas sin mi nombre": entonces `subida_por = null`, `autor = null` |
| Propuestas de lugar pendientes | **Se borran** |
| Propuestas aprobadas o rechazadas | **Se conservan sin autor** (`propuesto_por = null`): es información pública de un comercio, no un dato personal suyo |
| Reportes que envió | **Se anonimizan** (`usuario_id = null`) |
| Reclamos y ediciones, y el rol de responsable | **Se borran**; si era el único responsable, el lugar pierde la insignia |
| Contadores de límite de uso | **Se borran** |
| Registro de auditoría de moderación | Se conserva 24 meses con su id interno, sin nombre ni email |
| Copias de seguridad | Se sobrescriben a más tardar a los **14 días** (respaldo actual + previo) |

Antifraude (riesgo conocido): borrar la cuenta y volver a entrar con la misma cuenta de Google permite votar de nuevo. El costo es alto (reautenticar, borrar todo, aceptar Términos otra vez) y los picos de cuentas nuevas siguen disparando la alerta `cuentas_nuevas`. Se acepta; si se abusa, se evalúa un registro con HMAC del email hasta el cierre de temporada (pregunta abierta).
Restauración: `scripts/restaurar-respaldo.mjs` debe leer `auditoria` (`accion = 'cuenta.eliminar'`) del propio respaldo y omitir a esos ids; `docs/respaldo.md` lo explica. (backend)

### Modelo de datos (migración 17)
`perfiles.eliminacion_en timestamptz`; `exportar_mis_datos()`; `eliminar_datos_usuario(uuid, boolean) returns jsonb` (`security definer`, solo `service_role`; borra historial, limites_tasa `like '%usuario:<id>'`, propuestas pendientes, reseñas, votos; anonimiza fotos y reportes; baja la insignia de lugares donde era único responsable; devuelve conteos). Sin tablas nuevas, sin espacio extra.

### Archivos
Backend: migración 17, `acciones/cuenta.ts`, `app/api/mi-cuenta/datos/route.ts`, `respaldo` + `restaurar`. Frontend: `app/mi-cuenta/{PanelCuenta,SeccionDatos,ZonaEliminar}.tsx` (sección "Tus datos" con botón de descarga; "Zona de cuidado" con modal: lista de qué se borra con conteos reales, casilla de fotos, campo "ELIMINAR", botón rojo deshabilitado hasta coincidir; estados de carga/error), `/privacidad` §3, §6, §7, §8 (acceso y supresión ahora autoservicio, tabla de arriba, plazos de copias), `/terminos` si cita la baja por correo. Mantener `contacto` como vía alternativa.
Riesgos: borrado parcial (idempotente), JWT residual de la cuenta borrada hasta 1 h (las acciones fallan por falta de perfil y se cierran las cookies); descarga con datos personales por una sesión robada (reautenticación para borrar; la descarga solo tiene cupo y `no-store`).

---

## 8. Punto 6: PWA (T1)

Decisiones: manifest con la convención `src/app/manifest.ts` (estático), service worker **a mano** en `public/sw.js`, sin `next-pwa` ni Workbox.
- `manifest.ts` (developer): `id "/"`, `name "Paraná Elige"`, `short_name "Paraná Elige"`, `lang "es-AR"`, `start_url "/"` (sin parámetros), `scope "/"`, `display "standalone"`, `orientation "portrait"`, `background_color "#faf6f0"`, `theme_color "#faf6f0"` (coincide con `viewport.themeColor` y la cabecera crema), `categories ["food","travel"]`, `shortcuts` a `/categorias` y `/mapa`, `icons` 192 y 512 (`any`) + 512 `maskable`.
- Íconos (developer): `public/icons/marca.svg` con los mismos `path` de `MarcaLogo` (`#f26422`, `#f7b32b`, blanco) + `scripts/generar-iconos.mjs` (con `sharp`) que produce `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (logo al 60 % central sobre crema, zona segura) y `apple-touch-icon.png` (180). Se commitean (≈ 30–50 KB en total). **No se inventa logo.** `metadata.icons.apple` en `layout.tsx`.
- `public/offline.html` (frontend): autocontenida (CSS inline, SVG del pin inline, tipografía del sistema), "Sin conexión. Cuando vuelva internet seguimos con los rankings." + botón "Reintentar" (`location.reload()`), colores de marca.
- `public/sw.js` — estrategia segura:
  - `install`: precachea solo `/offline.html` y `/icons/icon-192.png`; `skipWaiting()`. `activate`: borra cachés de otras versiones (`const VERSION = "v1"`); `clients.claim()`.
  - `fetch` solo atiende `GET` del mismo origen. **Navegaciones**: red primero, y si falla, `offline.html`. **Nunca se cachea HTML ni RSC ni respuestas autenticadas.** **Se ignora (red directa, sin tocar)**: `/api/*`, `/admin*`, `/auth*`, `/ingresar`, `/mi-cuenta`, `/_next/image`, pedidos con `Authorization` o `Range`, otros orígenes (Supabase, Wikimedia, Google), y respuestas con `Cache-Control: no-store/private` o `Set-Cookie`.
  - Estáticos con hash `/_next/static/*` → cache-first (contenido inmutable); `/fotos/commons/*` e `/icons/*` → stale-while-revalidate. Tope de 80 entradas por caché con expulsión FIFO. Solo respuestas `200` y `basic`.
  - Sin push, sin background sync, sin precache de la app.
- Registro (developer): `src/components/pwa/RegistrarSW.tsx` (client) en `layout.tsx`, solo si `process.env.NODE_ENV === "production"` y tras `load`; `register("/sw.js", { scope: "/", updateViaCache: "none" })`.
- `next.config.ts` `headers()` (backend): para `/sw.js` → `Content-Type: application/javascript; charset=utf-8`, `Cache-Control: no-cache, no-store, must-revalidate`, `Content-Security-Policy: default-src 'self'; script-src 'self'`. `proxy.ts` excluye `sw.js|offline.html|manifest.webmanifest|icons/`.
- Instalable: cumple criterios de Chrome (manifest + SW con `fetch` + HTTPS). iOS: instalación manual (Compartir > Agregar a inicio); no se promete prompt. Un botón "Instalar la app" no es parte de esta fase.
- Legal: el SW no guarda datos personales ni cookies; sin banner.
Riesgos: SW viejo atascado (mitigado con `no-cache`, `updateViaCache: none`, `skipWaiting`/`claim`, caché versionada); servir una página de otra sesión (por diseño no se cachea HTML); cuota del navegador (topes por caché). QA: Lighthouse PWA/installability, modo avión, y comprobar que `/mi-cuenta` y `/admin` no aparecen en `Cache Storage`.

---

## 9. Punto 7: búsqueda global (T2)

### Datos (migración 14)
- Extensiones `pg_trgm` y `unaccent` (esquema `extensions`; ya vienen en Supabase free).
- `public.normalizar_busqueda(text)` `immutable` (envoltura sobre `unaccent` + `lower`, patrón estándar para poder indexar).
- `lugares.busqueda text` mantenida por trigger `before insert or update of nombre, barrio, rubro, etiquetas`: `normalizar_busqueda(nombre || ' ' || barrio || ' ' || rubro || ' ' || array_to_string(etiquetas,' '))` (comienza por el nombre); backfill en la misma migración.
- Índice `lugares_busqueda_trgm` GIN (`gin_trgm_ops`) parcial `where estado = 'aprobado'`. Costo: unos pocos cientos de KB a miles de lugares.
- RPC `public.buscar(p_q text, p_limite int default 8) returns jsonb`: `stable`, `security invoker` (la RLS ya limita a `aprobado`), `execute` para `anon, authenticated`. Normaliza y recorta `p_q` (2–60 caracteres; escapa `% _ \`); lugares: todos los términos deben aparecer (`like '%t%'`), y con un solo término se admite similitud (`word_similarity ≥ 0,45`) para errores de tipeo; orden: coincide por prefijo del nombre, similitud, nombre; categorías: `activa` cuyo `nombre/titulo` normalizado contiene el término (tabla chica, sin índice). Devuelve como máximo 8 lugares y 4 categorías, con la categoría principal de cada lugar.
- Etiquetas y barrios entran por `busqueda` (ej. "pareja", "costanera", "vista al río"). No se registra qué se busca.

### Contrato
```ts
// GET /api/buscar?q=<2..60 chars>
export type ResultadoBusqueda = {
  lugares: { slug: string; nombre: string; barrio: string | null; rubro: string | null; categoria: { slug: string; nombre: string } | null }[];
  categorias: { slug: string; nombre: string; seccion: string }[];
};
// 200 ResultadoBusqueda | 400 q inválida (<2 o >60). "Cache-Control: public, s-maxage=60, stale-while-revalidate=300"
```
Route Handler (backend) con `crearClientePublico()`; sin sesión; `proxy.ts` excluye `api/buscar`. Abuso: respuesta cacheada en CDN por `q`, límite fijo de 8, consulta indexada; riesgo de barrido aceptado (cuesta lo mismo que una ficha).

### UI (frontend; hook de developer)
`useBuscador()` (`src/lib/cliente/buscador.ts`): debounce 220 ms, mínimo 2 caracteres, `AbortController` (descarta respuestas viejas), caché en memoria de 30 consultas, estados `inactivo | cargando | listo | error`, aplana en `opciones[]` con ids estables. No usa `localStorage`.
`BuscadorGlobal` (`components/busqueda/`): patrón **combobox con listbox** de WAI-ARIA: `input type="search"` con `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; opciones `role="option"` agrupadas en "Lugares" y "Rankings"; ↑/↓ (cíclico), Inicio/Fin, Enter abre la activa (o la primera), Esc cierra y luego borra, Tab cierra; región `aria-live="polite"` ("5 resultados" / "Sin resultados"); `font-size ≥ 16 px` (sin zoom en iOS), `enterkeyhint="search"`, objetivos ≥ 44 px, texto resaltado sin depender solo del color, foco visible (`lapacho`).
- Escritorio (≥ lg): botón redondo con lupa en el encabezado, entre la navegación y la cuenta; abre un panel anclado debajo (ancho 28 rem); atajo `/` (solo si el foco no está en un campo editable).
- Móvil: el campo va **arriba dentro de la hamburguesa** (`#menu-movil`), los resultados se muestran debajo del campo antes de los links; no se agrega ningún botón a la barra (a 360 px ya no entra).
- Estados: vacío con ayuda ("Probá con un nombre, un barrio o una categoría"), cargando (esqueleto de 3 filas), sin resultados con enlace "¿Falta el lugar? Proponelo" a `/proponer`, error "No pudimos buscar. Probá de nuevo".
- **No romper el mapa**: el panel debe quedar por encima de Leaflet (revisar la jerarquía `z` que se arregló en el PR #6; `header` es `z-40`); `/` no debe dispararse con foco en el mapa; QA obligatorio en `/mapa` a 390 y 1440 con el panel abierto.
Archivos: Backend migración 14, `api/buscar/route.ts`, `proxy.ts`. Developer `lib/cliente/buscador.ts`, tipos. Frontend `components/busqueda/*`, `components/layout/Encabezado.tsx`.

---

## 10. Escalabilidad, límites y qué se rompe primero

| Recurso | Impacto de la fase 2 | Mitigación / umbral |
|---|---|---|
| Base 500 MB | reseñas ≈ 4 MB, errores ≤ 0,4 MB, búsqueda < 1 MB, solicitudes mínimas | contador `/admin` ya avisa al 80 % |
| Storage 1 GB | **0** (OG, íconos y errores no usan Storage; no hay subidas nuevas) | sin cambios |
| Hobby: funciones | OG, búsqueda, errores, reseñas "ver más" | CDN `s-maxage`; OG cacheado; búsqueda debounced y cacheada |
| Web Analytics 50.000 eventos/mes | se pausa solo al pasarse, sin cobro | si pasa el umbral, muestrear con `beforeSend` o pasar a Pro (decisión comercial ya prevista) |
| Cron Hobby (2) | no se agregan crons: el diario suma retención y purgas | respeta el límite |
| Cold start / payload | `ImageResponse` ≈ 1–2 s en frío | cacheado en CDN; los crawlers esperan |
| Moderación humana | reseñas + reclamos + ediciones + errores | tres contadores en `/admin`; ajustes de premoderación |
Lo primero que se rompe: cola de moderación de reseñas (todas pasan por admin) y el cupo de eventos de Analytics. Ambos tienen válvula (ajuste de premoderación, muestreo).

## 11. Seguridad y legal (Ley 25.326), resumen

- Mínimo privilegio: todo dato nuevo con RLS; funciones nuevas `security definer` con `set search_path = ''` y `execute` solo a `service_role` (salvo `buscar`, `exportar_mis_datos` y `resumen_admin_fase2` con control interno de rol).
- Sin tracking: Analytics sin cookies, errores sin identificadores, búsqueda sin registro, compartir sin UTM.
- Principio de finalidad y minimización: contacto de reclamo se anula a los 30 días; errores a los 14 días; hash de IP a los 90 (ahora sí corre, ver hallazgo 1).
- Derechos ARCO: acceso (descarga JSON) y supresión (baja autoservicio) con plazos inmediatos; `/contacto` sigue para rectificación y casos excluidos.
- Pendiente previo al lanzamiento comercial (ya señalado en `src/lib/legal.ts`): completar CUIT, domicilio y correo del titular; revisar la inscripción de la base de datos ante la AAIP (art. 21). Fuera de alcance de este plan.
- `security-review` obligatorio sobre `eliminarMiCuenta`, `/api/errores`, `/api/mi-cuenta/datos` y las RPC nuevas antes de cada deploy.

## 12. Acciones manuales del usuario (ninguna implica claves ni cuentas nuevas)

1. Pegar las migraciones 13 a 17 en el SQL Editor de Supabase, una tanda por vez (guía `docs/aplicar-migraciones-3.md`).
2. Vercel → proyecto → **Analytics** → Enable, y **Speed Insights** → Enable (después de mergear T1).
3. (Ya existente) completar los datos del titular en `src/lib/legal.ts` antes de abrir al público.
No hay variables de entorno nuevas: se reutilizan `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `IP_HASH_SALT`, `NEXT_PUBLIC_SITE_URL`.

## 13. Criterios de aceptación por tanda (para `demanding-client-qa`)

- T1: provocar un error de cliente y uno de servidor → aparecen en `/admin/errores` y suben el contador; 25 errores iguales no pasan de 1 fila por día; `/cookies` y `/privacidad` actualizadas; manifest sin errores en DevTools, instalable en Chrome Android, offline muestra `offline.html`, `/admin` y `/mi-cuenta` ausentes de `Cache Storage`; cron diario ejecuta retención (probar con `curl` y el log).
- T2: buscar "pizza", "costanera", "pareja" y un error de tipeo ("pizzeriaa") devuelve resultados en < 400 ms desde caché; teclado completo y lector; hamburguesa a 360 y 390 sin scroll horizontal; `/mapa` con panel abierto sin solaparse con Leaflet; las imágenes OG se ven bien en el depurador de WhatsApp/Facebook y pesan < 150 KB; compartir en móvil abre la hoja nativa y en escritorio muestra el menú.
- T3: una reseña pasa pendiente → publicada → editada → vuelve a moderación; un lugar propio se rechaza; con 3 reportes se oculta; el % aparece solo con ≥ 5; reclamo → aprobación → insignia en la ficha → edición propuesta → aprobada actualiza datos y horarios.
- T4: la descarga contiene solo datos propios y ningún hash; la baja deja la base sin filas de esa persona (verificar con SQL) y el ranking se recalcula; admins y suspendidos reciben el aviso correcto; el texto de `/privacidad` coincide con la tabla.
