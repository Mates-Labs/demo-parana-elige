# Plan de arquitectura: Fase 3 de Paraná Elige (3 tandas)

> Repo `Mates-Labs/demo-parana-elige`, base `main` @ `df7a925`. Autor: `@architect`. Sin código de producción: lo ejecutan `backend-specialist`, `developer`, `frontend-specialist`, `demanding-client-qa` y `devops-deployer`. Un PR por tanda.
> Stack sin cambios: Next.js 16.5 (`cacheComponents: true`), Supabase free, Vercel Hobby. Antes de tocar caché, `proxy.ts`, Route Handlers o `after`, leer `node_modules/next/dist/docs/` (AGENTS.md).
> Marca propia (tokens de `src/app/globals.css`, "Costanera ilustrada"). Sin cookies de tracking. Ley 25.326 y Ley 24.240.

## 0. Hallazgos (cambian el plan)

1. **El admin no puede cargar horarios.** `horarios_lugar` solo se llena cuando se aprueba un pedido del responsable; los seeds no traen ninguno. Sin un editor en `/admin`, el filtro "Abierto ahora" nace vacío: entra en T5.
2. **No existe "quitar voto"**, solo cambiarlo. El abuso posible de cupones es cambiar de lugar para juntar códigos, y borrar la cuenta para volver a empezar.
3. **Un voto anulado queda anulado** aunque la persona lo cambie (`emitir_voto` no toca `anulado`). Se mantiene. No hay forma de revertir una anulación: entra en T6.
4. `alertas_votos.tipo` tiene `check` (`pico_lugar`, `ip_repetida`, `cuentas_nuevas`): sumar tipos exige reemplazarlo.
5. **Vercel Hobby es solo para uso no comercial** (guía de uso justo). Cupones para locales puede contar como uso comercial. Ver decisión D1.
6. El ingreso de desarrollo exige `next dev` y Supabase local. No se toca: las pruebas inyectan la sesión desde afuera (T7).
7. `/privacidad` y la hoja de reclamo dicen que no mandamos correos: se reescriben en T5.

## 1. Orden, dueños y migraciones

| Tanda | Contenido | Por qué en este orden |
|---|---|---|
| T5 | Abierto ahora, "Quiero ir", avisos por correo | Sin tocar el ranking ni el voto |
| T6 | Antifraude, cupones | El antifraude va antes que el incentivo, en el mismo PR y en ese orden de commits |
| T7 | Pruebas y CI | Congela lo anterior. Ver D6: un CI mínimo puede adelantarse a T5 |

Un archivo, un escritor por tanda.

| Especialista | Posee |
|---|---|
| `backend-specialist` | `supabase/migrations/*`, `docs/aplicar-migraciones-4.md`, `src/proxy.ts`, `src/app/api/**`, `src/lib/acciones/*`, `src/lib/datos/*`, `src/lib/correo/*`, `src/lib/tipos.ts`, `src/lib/respaldo.ts`, `scripts/{restaurar-respaldo,filtrar-cuentas-eliminadas}.mjs`, `.env.example` |
| `developer` | `src/lib/*.ts` puros (`horarios.ts`, `cupones.ts`), `src/lib/validacion/*`, `src/lib/cliente/*`, `src/components/auth/SesionProvider.tsx`, `package.json`, `package-lock.json`; en T7 `tests/**`, `vitest.config.ts`, `playwright.config.ts`, `.github/workflows/ci.yml` |
| `frontend-specialist` | `src/components/**` (salvo `auth/`), páginas de `src/app/**` (ficha, ranking, mapa, inicio, mi-cuenta, admin, legales, bases) |

| Migración | Tanda | Contenido |
|---|---|---|
| `20261220000100_guardados.sql` | T5 | `guardados`, tope, `exportar_mis_datos()` y `eliminar_datos_usuario()` ampliadas |
| `20261220000200_avisos_correo.sql` | T5 | `avisos_correo`, `perfiles.avisos_correo`, triggers de encolado, `tomar_avisos()`, purga en `aplicar_retencion()` |
| `20261220000300_antifraude_revision.sql` | T6 | `anulaciones_votos`, `votos.anulacion_id`, señales, anular y restaurar |
| `20261220000400_cupones.sql` | T6 | `cupones`, `cupon_codigos`, `otorgar_cupones()`, `canjear_cupon()`, trigger de suspensión, export/baja ampliadas |

Reglas (igual que fase 2): idempotentes, RLS en toda tabla nueva, GRANT explícito, `security definer` con `set search_path = ''`, al reemplazar una función partir de su última versión, el código tolera que la migración no esté aplicada. El usuario las pega en el SQL Editor **antes** de mergear cada PR.

---

## 2. T5

### 2.1 Abierto ahora

**Decisión: el estado se calcula en el navegador** con los horarios que viajan en los datos cacheados. No se usa `new Date()` en el servidor ni `searchParams` para filtrar: el caché de Next queda como está y el resultado es exacto al minuto.

```ts
// src/lib/horarios.ts (puro, developer)
export const ZONA = "America/Argentina/Cordoba";
export type TramoCompacto = [dia: number, abreMin: number, cierraMin: number]; // dia 0 = domingo, día en que ABRE
export type EstadoHorario =
  | { estado: "abierto"; cierra: string }                        // "HH:MM"
  | { estado: "cerrado"; abre: { dia: number; hora: string } | null }
  | { estado: "sin_dato" };
export function compactar(tramos: HorarioTramo[]): TramoCompacto[];
export function estadoHorario(tramos: TramoCompacto[], ahora: Date): EstadoHorario;
```
Reglas: la hora local sale de `Intl.DateTimeFormat` con `timeZone: ZONA` (nunca de la zona del dispositivo). `cierra < abre` cruza medianoche, así que hay que mirar los tramos de hoy y el derrame de los de ayer (incluye sábado a domingo). Apertura inclusiva, cierre exclusivo. Lugar sin tramos = `sin_dato` (nunca "cerrado", aunque tenga `horario_nota`). Tramos contiguos se unen para informar la hora de cierre. No se contemplan feriados.

- `src/lib/cliente/useAhora.ts`: `useSyncExternalStore`, snapshot de servidor `null`, refresco cada 60 s y al volver a la pestaña. Con `null` no se pinta estado (sin error de hidratación).
- Datos (backend): `LugarResumen.horarios: TramoCompacto[]`; `datos/ranking.ts` (`lugaresPorId`) y `datos/lugares.ts` (mapa) suman `horarios_lugar (dia, abre, cierra)` al select. Al guardar o aprobar horarios: `updateTag` de `TAG_LUGARES`, `tagLugar(slug)` y `TAG_RANKINGS`.
- Admin (backend + frontend): `EditorLugar` suma el editor de tramos (reutilizar el de `FormularioEdicion`), hasta 14, guardado en `guardarLugar`.
- UI: estado en la ficha ("Abierto, cierra 01:00"); interruptor "Abierto ahora" en ranking y mapa (estado local). En el ranking **no se renumeran los puestos**. Aviso visible: "N lugares sin horario cargado" y enlace "según el horario informado". Estado vacío diseñado.

### 2.2 Guardados "Quiero ir"

```sql
guardados (usuario_id uuid references perfiles on delete cascade,
           lugar_id  uuid references lugares on delete cascade,
           creado_en timestamptz not null default now(),
           primary key (usuario_id, lugar_id));
-- índice (usuario_id, creado_en desc) y (lugar_id)
```
RLS: `select`, `insert`, `delete` solo lo propio; `insert` exige lugar `aprobado`; sin `update`; ni siquiera el admin lo lee. Trigger: máximo 200 por persona.

```ts
// src/lib/acciones/guardados.ts
export function alternarGuardado(lugarId: string, guardar: boolean): Promise<Resultado<{ guardado: boolean }, CodigoErrorComun | "limite">>; // idempotente, 100/día
// src/lib/datos/guardados.ts
export type Guardado = { lugarId: string; slug: string; nombre: string; barrio: string | null; horarios: TramoCompacto[]; guardadoEn: string };
export function obtenerMisGuardados(): Promise<Guardado[]>; // solo aprobados
```
- Los ids guardados se cargan una vez en `SesionProvider` (igual que los votos propios): botones en ficha y ranking sin volver dinámicas las páginas. Sin sesión, `pedirIngreso`.
- `/mi-cuenta`: sección "Quiero ir" con estado abierto, quitar, y vacío con enlace a `/categorias`.
- Baja: `delete` explícito en `eliminar_datos_usuario` (suma el conteo). Exportar: clave `guardados: [{lugar, guardado_en}]`. `respaldo.ts` `TABLAS` suma `guardados` (después de `lugares`); el filtro de restauración los omite para cuentas borradas.

### 2.3 Avisos por correo

**Decisión: bandeja de salida en la base, adaptador con dos proveedores, apagado sin credenciales.** Sin cron nuevo.

```ts
// src/lib/correo/ (solo servidor)
export type Correo = { para: string; asunto: string; texto: string; html: string; bajaUrl: string };
export interface Proveedor { enviar(c: Correo): Promise<{ ok: true } | { ok: false; reintentar: boolean; codigo: string }> }
export function obtenerProveedor(): Proveedor | null; // Resend si RESEND_API_KEY y CORREO_REMITENTE; si no Gmail si SMTP_USUARIO y SMTP_CLAVE_APP; si no null
export function despacharAvisos(maximo: number): Promise<{ enviados: number; fallidos: number; omitidos: number }>;
```
Gmail: `nodemailer` (dependencia nueva) a `smtp.gmail.com:465`. Resend: `fetch` a su API, sin SDK.

```sql
avisos_correo (id bigint identity pk,
  usuario_id uuid not null references perfiles on delete cascade,
  tipo text check (tipo in ('lugar_aprobado','lugar_rechazado','foto_aprobada','foto_rechazada','reclamo_aprobado','reclamo_rechazado')),
  objetivo_id uuid not null,
  datos jsonb not null,               -- nombre y slug del lugar, motivo; NUNCA el correo
  estado text not null default 'pendiente' check (estado in ('pendiente','enviando','enviado','fallido','omitido')),
  intentos smallint not null default 0, proximo_intento_en timestamptz not null default now(),
  error text, creado_en timestamptz not null default now(), enviado_en timestamptz,
  unique (tipo, objetivo_id, usuario_id));
perfiles.avisos_correo boolean not null default true;
```
- Encolan **triggers** al pasar de `pendiente` a aprobado o rechazado en `lugares` (`propuesto_por`), `fotos` (`subida_por`) y `solicitudes_lugar` (tipo `reclamo`). Cubre todas las vías. No encola si el autor es quien modera o si apagó los avisos. El trigger nunca hace fallar la moderación (`exception when others`).
- RLS sin acceso cliente. `tomar_avisos(n)` (`service_role`) reclama con `for update skip locked` y recupera los `enviando` de más de 15 min.
- Envío: (a) `after()` en las acciones de moderación (hasta 5); (b) `/api/cron/diario` (hasta 30, secuencial, después de la retención, `maxDuration = 60`). El correo se lee al enviar con `auth.admin.getUserById`.
- Reintento: hasta 4 intentos (espera mínima 1 h, 6 h, 24 h; en la práctica manda el cron diario); error permanente va a `fallido` sin reintentar; más de 7 días sin salir, `omitido`. Purga de filas a los 30 días.
- Límites propios: `consumirLimite("correo:global", 100, "1 day")`. Gmail gratis ronda los 500 destinatarios por día y Resend gratis 100 por día y 3.000 por mes **[sin verificar: confirmar al implementar]**.
- Solo envía con `VERCEL_ENV=production` o contra Supabase local. Asunto y cuerpo sin contenido de terceros; texto escapado en el HTML.
- Baja: interruptor en `/mi-cuenta` (`cambiarAvisosCorreo(activo: boolean)`) y enlace en cada correo más cabeceras `List-Unsubscribe` y `List-Unsubscribe-Post`.

```ts
// GET  /api/avisos/baja?u=<uuid>&t=<hmac>  -> 200 HTML con botón de confirmación (GET no modifica nada)
// POST /api/avisos/baja?u=<uuid>&t=<hmac>  -> 200 baja aplicada | 400 enlace inválido | 429
// t = HMAC-SHA256(CRON_SECRET, "baja:" + u), comparación en tiempo constante. Sin sesión, no-store.
```
`proxy.ts` excluye `api/avisos`. Admin: fila "Avisos fallidos" en el resumen y estado "correo desactivado" si no hay proveedor.

Variables nuevas (todas de servidor, opcionales): `SMTP_USUARIO`, `SMTP_CLAVE_APP`, `RESEND_API_KEY`, `CORREO_REMITENTE`.

**Texto legal:** `/privacidad` (finalidad: avisarte el resultado de lo que enviaste; proveedor Google o Resend, con transferencia internacional; retención 30 días; cómo desactivarlos), `/terminos` (avisos del servicio, sin publicidad), hoja de reclamo ("Te avisamos por correo a tu cuenta"), `/cookies` sin cambios. Marketing queda prohibido con este canal.

---

## 3. T6

### 3.1 Antifraude

**Decisión: señalar y que decida una persona.** Ningún voto se anula solo. Sin datos personales nuevos: se usan `votos_historial`, `perfiles.creado_en` e `ip_hash` (que sigue anulándose a los 90 días).

| Señal por voto | Puntos |
|---|---|
| Cuenta con menos de 24 h al votar | 2 |
| Votó antes de 10 min desde que creó la cuenta | 2 |
| Misma `ip_hash` con 3 o más cuentas al mismo lugar en 24 h | 2 |
| Cuenta cuyos votos son todos a ese lugar | 1 |
| El lugar tenía un cupón activo | 0 (informativa) |

Se preseleccionan los votos con **4 puntos o más** (ajustable). Las señales se calculan al abrir la alerta, no se guardan. Alerta nueva `cambios_repetidos`: 5 o más cambios de voto de una cuenta en 24 h. Umbrales en `ajustes_antifraude` (columnas nuevas con esos valores por defecto); los actuales (25 en 10 min, 8 cuentas por IP en 60 min) no cambian.

```sql
anulaciones_votos (id uuid pk, alerta_id uuid references alertas_votos on delete set null,
  motivo text not null check (char_length(motivo) between 5 and 300),
  cantidad int not null, creado_por uuid, creado_en timestamptz default now(),
  revertida_por uuid, revertida_en timestamptz);
votos.anulacion_id uuid references anulaciones_votos on delete set null;
```
- `anular_votos(p_alerta uuid, p_votos uuid[], p_motivo text)`: verifica que los ids pertenezcan a la alerta; crea el lote; el trigger de conteo ya descuenta. `anular_votos_alerta` pasa a usarla.
- `restaurar_anulacion(p_lote uuid)`: `anulado = false` solo para ese lote. Idempotente. Ambas auditan y exigen `es_admin()`.
- Backfill: los anulados previos (`anulado_motivo like 'Alerta %'`) se agrupan en un lote por alerta.
- `conteo_votos`, `votos_semana`: confirmar que excluyen anulados (tras restaurar deben volver los números).

```ts
export type Senal = "cuenta_nueva" | "voto_inmediato" | "ip_compartida" | "solo_este_lugar" | "con_cupon";
export type VotoSospechoso = { votoId: string; alias: string /* "Cuenta 1" */; puntos: number; senales: Senal[]; votadoEn: string; anulado: boolean };
export function obtenerVotosDeAlerta(alertaId: string): Promise<VotoSospechoso[] | null>; // admin, tope 200
export function anularVotos(alertaId: string, votoIds: string[], motivo: string): Promise<Resultado<{ anulados: number }>>;
export function restaurarAnulacion(loteId: string): Promise<Resultado<{ restaurados: number }>>;
export function descartarAlerta(alertaId: string, nota?: string): Promise<Resultado<null>>;
```
UI `/admin/alertas`: cola (abiertas primero), detalle con señales explicadas, selección, confirmación con motivo, historial de lotes con "Revertir" y recálculo de rankings (`revalidateTag`). La persona ve en `/mi-cuenta` que su voto no cuenta y cómo reclamar (`/contacto`).

### 3.2 Cupones por votar

Decidido por el usuario: se entrega al votar y el lugar muestra **"Beneficio por votar"**.

Reglas:
- Un cupón activo por lugar. Lo carga solo el admin, a pedido del local (queda quién lo pidió y cuándo).
- Se entrega al votar o cambiar el voto a ese lugar **dentro de la vigencia**. Quien ya había votado antes no lo recibe.
- Un código por persona por cupón, aunque cambie el voto, vuelva o borre la cuenta: la unicidad es por `huella = HMAC-SHA256(IP_HASH_SALT, "cupon:" + correo normalizado)`. Sin `IP_HASH_SALT`, los cupones quedan apagados.
- Antiabuso: cuenta de 24 h o más; máximo 3 cupones por persona cada 7 días; el responsable del lugar no recibe el suyo; voto anulado suspende el código (restaurar lo reactiva); un código usado no cambia.
- Stock: `for update` sobre el cupón; agotado o vencido, se retira la etiqueta y el voto sigue funcionando. Un código borrado o anulado no devuelve stock.
- Con códigos entregados son **inmutables** título, condiciones, fechas y lugar. Solo se puede pausar (deja de entregar; los entregados valen) o subir el tope.

```sql
cupones (id uuid pk, lugar_id uuid not null references lugares on delete restrict,
  titulo text check (char_length(titulo) between 5 and 80),
  condiciones text check (char_length(condiciones) between 20 and 1000),
  desde timestamptz not null, hasta timestamptz not null, canje_hasta timestamptz not null,  -- desde < hasta <= canje_hasta
  tope int check (tope between 1 and 500), entregados int not null default 0,
  estado text check (estado in ('borrador','activo','pausado','finalizado')),
  pedido_por text check (char_length(pedido_por) between 3 and 200),  -- interno, no público
  creado_por uuid, creado_en timestamptz default now());
-- índice único parcial (lugar_id) where estado = 'activo'
cupon_codigos (id uuid pk, cupon_id uuid not null references cupones on delete restrict,
  usuario_id uuid references perfiles on delete set null, huella text, voto_id uuid,
  codigo text not null unique,   -- 8 caracteres sin ambiguos (sin 0 O 1 I L), se muestra PE-XXXX-XXXX
  estado text check (estado in ('vigente','usado','suspendido','anulado')),
  creado_en timestamptz default now(), usado_en timestamptz, usado_por uuid,
  unique (cupon_id, huella));
```
RLS: cupones, admin todo; público solo por la vista `cupones_publicos` (lugar, título, condiciones, fechas, `disponible`; sin `pedido_por`). `cupon_codigos`: cada uno lee los suyos; nadie escribe desde el cliente; el responsable **no** puede listar códigos.

Funciones: `otorgar_cupones(usuario, lugar, huella)` (`service_role`, la llama `votar()` después de `emitir_voto`, también con `sin_cambios` si el voto es posterior a `desde`; si falla, el voto queda igual y se reintenta al volver a tocar). `canjear_cupon(codigo, lugar)` y `deshacer_canje` (solo admin). `purgar` en retención: `huella` a `null` 30 días después de `canje_hasta`.

**Canje, sin cuentas pagas:** el local verificado (cuenta Google gratis ya aprobada como responsable) entra a `/mi-cuenta/lugares/[slug]`, escribe el código y lo marca usado. Sin responsable, lo marca el admin en `/admin/cupones` (el local le manda los códigos).

```ts
export type CuponPublico = { lugarId: string; titulo: string; condiciones: string; desde: string; hasta: string; canjeHasta: string; disponible: boolean };
export type MiCupon = { codigo: string; lugar: { slug: string; nombre: string }; titulo: string; condiciones: string; canjeHasta: string; estado: "vigente" | "usado" | "suspendido" | "anulado" | "vencido" };
export function obtenerCuponesActivos(): Promise<Record<string /* lugarId */, CuponPublico>>; // "use cache", tag "cupones"
export function obtenerMisCupones(): Promise<MiCupon[]>;
// ResultadoVoto suma: cupon: MiCupon | null
export function guardarCupon(datos: unknown): Promise<Resultado<{ id: string }>>;                       // admin
export function cambiarEstadoCupon(id: string, estado: "activo" | "pausado" | "finalizado"): Promise<Resultado<null>>; // admin
export function canjearCupon(codigo: string, lugarId: string): Promise<Resultado<{ titulo: string; usadoEn: string },
  CodigoErrorComun | "no_existe" | "ya_usado" | "vencido" | "suspendido" | "no_responsable" | "limite">>; // 30/día; "no_existe" también si es de otro lugar
```
UI: etiqueta "Beneficio por votar" en ranking, ficha, inicio y la imagen OG del ranking, siempre que se muestre el puesto; condiciones, vigencia y stock **visibles antes de votar**; código en la confirmación del voto y en `/mi-cuenta` ("Mis beneficios").

Cuenta: exportar suma `cupones: [{lugar, titulo, codigo, estado, entregado_en, usado_en}]`; baja: códigos sin usar a `anulado`, todos con `usuario_id = null`, `huella` retenida hasta la purga (declararlo). Respaldo: `cupones`, `cupon_codigos`, `anulaciones_votos` y `votos.anulacion_id`; el filtro de restauración anonimiza los de cuentas borradas.

**Legal (antes de activar el primero):**
- Ley 24.240, arts. 7, 8 y 10 bis: la oferta obliga. Mostrar quién la ofrece (el local), condiciones, vigencia de entrega y de canje, cantidad disponible, que no es canjeable por dinero y qué hacer si no la cumplen.
- `/terminos` (sección nueva), `/bases-del-ranking` (hay lugares que ofrecen beneficios, etiquetados; votos comprados fuera de este sistema se anulan), `/privacidad` (huella, plazos; el local solo ve que el código es válido).
- Acuerdo escrito simple con cada local: honra los códigos emitidos aunque pause el cupón.
- Lo revisa un abogado antes de activar. No es sorteo: cada voto válido recibe lo mismo mientras haya stock.

**Riesgo de compra de votos:** es real y se asume por decisión de producto. Mitigado con transparencia (etiqueta), tope 500, cuenta de 24 h, límite de 3 por semana y la cola de revisión. Si el admin ve que distorsiona, pausa el cupón. No se mitiga: quien tenga varias cuentas reales.

---

## 4. T7: pruebas y CI

**Decisión: Vitest para lógica y reglas, Playwright para navegador, y un Supabase efímero dentro de GitHub Actions** (el runner trae Docker). Producción no se toca, no hace falta segundo proyecto ni Docker en la PC.

```
tests/unit/          puros: horarios, validaciones (resena, propuesta, reclamo, foto), ranking-orden,
                     duplicados, rutas, texto, compartir, cupones, filtro de restauración
tests/integracion/   reglas de la base con supabase-js: RLS (anon no lee privado), un voto por categoría,
                     anular y restaurar, stock y unicidad de cupón, baja sin filas residuales, exportar
tests/e2e/           navegador 390 y 1440: inicio, ranking, ficha, mapa, buscar, legales, 404;
                     con sesión: votar, guardar, cupón, canje, moderar, borrar cuenta
tests/apoyo/         sesion.ts (crea usuario y cookies), base-local.ts (guarda de seguridad)
```
- **Sesión sin tocar la app:** `createUser` con clave en la base local, `signInWithPassword` con `@supabase/ssr` y un almacén de cookies en memoria, luego `context.addCookies`. No se agrega ninguna puerta de ingreso al código de producción.
- **Guarda obligatoria:** `base-local.ts` aborta si el host de Supabase no es `127.0.0.1` o `localhost`.
- En la PC sin Docker: `npm test` (solo unitarias) y `tsc`/`lint`. Integración y navegador corren en CI (o en local si se enciende Docker Desktop).
- `ci.yml` (`pull_request` y push a `main`, `permissions: contents: read`, acciones fijadas por SHA, **cero secretos**):
  1. `calidad`: `npm ci`, `lint`, `tsc --noEmit`, `npm test`, `npm audit --omit=dev --audit-level=high`, `build` sin variables.
  2. `integracion`: CLI de Supabase con versión fija, `supabase start` (aplica todas las migraciones desde cero) y seeds, claves leídas de `supabase status`, integración, `build`, `next start`, Playwright; sube trazas solo si falla (`retention-days: 7`, sin datos reales).
- Verificar al implementar que la CLI elegida lee `supabase/config.jsonc` y que las 22 migraciones aplican limpias desde cero; si alguna falla, se corrige sin cambiar el esquema resultante.
- Scripts: `test`, `test:integracion`, `test:e2e`. Dependencias de desarrollo: `vitest`, `@playwright/test`. Alias de `server-only` a vacío en Vitest.
- GitHub free: 2.000 min al mes en repos privados (públicos sin límite); estimar 10 min por corrida. `concurrency` con `cancel-in-progress`.

---

## 5. Límites, riesgos y orden

| Recurso | Impacto | Umbral y mitigación |
|---|---|---|
| Base 500 MB | guardados, avisos (30 días) y cupones: pocos MB | Sin cambios de aviso al 80 % |
| Storage 1 GB | 0 | Sin archivos nuevos |
| Funciones Vercel | envío en `after` y cron; baja de correo | Tope 30 por corrida |
| Correo | 100 por día propios | Lo primero que se rompe: atraso o bloqueo de Gmail. Pasar a Resend con dominio |
| Payload | horarios compactos en ranking y mapa | Menos de 200 B por lugar |
| Moderación humana | alertas y canjes de locales sin responsable | Contadores en `/admin` |

Orden de implementación:
1. T5: migraciones 0100 y 0200; `horarios.ts`; datos y editor admin; guardados; correo (apagado); UI; textos legales; QA; deploy.
2. T6: migración 0300 y cola de revisión; migración 0400; voto con cupón; canje; UI; textos legales; `security-review` de `otorgar_cupones`, `canjear_cupon`, anulaciones y la baja por enlace; QA; deploy sin cupones activos.
3. T7: unitarias, CI, integración, navegador.

Criterios de aceptación (`demanding-client-qa`):
- T5: un tramo 20:00 a 02:00 figura abierto a las 01:00 del día siguiente, con el dispositivo en otra zona horaria; sin horario no aparece en el filtro y se avisa; consola sin errores de hidratación; guardados persisten, se exportan y se borran; sin credenciales todo modera igual y nada se envía; con credenciales llega un correo y la baja funciona; 360 y 390 sin scroll horizontal.
- T6: anular y revertir deja el ranking idéntico; el segundo voto al mismo lugar no da otro código; con tope 1, dos votos simultáneos entregan uno; un responsable de otro lugar no puede canjear; la etiqueta y las condiciones se ven antes de votar.
- T7: CI en verde en un PR limpio y en rojo si se rompe una regla a propósito; sin secretos en el repo ni en los logs; la guarda rechaza una URL que no sea local.

Acciones manuales del usuario: pegar las 4 migraciones; crear la cuenta Gmail del proyecto con verificación en dos pasos y contraseña de aplicación y cargarla en Vercel (solo Producción); cargar horarios; marcar los checks de CI como obligatorios en `main`.

---

## 6. Decisiones que necesitan al usuario

| N.º | Decisión | Opción por defecto |
|---|---|---|
| D1 | Vercel Hobby no admite uso comercial; los cupones para locales pueden serlo | Seguir en Hobby como demo, sin cobrar a locales y sin activar cupones reales; antes de cobrar o lanzar, pasar a Pro o migrar |
| D2 | Correo remitente | Gmail nuevo solo del proyecto; Resend cuando haya dominio |
| D3 | Avisos activados de fábrica | Sí (son sobre envíos propios), con baja en cada correo |
| D4 | Límites de cupones | 1 activo por lugar, tope 500, 3 por persona cada 7 días, cuenta de 24 h |
| D5 | Activar cupones reales | Después de la revisión de un abogado y del acuerdo con el local; el código sale sin ninguno activo |
| D6 | Adelantar a T5 un CI mínimo (lint, tipos, build y migraciones desde cero) | Sí: hoy no hay dónde probar una migración antes de pegarla en producción |
| D7 | QA con sesión de T5 y T6 sin ensuciar producción | Encender Docker Desktop y usar Supabase local; si no se puede, cuenta de prueba en producción y limpieza posterior |
