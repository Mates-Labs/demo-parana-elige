# Plan de arquitectura: Paraná Elige en Supabase (free) + Vercel

> Repo `Mates-Labs/demo-parana-elige`, base `main` @ `d8a66e6`. Fecha: 09/12/2026. Autor: `@architect`. No contiene código de producción: lo ejecutan `backend-specialist`, `developer`, `frontend-specialist`, `demanding-client-qa` y `devops-deployer`.
> Reemplaza a `docs/plan-migracion-cloudflare.md` (archivado). Los límites de Supabase se verificaron en https://supabase.com/pricing el 09/12/2026. Lo que no se pudo verificar lleva **[sin verificar]**: se confirma al implementar.
> AGENTS.md manda: antes de tocar caché, rutas, `sitemap`, `opengraph-image` o `proxy.ts`, leer `node_modules/next/dist/docs/` (Next 16.5, `cacheComponents: true`).

## Decisiones en una tabla

| Tema | Decisión | Por qué (una línea) |
|---|---|---|
| Hosting | **Vercel** (se queda). Hobby hoy; **Pro (USD 20/mes) al lanzamiento comercial** (D1) | Hobby es solo uso no comercial **[sin verificar el texto vigente]**: publicidad o perfiles pagos lo violan. |
| Base, auth, storage | **Supabase Free**, proyecto en `sa-east-1` (São Paulo) | Ya está diseñado el 80% (migraciones, RLS, Realtime, Storage). |
| Dominio | `.com.ar` solo apunta por DNS a Vercel; nada se mueve | Decisión del usuario. |
| Autorización | **RLS en cada tabla** + Server Actions con `crearClienteAdmin()` (clave secreta) solo donde RLS no alcanza (votar, responder reseña, retención) | Mínimo privilegio, ya es el patrón del repo. |
| Reseñas | Propias, 1 a 5 + texto 10–500 caracteres. **Texto pre-moderado; estrellas sin texto se publican solas** (configurable en `ajustes_resenas`) | Reemplazan a Google sin riesgo de difamación inmediata. |
| Anti-bots | Login solo Google + cuenta con antigüedad + rate limit en Postgres + **Turnstile** en escrituras (opcional, diferible) | Gratis y ya hay `consumir_limite()`. |
| Caché | `"use cache"` + `cacheLife` de 60 s en rankings/fichas; el voto NO invalida la caché global | Que 10.000 visitas no sean 10.000 consultas. |
| Keep-alive | **Vercel Cron diario → `/api/cron/diario`** + GitHub Actions diario de redundancia | Free se pausa a 7 días sin actividad. |
| Backup | **GitHub Actions semanal: `pg_dump` cifrado → artifact privado** (30 días) | Free no trae backups. |
| Analítica | **Vercel Web Analytics** (sin cookies) + tabla propia `clics_lugar` para contactos | Cero banner de cookies. Custom events de Vercel son de pago **[sin verificar]**. |
| Errores | Fase 1: logs de Vercel + mail de deploy fallido. **Sentry Free** (opcional, fase 11) | Evita pedirle cuentas al usuario antes de lanzar. |
| Modo simulación | **Se borra** tras el corte (`src/lib/simulacion/*`); el desarrollo usa Supabase local (CLI + Docker) | Un solo camino de código; ya existe `HABILITAR_INGRESO_DEV`. |

---

## A. Auditoría: qué hay y qué falta

Ya existe (leído en código y migraciones):

- **Esquema** (`..0100`): `perfiles` (trigger al crear usuario), `secciones`, `categorias`, `temporadas`, `lugares`, `lugar_categorias`, `fotos`, `votos`, `votos_historial`, `conteo_votos`, `alertas_votos`, `ajustes_antifraude`, `limites_tasa`, vistas `ranking` y `totales_categoria`. Triggers de moderación (`proteger_moderacion`) y tope de pendientes (`limitar_pendientes`: 10 lugares/categorías, 20 fotos).
- **Votos** (`..0200`): `emitir_voto()` (única vía, solo `service_role`), `consumir_limite()`, `detectar_anomalias()` (pico e IP repetida), `anular_votos_alerta()`, Realtime sobre `conteo_votos`. Acción `votar()` calcula `hashIpActual()` (SHA-256 de IP + sal).
- **RLS** (`..0300`) en todas las tablas; **Storage** (`..0400`): buckets `fotos` (público) y `fotos-pendientes` (privado), 2 MB, solo webp/jpeg/png. `comprimirFoto()` ya reduce a webp en el cliente.
- **Acciones**: `proponerLugar`, `prepararSubidaFoto`/`subirFotoLugar`, `retirarPropuesta`, `retirarFoto`, y todas las de admin (moderar lugar/categoría/foto, portada, categorías, temporadas, alertas, borrar datos de ejemplo). Lecturas en `src/lib/datos/*` con tags de caché. Admin por `ADMIN_EMAILS`.
- **Páginas**: inicio, categorías, ranking/[slug], lugar/[slug], mapa, mi-cuenta, proponer, admin (lugares, moderación), privacidad, sobre.

| # | Objetivo | Cobertura hoy | Brecha |
|---|---|---|---|
| 1 | Voto real + antifraude | Backend completo; **la UI vota contra `simulacion/*`** (`MODO_SIMULACION = true`) | Cortar a `datos/*` + `acciones/*`; baneo de usuarios; alerta de cuentas nuevas; hash HMAC con /64 de IPv6; captcha condicional; paginar ranking; `votos_semana`; **`seed.sql` usa slugs viejos (`milanesa`, `pizza`…) y la UI usa otros (`pizzerias`, `atardeceres`…): unificar** |
| 2 | Reseñas propias | Nada en DB. Rating de Google en `lugares-google.ts`, `EstrellasGoogle.tsx`, `lib/google.ts`, `SIN_DATOS_GOOGLE` en `mapeos.ts` | Tablas, RLS, moderación, vista pública, UI; borrar todo lo de Google |
| 3 | Legales | `/privacidad`, `/sobre` | `/terminos`, `/cookies`, `/bases`, consentimiento y edad, borrado de cuenta |
| 5 | Cobertura | Proponer + moderación de lugares | Reclamos, correcciones y bajas, reportes, panel de solicitudes |
| 6 | Fotos | Buckets, compresión en cliente, moderación | Origen (usuario/dueño), dedupe, limpieza de rechazadas, tamaño objetivo, cuota |
| 7 | Contacto | `whatsapp`, `instagram` en `lugares` | `telefono`, `web`, horarios, `rubro`, clics medidos, UI en ficha |
| 8 | SEO/perf | `lib/seo.ts`, `metadataBase`; **no hay `sitemap.ts` ni `robots.ts`** | Sitemap, robots, JSON-LD, og por categoría, paginación, estrategia de caché ante tráfico |
| 9 | Analítica/alertas | Nada | Ver G.4 |
| 10 | Monetización | Nada | Ver J |

---

## B. Arquitectura y límites

```
Navegador ──► Vercel (Next 16, RSC + "use cache", Server Actions, Route Handlers)
                 │  lecturas públicas: cliente "publico" (publishable key, sin cookies) dentro de "use cache"
                 │  escrituras: cliente del usuario (RLS) ó cliente admin (secret key) solo en servidor
                 ▼
            Supabase (sa-east-1): Postgres + RLS · Auth (Google) · Storage · Realtime
Vercel Cron ─► /api/cron/diario  (ping DB + retención + limpieza de fotos)      GitHub Actions ─► pg_dump semanal cifrado
```

### B.1 Límites del plan Free (https://supabase.com/pricing, 09/12/2026) y umbrales

| Recurso | Free | Pro (desde USD 25/mes) | Estimación Paraná | **Pasar a Pro cuando** |
|---|---|---|---|---|
| Base de datos | 500 MB | 8 GB | 80.000 votos + historial + 5.000 reseñas + 10.000 usuarios ≈ 60–120 MB | > 350 MB |
| Storage | 1 GB | 100 GB | Foto objetivo ≤ 200 KB → ~5.000 fotos | > 700 MB |
| Egress | 5 GB + 5 GB cacheado | 250 GB | Fotos pasan por `next/image` (Vercel las cachea): bajo | > 3,5 GB/mes |
| MAU | 50.000 | 100.000 | Meta año 1: < 15.000 | > 35.000 |
| Subida máx. por archivo | 50 MB (acá 2 MB por bucket) | | | |
| Pausa | A la semana sin actividad | No se pausa | Keep-alive (G) | — |
| Backups | **No incluye** | Diarios, 7 días | `pg_dump` semanal (G) | **Obligatorio pasar a Pro al primer ingreso por ventas** (guardás datos de clientes) |
| Proyectos activos | 2 | | prod + staging | — |

Otros riesgos del Free **[sin verificar los números exactos]**: Realtime limitado en conexiones concurrentes (~200): usar Realtime solo en la vista de ranking y caer a polling de 30 s si falla; instancia compartida chica (las consultas del ranking deben salir de caché); "Image Transformations" de Supabase es solo Pro: el redimensionado lo hace `next/image` en Vercel (revisar la cuota de optimización de imágenes de Hobby/Pro; si se agota, `unoptimized` + variantes 640/1280 px en el cliente).

### B.2 Caché y rendimiento (punto 8)

- Lecturas públicas con `crearClientePublico()` dentro de `"use cache"` + `cacheLife` (60 s ranking/ficha, 1 h categorías/secciones/temporada) y tags existentes (`TAG_RANKINGS`, `tagLugar`, `TAG_CATEGORIAS`).
- **`votar()` no debe llamar `revalidateTag` global**: con 50 votos/min invalidaría todo continuamente. Solo `refresh()` para quien votó + el Realtime de `conteo_votos` en la página abierta. Los admins que moderan sí invalidan (`revalidateTag` de lugar/categoría).
- Paginación del ranking: `?pagina=` con 25 por página; la vista `ranking` ya trae `posicion`; consulta con `.range()`; cada página cacheada por separado. Top 10 y total siempre en la primera.
- Escrituras en hot path: `emitir_voto` hace upsert + trigger + historial + `detectar_anomalias` (varias consultas): aceptable a esta escala; si la instancia sufre, mover `detectar_anomalias` a un job cada minuto desde el cron (mitigación, no ahora).
- Índices ya existen para ranking; los nuevos están en C.

---

## C. Migraciones nuevas

Convención del repo: español, snake_case, sin tildes en nombres; una migración por PR; todas idempotentes donde se pueda; RLS activada en toda tabla nueva. Nombres: `supabase/migrations/20261210000600_...sql`, `..0700`, `..0800`, `..0900`.

### C.0 Datos iniciales (en `supabase/seed.sql`, reemplaza categorías viejas)

Alinear el seed con la taxonomía de `simulacion/datos.ts` (secciones `comidas`, `paisajes`, `lugares`, `salidas`; categorías con los mismos slugs). **Activas al lanzamiento (`activa = true`): `pizzerias`, `hamburgueserias`, `cafeterias`, `atardeceres`**; el resto `activa = false`. Una temporada `2027` (`activa = true`, fechas decide el usuario). Se aplica en remoto con `psql "$SUPABASE_DB_URL" -f supabase/seed.sql` (el seed no corre con `db push`). `seed_demo_votos.sql` **no** se corre en producción.

### C.1 `..0600_perfiles_contacto_horarios.sql`

```sql
-- Perfiles: consentimiento, edad y baneo
alter table public.perfiles
  add column if not exists terminos_aceptados_en  timestamptz,
  add column if not exists terminos_version       text,
  add column if not exists mayor_18_confirmado_en timestamptz,
  add column if not exists baneado_en             timestamptz,
  add column if not exists baneado_motivo         text check (char_length(baneado_motivo) <= 300);

-- Nadie se auto-asciende ni se desbanea (reemplaza el cuerpo del trigger existente).
create or replace function public.proteger_rol_perfil()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.es_rol_cliente() and not public.es_admin() then
    if new.rol is distinct from old.rol then
      raise exception 'No tenés permiso para cambiar el rol.' using errcode = '42501';
    end if;
    if new.baneado_en is distinct from old.baneado_en or new.baneado_motivo is distinct from old.baneado_motivo then
      raise exception 'No tenés permiso para cambiar el estado de la cuenta.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Lugares: contacto, rubro, etiquetas, procedencia y verificación
create type public.origen_lugar as enum ('relevamiento_inicial', 'osm', 'propuesta', 'admin');

alter table public.lugares
  add column if not exists rubro        text check (char_length(rubro) <= 60),
  add column if not exists telefono     text check (telefono ~ '^\+?[0-9 ()-]{6,20}$'),
  add column if not exists web          text check (web ~ '^https?://' and char_length(web) <= 200),
  add column if not exists horario_nota text check (char_length(horario_nota) <= 200),
  add column if not exists etiquetas    text[] not null default '{}'
    check (etiquetas <@ array['Ideal en pareja','Con amigos','Con chicos','Al aire libre','Precio accesible','Abre tarde','Vista al río','Acepta mascotas']),
  add column if not exists origen       public.origen_lugar not null default 'propuesta',
  add column if not exists osm_id       text,
  add column if not exists verificado_en timestamptz;

-- Campos de sistema: solo admin/servidor.
create or replace function public.proteger_campos_sistema_lugar()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not public.es_rol_cliente() or public.es_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.origen <> 'propuesta' or new.verificado_en is not null or new.osm_id is not null then
      raise exception 'Campo reservado para admins.' using errcode = '42501';
    end if;
  elsif new.origen is distinct from old.origen or new.verificado_en is distinct from old.verificado_en
     or new.osm_id is distinct from old.osm_id then
    raise exception 'Campo reservado para admins.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger lugares_proteger_campos_sistema
  before insert or update on public.lugares
  for each row execute function public.proteger_campos_sistema_lugar();

-- Horarios (varios tramos por día; 0 = domingo; cierra < abre = pasa medianoche)
create table public.horarios_lugar (
  id        uuid primary key default gen_random_uuid(),
  lugar_id  uuid not null references public.lugares (id) on delete cascade,
  dia       smallint not null check (dia between 0 and 6),
  abre      time not null,
  cierra    time not null,
  constraint horarios_tramo_valido check (abre <> cierra)
);
create index horarios_lugar_idx on public.horarios_lugar (lugar_id, dia);
alter table public.horarios_lugar enable row level security;
create policy "horarios: lectura pública de lugares aprobados" on public.horarios_lugar for select
  using (exists (select 1 from public.lugares l where l.id = lugar_id and l.estado = 'aprobado') or (select public.es_admin()));
create policy "horarios: admin gestiona" on public.horarios_lugar for all
  using ((select public.es_admin())) with check ((select public.es_admin()));
-- Dueños y proponentes escriben horarios por Server Action (clave secreta) tras validar permiso.

-- Responsables de la ficha (dueños verificados)
create table public.lugar_responsables (
  lugar_id     uuid not null references public.lugares (id) on delete cascade,
  usuario_id   uuid not null references public.perfiles (id) on delete cascade,
  rol          text not null default 'duenio' check (rol in ('duenio', 'encargado')),
  aprobado_por uuid references public.perfiles (id) on delete set null,
  creado_en    timestamptz not null default now(),
  primary key (lugar_id, usuario_id)
);
create index lugar_responsables_usuario_idx on public.lugar_responsables (usuario_id);
alter table public.lugar_responsables enable row level security;
create policy "responsables: cada uno ve los suyos, el admin todos" on public.lugar_responsables for select
  to authenticated using (usuario_id = (select auth.uid()) or (select public.es_admin()));
create policy "responsables: admin gestiona" on public.lugar_responsables for all
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Fotos: origen y huella para detectar duplicados
alter table public.fotos
  add column if not exists origen text not null default 'usuario' check (origen in ('usuario', 'duenio', 'admin', 'licencia_libre')),
  add column if not exists sha256 text;
create unique index fotos_sin_duplicados on public.fotos (lugar_id, sha256) where sha256 is not null and estado <> 'rechazado';

-- Anti-fraude: captcha condicional y cuentas nuevas
alter table public.ajustes_antifraude
  add column if not exists exigir_captcha_voto  boolean not null default false,
  add column if not exists cuenta_nueva_horas   integer not null default 24,
  add column if not exists cuentas_nuevas_umbral integer not null default 10;
alter table public.alertas_votos drop constraint if exists alertas_votos_tipo_check;
alter table public.alertas_votos add constraint alertas_votos_tipo_check
  check (tipo in ('pico_lugar', 'ip_repetida', 'cuentas_nuevas'));
```

Tarea adicional del backend en esta migración: `create or replace function public.emitir_voto(...)` agregando (a) rechazo con `{"resultado":"baneado"}` si `perfiles.baneado_en is not null`, y (b) `perform public.detectar_cuentas_nuevas(...)` (función nueva: cuenta votos del lugar en `pico_minutos` de cuentas con `perfiles.creado_en > now() - cuenta_nueva_horas` y crea/extiende alerta `cuentas_nuevas` si supera el umbral). Reescribir leyendo primero `..0200` líneas 58–160 para no perder lógica.

### C.2 `..0700_resenas_reportes.sql`

```sql
create type public.estado_resena as enum ('pendiente', 'publicada', 'rechazada', 'oculta');

create table public.ajustes_resenas (
  id                      smallint primary key default 1 check (id = 1),
  premoderar_texto        boolean not null default true,
  premoderar_estrellas    boolean not null default false,
  reportes_para_ocultar   integer not null default 3 check (reportes_para_ocultar >= 1),
  cuenta_minima_horas     integer not null default 24,
  resenas_por_dia_usuario integer not null default 5
);
insert into public.ajustes_resenas (id) values (1);
alter table public.ajustes_resenas enable row level security;
create policy "ajustes_resenas: admin" on public.ajustes_resenas for all
  using ((select public.es_admin())) with check ((select public.es_admin()));

create table public.resenas (
  id              uuid primary key default gen_random_uuid(),
  lugar_id        uuid not null references public.lugares (id) on delete cascade,
  usuario_id      uuid not null references public.perfiles (id) on delete cascade,
  estrellas       smallint not null check (estrellas between 1 and 5),
  texto           text check (texto is null or char_length(texto) between 10 and 500),
  estado          public.estado_resena not null default 'pendiente',
  motivo_rechazo  text check (char_length(motivo_rechazo) <= 300),
  respuesta       text check (char_length(respuesta) <= 500),   -- derecho de respuesta del responsable
  respuesta_en    timestamptz,
  respuesta_por   uuid references public.perfiles (id) on delete set null,
  ip_hash         text,                                          -- se anula a los 90 días
  revisado_por    uuid references public.perfiles (id) on delete set null,
  revisado_en     timestamptz,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint resenas_una_por_persona unique (lugar_id, usuario_id)
);
create index resenas_lugar_idx     on public.resenas (lugar_id, estado, creado_en desc);
create index resenas_usuario_idx   on public.resenas (usuario_id);
create index resenas_pendientes_idx on public.resenas (creado_en) where estado = 'pendiente';
create trigger resenas_actualizado_en before update on public.resenas
  for each row execute function public.tocar_actualizado_en();

-- Reglas de negocio que RLS no expresa. Un usuario común no puede publicarse solo ni tocar la respuesta.
create or replace function public.proteger_resena()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  a        public.ajustes_resenas%rowtype;
  v_creado timestamptz;
  v_pre    boolean;
begin
  if pg_trigger_depth() > 1 then return new; end if;               -- llamada desde otro trigger (auto-ocultar)
  if not public.es_rol_cliente() or public.es_admin() then return new; end if;
  select * into a from public.ajustes_resenas where id = 1;
  v_pre := case when new.texto is null then a.premoderar_estrellas else a.premoderar_texto end;

  if tg_op = 'INSERT' then
    select creado_en into v_creado from public.perfiles where id = new.usuario_id;
    if v_creado is null or v_creado > now() - make_interval(hours => a.cuenta_minima_horas) then
      raise exception 'Tu cuenta es muy nueva para dejar reseñas. Probá de nuevo más tarde.' using errcode = 'P0001';
    end if;
    if new.respuesta is not null or new.respuesta_en is not null or new.revisado_por is not null then
      raise exception 'Campo reservado.' using errcode = '42501';
    end if;
    new.estado := case when v_pre then 'pendiente' else 'publicada' end;
  else
    if old.estado = 'oculta' then
      raise exception 'Esta reseña fue ocultada por moderación.' using errcode = '42501';
    end if;
    if new.lugar_id <> old.lugar_id or new.usuario_id <> old.usuario_id
       or new.respuesta is distinct from old.respuesta or new.respuesta_en is distinct from old.respuesta_en
       or new.respuesta_por is distinct from old.respuesta_por
       or new.revisado_por is distinct from old.revisado_por then
      raise exception 'Solo un admin o el responsable puede cambiar eso.' using errcode = '42501';
    end if;
    if new.texto is distinct from old.texto or new.estrellas is distinct from old.estrellas then
      new.estado := case when v_pre then 'pendiente' else 'publicada' end;   -- editar vuelve a moderar
      new.motivo_rechazo := null;
    else
      new.estado := old.estado;
    end if;
  end if;
  return new;
end;
$$;
create trigger resenas_proteger before insert or update on public.resenas
  for each row execute function public.proteger_resena();

-- Promedio y cantidad públicos, mantenidos por trigger (nadie los escribe a mano)
create table public.valoraciones_lugar (
  lugar_id uuid primary key references public.lugares (id) on delete cascade,
  promedio numeric(2,1) not null,
  cantidad integer not null check (cantidad > 0)
);
alter table public.valoraciones_lugar enable row level security;
create policy "valoraciones: lectura pública" on public.valoraciones_lugar for select using (true);

create or replace function public.recalcular_valoracion()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_lugar uuid := coalesce(new.lugar_id, old.lugar_id);
begin
  delete from public.valoraciones_lugar where lugar_id = v_lugar;
  insert into public.valoraciones_lugar (lugar_id, promedio, cantidad)
  select v_lugar, round(avg(estrellas)::numeric, 1), count(*)
    from public.resenas where lugar_id = v_lugar and estado = 'publicada'
  having count(*) > 0;
  return null;
end;
$$;
create trigger resenas_recalcular after insert or update of estado, estrellas or delete on public.resenas
  for each row execute function public.recalcular_valoracion();

alter table public.resenas enable row level security;
create policy "resenas: lectura de publicadas, las propias y admin" on public.resenas for select
  using (estado = 'publicada' or usuario_id = (select auth.uid()) or (select public.es_admin()));
create policy "resenas: escribe la suya" on public.resenas for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "resenas: edita la suya" on public.resenas for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "resenas: borra la suya o admin" on public.resenas for delete to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));
create policy "resenas: admin modera" on public.resenas for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Vista pública con nombre abreviado ("Pedro R."). Corre con permisos del dueño A PROPÓSITO:
-- solo expone reseñas publicadas y nunca email, avatar ni ip_hash.
create view public.resenas_publicas as
select r.id, r.lugar_id, r.estrellas, r.texto, r.respuesta, r.respuesta_en, r.creado_en,
       coalesce(nullif(split_part(trim(p.nombre), ' ', 1), ''), 'Anónimo')
       || case when position(' ' in trim(p.nombre)) > 0
               then ' ' || upper(left(regexp_replace(trim(p.nombre), '^.*\s', ''), 1)) || '.' else '' end as autor
  from public.resenas r join public.perfiles p on p.id = r.usuario_id
 where r.estado = 'publicada';
grant select on public.resenas_publicas to anon, authenticated;

-- Reportes de contenido
create table public.reportes (
  id           uuid primary key default gen_random_uuid(),
  tipo         text not null check (tipo in ('resena', 'foto', 'lugar')),
  objetivo_id  uuid not null,
  usuario_id   uuid references public.perfiles (id) on delete set null,
  motivo       text not null check (motivo in ('ofensivo', 'difamatorio', 'spam', 'falso', 'datos_personales', 'otro')),
  detalle      text check (char_length(detalle) <= 300),
  estado       text not null default 'abierto' check (estado in ('abierto', 'resuelto', 'descartado')),
  nota_admin   text,
  revisado_por uuid references public.perfiles (id) on delete set null,
  revisado_en  timestamptz,
  creado_en    timestamptz not null default now(),
  constraint reportes_uno_por_persona unique (usuario_id, tipo, objetivo_id)
);
create index reportes_abiertos_idx on public.reportes (creado_en) where estado = 'abierto';
create index reportes_objetivo_idx on public.reportes (tipo, objetivo_id);
alter table public.reportes enable row level security;
create policy "reportes: crea el suyo" on public.reportes for insert to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'abierto');
create policy "reportes: ve los suyos, admin todos" on public.reportes for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));
create policy "reportes: admin resuelve" on public.reportes for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- N personas distintas reportan una reseña => se oculta preventivamente (reversible por admin)
create or replace function public.autoocultar_por_reportes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_max integer; v_n integer;
begin
  if new.tipo = 'resena' then
    select reportes_para_ocultar into v_max from public.ajustes_resenas where id = 1;
    select count(distinct usuario_id) into v_n from public.reportes
     where tipo = 'resena' and objetivo_id = new.objetivo_id and estado = 'abierto';
    if v_n >= v_max then
      update public.resenas set estado = 'oculta' where id = new.objetivo_id and estado = 'publicada';
    end if;
  end if;
  return null;
end;
$$;
create trigger reportes_autoocultar after insert on public.reportes
  for each row execute function public.autoocultar_por_reportes();
```

> Nota para backend: `resenas.ip_hash` queda legible para quien lea su propia fila (la RLS devuelve filas completas). **Recomendado: mover `ip_hash` a `resenas_internas(resena_id uuid primary key references resenas on delete cascade, ip_hash text)` con RLS activada y sin policy de lectura**, escrita solo por la Server Action con la clave secreta; en cualquier caso la app selecciona columnas explícitas y nunca `*`.

### C.3 `..0800_solicitudes_auditoria_clics.sql`

```sql
create type public.tipo_solicitud   as enum ('reclamo', 'correccion', 'baja');
create type public.estado_solicitud as enum ('pendiente', 'aprobada', 'rechazada');

create table public.solicitudes_lugar (
  id           uuid primary key default gen_random_uuid(),
  lugar_id     uuid not null references public.lugares (id) on delete cascade,
  usuario_id   uuid not null references public.perfiles (id) on delete cascade,
  tipo         public.tipo_solicitud not null,
  relacion     text check (relacion in ('duenio', 'encargado', 'empleado', 'otro')),
  mensaje      text not null check (char_length(mensaje) between 10 and 1000),
  prueba       text check (char_length(prueba) <= 500),   -- ej: "escribo desde el DM de @localx / mail @local.com.ar"
  cambios      jsonb not null default '{}'::jsonb,        -- solo claves permitidas (ver resolver_solicitud)
  estado       public.estado_solicitud not null default 'pendiente',
  nota_admin   text,
  resuelto_por uuid references public.perfiles (id) on delete set null,
  resuelto_en  timestamptz,
  creado_en    timestamptz not null default now()
);
create unique index solicitudes_una_abierta on public.solicitudes_lugar (lugar_id, usuario_id, tipo) where estado = 'pendiente';
create index solicitudes_pendientes_idx on public.solicitudes_lugar (creado_en) where estado = 'pendiente';
alter table public.solicitudes_lugar enable row level security;
create policy "solicitudes: crea la suya" on public.solicitudes_lugar for insert to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'pendiente' and resuelto_por is null);
create policy "solicitudes: ve las suyas, admin todas" on public.solicitudes_lugar for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));
-- Sin policy de update/delete: solo resolver_solicitud() (admin) modifica.

-- Auditoría de acciones sensibles
create table public.auditoria (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  accion      text not null,
  entidad     text not null,
  entidad_id  uuid,
  detalle     jsonb not null default '{}'::jsonb,
  creado_en   timestamptz not null default now()
);
create index auditoria_entidad_idx on public.auditoria (entidad, entidad_id, creado_en desc);
create index auditoria_fecha_idx   on public.auditoria (creado_en);
alter table public.auditoria enable row level security;
create policy "auditoria: solo admin lee" on public.auditoria for select to authenticated using ((select public.es_admin()));

create or replace function public.auditar(p_accion text, p_entidad text, p_entidad_id uuid, p_detalle jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.auditoria (actor_id, accion, entidad, entidad_id, detalle)
  values (auth.uid(), p_accion, p_entidad, p_entidad_id, p_detalle);
$$;
revoke execute on function public.auditar(text, text, uuid, jsonb) from public, anon, authenticated;
grant  execute on function public.auditar(text, text, uuid, jsonb) to service_role;

-- Cada cambio de estado de reseña, foto o lugar queda registrado
create or replace function public.auditar_moderacion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.auditar(tg_table_name || '.estado', tg_table_name, new.id,
    jsonb_build_object('de', old.estado, 'a', new.estado, 'motivo', to_jsonb(new) ->> 'motivo_rechazo'));
  return null;
end;
$$;
create trigger resenas_auditar after update on public.resenas for each row
  when (old.estado is distinct from new.estado) execute function public.auditar_moderacion();
create trigger fotos_auditar after update on public.fotos for each row
  when (old.estado is distinct from new.estado) execute function public.auditar_moderacion();
create trigger lugares_auditar after update on public.lugares for each row
  when (old.estado is distinct from new.estado) execute function public.auditar_moderacion();

-- Resolver una solicitud (admin). Aplica el efecto y audita, todo en una transacción.
create or replace function public.resolver_solicitud(p_id uuid, p_decision text, p_nota text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.solicitudes_lugar%rowtype;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede resolver solicitudes.' using errcode = '42501';
  end if;
  if p_decision not in ('aprobada', 'rechazada') then
    raise exception 'Decisión inválida.' using errcode = '22023';
  end if;
  select * into s from public.solicitudes_lugar where id = p_id and estado = 'pendiente' for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'no_pendiente'); end if;

  if p_decision = 'aprobada' then
    if s.tipo = 'reclamo' then
      insert into public.lugar_responsables (lugar_id, usuario_id, rol, aprobado_por)
      values (s.lugar_id, s.usuario_id, case when s.relacion = 'duenio' then 'duenio' else 'encargado' end, auth.uid())
      on conflict do nothing;
      update public.lugares set verificado_en = now() where id = s.lugar_id;
    elsif s.tipo = 'baja' then
      update public.lugares set estado = 'rechazado', motivo_rechazo = 'Baja solicitada por el responsable',
             revisado_por = auth.uid(), revisado_en = now() where id = s.lugar_id;
    elsif s.tipo = 'correccion' then
      update public.lugares set
        direccion = coalesce(s.cambios ->> 'direccion', direccion),
        barrio    = coalesce(s.cambios ->> 'barrio', barrio),
        telefono  = coalesce(s.cambios ->> 'telefono', telefono),
        whatsapp  = coalesce(s.cambios ->> 'whatsapp', whatsapp),
        instagram = coalesce(s.cambios ->> 'instagram', instagram),
        web       = coalesce(s.cambios ->> 'web', web)
       where id = s.lugar_id;                       -- nombre, coordenadas y rubro los edita solo el admin a mano
    end if;
  end if;

  update public.solicitudes_lugar set estado = p_decision::public.estado_solicitud, nota_admin = p_nota,
         resuelto_por = auth.uid(), resuelto_en = now() where id = p_id;
  perform public.auditar('solicitud.' || p_decision, 'solicitudes_lugar', p_id,
    jsonb_build_object('tipo', s.tipo, 'lugar_id', s.lugar_id, 'usuario_id', s.usuario_id));
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.resolver_solicitud(uuid, text, text) from public, anon;
grant  execute on function public.resolver_solicitud(uuid, text, text) to authenticated, service_role;

-- Clics de contacto agregados por día (sin identificar personas) para medir valor a los locales
create table public.clics_lugar (
  lugar_id uuid not null references public.lugares (id) on delete cascade,
  dia      date not null default current_date,
  tipo     text not null check (tipo in ('whatsapp', 'telefono', 'instagram', 'web', 'como_llegar')),
  total    integer not null default 0,
  primary key (lugar_id, dia, tipo)
);
alter table public.clics_lugar enable row level security;
create policy "clics: admin y responsables" on public.clics_lugar for select to authenticated
  using ((select public.es_admin()) or exists (select 1 from public.lugar_responsables r
         where r.lugar_id = clics_lugar.lugar_id and r.usuario_id = (select auth.uid())));
create or replace function public.registrar_clic(p_lugar uuid, p_tipo text)
returns void language sql security definer set search_path = '' as $$
  insert into public.clics_lugar (lugar_id, tipo, total) values (p_lugar, p_tipo, 1)
  on conflict (lugar_id, dia, tipo) do update set total = public.clics_lugar.total + 1;
$$;
revoke execute on function public.registrar_clic(uuid, text) from public, anon, authenticated;
grant  execute on function public.registrar_clic(uuid, text) to service_role;
```

### C.4 `..0900_retencion_y_vistas.sql`

```sql
-- Actividad semanal pública (solo conteos; votos_historial sigue siendo admin-only)
create view public.votos_semana as
select categoria_id, lugar_id, count(*)::integer as votos
  from public.votos_historial where creado_en > now() - interval '7 days' group by categoria_id, lugar_id;
grant select on public.votos_semana to anon, authenticated;

-- Retención. La llama /api/cron/diario con la clave secreta (sin pg_cron: una dependencia menos).
create or replace function public.aplicar_retencion()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_votos int; v_hist int; v_res int; v_lim int; v_aud int; v_rep int;
begin
  update public.votos set ip_hash = null where ip_hash is not null and creado_en < now() - interval '90 days';
  get diagnostics v_votos = row_count;
  update public.votos_historial set ip_hash = null where ip_hash is not null and creado_en < now() - interval '90 days';
  get diagnostics v_hist = row_count;
  update public.resenas set ip_hash = null where ip_hash is not null and creado_en < now() - interval '90 days';
  get diagnostics v_res = row_count;
  delete from public.limites_tasa where ventana_inicio < now() - interval '1 day';
  get diagnostics v_lim = row_count;
  delete from public.auditoria where creado_en < now() - interval '24 months';
  get diagnostics v_aud = row_count;
  delete from public.reportes where estado <> 'abierto' and creado_en < now() - interval '12 months';
  get diagnostics v_rep = row_count;
  return jsonb_build_object('votos', v_votos, 'historial', v_hist, 'resenas', v_res, 'limites', v_lim, 'auditoria', v_aud, 'reportes', v_rep);
end;
$$;
revoke execute on function public.aplicar_retencion() from public, anon, authenticated;
grant  execute on function public.aplicar_retencion() to service_role;
```
(Si `resenas.ip_hash` se movió a `resenas_internas`, ajustar el `update`.)

### C.5 Importar los ~300 lugares (sin datos de Google)

Script `scripts/generar-seed-lugares.mjs` (se corre con `node --experimental-strip-types` o `npx tsx`; compatible con la regla de `scripts/`). Lee `LUGARES_GOOGLE` (`src/lib/simulacion/lugares-google.ts`) y los `PUBLICOS` + secciones de `datos.ts`, y escribe `supabase/seed_lugares.sql` (upsert por `slug`, idempotente, `estado = 'aprobado'`, `es_ejemplo = false`).

| Campo de origen | Destino | Nota |
|---|---|---|
| `nombre`, `direccion`, `barrio`, `lat`, `lng` | `lugares` | Datos factuales. `verificado_en = null`. |
| `rubro` | `lugares.rubro` | Clasificación propia traducida a mano. |
| `categoria` | `lugar_categorias` (`estado='aprobado'`) | Decisión editorial; solo las 4 categorías de lanzamiento + resto inactivas. |
| `etiquetas` (PUBLICOS) | `lugares.etiquetas` | |
| `descripcion` (PUBLICOS) | `lugares.descripcion` | Textos propios. |
| `origen` | `relevamiento_inicial` o `osm` (PUBLICOS) | Atribución "© colaboradores de OpenStreetMap (ODbL)" solo en los `osm`. |
| **`rating`, `resenas`, `maps` (URL con place_id)** | **NO se importan** | Contenido de Google. |
| Fotos de Wikimedia (`public/`) | `fotos` con `origen='licencia_libre'`, `autor`, `licencia`, `fuente_url` | Los `.webp` se suben al bucket `fotos` con el script; credenciales con la clave secreta local. |
| `votos`, `votosSemana` simulados | **NO se importan** | El ranking arranca en 0 votos reales. Cero datos inventados. |

"Cómo llegar" = `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}` (URL pública sin API ni contenido de Google).
Al terminar el corte: borrar `lugares-google.ts`, `scripts/importar-google.mjs`, `EstrellasGoogle.tsx`, `lib/google.ts`, `SIN_DATOS_GOOGLE`, y `rg -i "ratingGoogle|resenasGoogle|mapsUrl|EstrellasGoogle|FECHA_CONSULTA_GOOGLE|según Google"` no debe devolver nada.
Riesgo residual: la lista salió de mirar Google Maps sin API. Mitigación: verificación cruzada con OSM/Instagram al activar cada categoría (`verificado_en`), priorizar reclamos de dueños, no relevar más por ese medio (decisión K-2).

---

## D. Auth y anti-fraude

1. **Login**: Google OAuth por Supabase (`/auth/callback` ya existe). Primer ingreso exige aceptar Términos y confirmar mayoría de 18 (pantalla intermedia; guarda `terminos_aceptados_en`, `terminos_version`, `mayor_18_confirmado_en`). Sin eso `usuarioParaAccion()` devuelve `sin_consentimiento`.
2. **Admin**: `ADMIN_EMAILS` con email confirmado (ya implementado). No hay UI para dar admin.
3. **Votar** (`emitir_voto`): 1 voto por persona/categoría/temporada (UNIQUE), cambiable; `consumir_limite` 20/min por usuario y 120/10 min por IP (valores en `ajustes_antifraude`, ajustables sin deploy); alertas de pico, IP repetida y **cuentas nuevas**; anulación auditable; baneo.
4. **Hash de IP**: cambiar a `HMAC-SHA256(IP_HASH_SALT, ip)` y, para IPv6, truncar a /64 antes de hashear (un usuario IPv6 rota los bits de host). Se hace **antes del lanzamiento** (no hay hashes productivos que romper). En Vercel el `x-forwarded-for` lo fija la plataforma; si se pone otro proxy (Cloudflare naranja) delante del dominio hay que revisarlo: el DNS de Hostinger queda **solo DNS, sin proxy**. Retención del hash: 90 días.
5. **Rate limiting de escrituras**: helper `limitar(accion, clave, max, ventana)` sobre `consumir_limite()`: reseñas 5/día/usuario, reportes 20/día, propuestas 5/día, solicitudes 3/día, fotos 10/día, clic 60/min/IP-hash.
6. **Captcha**: el captcha de Supabase Auth protege logins por email/anónimos, **no el redirect OAuth de Google**: no aporta acá. Se usa **Cloudflare Turnstile** (widget gratuito, no implica usar Cloudflare como hosting) verificado en el servidor en: reseñas, propuestas, reclamos, reportes y fotos; en votos solo si `ajustes_antifraude.exigir_captcha_voto = true` (el admin lo enciende ante un ataque). Sin claves de Turnstile el servidor aplica límites más estrictos en lugar de bloquear (degradación definida, no silenciosa).
7. **Cuenta nueva**: puede votar; para reseñar necesita ≥ 24 h (`cuenta_minima_horas`).
8. **Honestidad**: no existe anti-fraude perfecto; `/bases` lo dice y define la anulación de votos.

---

## E. Contratos de la capa de datos

### E.1 Sustitución de `simulacion/*` por `datos/*` conservando firmas

`simulacion/consultas.ts` es síncrono; `datos/*` es `async`. Las páginas ya son Server Components: el cambio es de import + `await`. Mapeo:

| Simulación | Real | Cambios |
|---|---|---|
| `obtenerSecciones`, `obtenerCategorias`, `obtenerCategoria`, `categoriaPortada` | `datos/categorias.ts` (`obtenerSeccionesConCategorias`, `obtenerCategorias`, `obtenerCategoria`, `obtenerCategoriaPortada`) | Ya existen |
| `obtenerRanking(slug)` → `RankingSim` (con `etiquetas`, `votosSemana`) | `datos/ranking.ts#obtenerRanking(slug, opciones?)` | **Agregar** `{ pagina?: number; porPagina?: number }`; `PuestoRanking` suma `etiquetas: Etiqueta[]` (de `lugares.etiquetas`) y `votosSemana: number` (de `votos_semana`) |
| `obtenerLugar(slug)` | `datos/lugares.ts#obtenerLugar` | `LugarDetalle` suma `contacto`, `horarios`, `valoracion`, `rubro`, `origen`, `verificado`; **se quitan** `ratingGoogle`, `resenasGoogle`, `mapsUrl`, `rubroGoogle` |
| `obtenerSlugsLugares`, `obtenerLugaresMapa` | `datos/lugares.ts` | Ya existen |
| `obtenerIndiceBusqueda` | **nuevo** `datos/lugares.ts#obtenerIndiceBusqueda` | Cacheado 1 h; mismo `EntradaIndice` |
| `store.votar`, `proponerLugar`, `useSimulacion`, `iniciarSesion` | `acciones/votar.ts#votar`, `acciones/participacion.ts#proponerLugar`, `BotonGoogle`, `obtenerUsuarioActual()` | `Resultado<…>` idéntico; el `"quitado"` de la sim no existe en lo real |

Plan de corte: PR en el que `simulacion/index.ts` pasa a `MODO_SIMULACION = false` solo en producción no sirve (dos caminos). Se hace **un solo PR de corte** que cambia imports, borra `store.ts`, `consultas.ts`, `useSimulacion`, `PanelIngresoSim`, `BotonGoogleSim` y deja `datos/*`. Desarrollo: `supabase start` + `seed.sql` + `seed_lugares.sql` + `HABILITAR_INGRESO_DEV=true`. (Costo de mantener la simulación viva > beneficio.)

### E.2 Tipos y Server Actions nuevas (`src/lib/acciones/*`, todas `Resultado<T, Codigo>`)

```ts
// tipos compartidos (src/lib/tipos.ts)
export type Contacto = { telefono: string|null; whatsapp: string|null; instagram: string|null; web: string|null };
export type TramoHorario = { dia: 0|1|2|3|4|5|6; abre: string; cierra: string }; // "HH:MM"
export type Horarios = { tramos: TramoHorario[]; nota: string|null };
export type Valoracion = { promedio: number; cantidad: number } | null;         // null si cantidad < 3 en la UI
export type ResenaPublica = { id: string; estrellas: 1|2|3|4|5; texto: string|null; autor: string; creadaEn: string; respuesta: string|null };
export type MiResena = ResenaPublica & { estado: "pendiente"|"publicada"|"rechazada"|"oculta"; motivoRechazo: string|null };

// lecturas (datos/resenas.ts): "use cache", 60 s, tag `resenas:{lugarId}`
obtenerResenas(lugarId: string, o?: { pagina?: number; porPagina?: number }): Promise<{ items: ResenaPublica[]; total: number; valoracion: Valoracion }>;
obtenerMiResena(lugarId: string): Promise<MiResena | null>;                       // sin caché, cookies

// acciones (acciones/resenas.ts)
publicarResena(d: { lugarId: string; estrellas: number; texto?: string; captcha?: string }): Promise<Resultado<{ estado: MiResena["estado"] }, "sin_sesion"|"sin_consentimiento"|"cuenta_nueva"|"ya_existe"|"limite"|"captcha"|"datos_invalidos"|"baneado"|"error">>;
editarResena(d: { id: string; estrellas: number; texto?: string; captcha?: string }): Promise<Resultado<{ estado: MiResena["estado"] }>>;
borrarResena(id: string): Promise<Resultado<null>>;
responderResena(d: { id: string; texto: string }): Promise<Resultado<null, "no_autorizado"|"datos_invalidos"|"error">>; // responsable verificado; clave secreta; audita
reportar(d: { tipo: "resena"|"foto"|"lugar"; objetivoId: string; motivo: "ofensivo"|"difamatorio"|"spam"|"falso"|"datos_personales"|"otro"; detalle?: string; captcha?: string }): Promise<Resultado<null, "sin_sesion"|"ya_reportado"|"limite"|"captcha"|"error">>;

// solicitudes (acciones/solicitudes.ts)
crearSolicitud(d: { lugarId: string; tipo: "reclamo"|"correccion"|"baja"; mensaje: string; relacion?: "duenio"|"encargado"|"empleado"|"otro"; prueba?: string; cambios?: Partial<{ direccion: string; barrio: string; telefono: string; whatsapp: string; instagram: string; web: string }>; captcha?: string }): Promise<Resultado<{ id: string }, "sin_sesion"|"ya_pendiente"|"limite"|"captcha"|"datos_invalidos"|"error">>;
actualizarContacto(d: { lugarId: string } & Partial<Contacto> & { horarios?: Horarios }): Promise<Resultado<null, "no_autorizado"|"datos_invalidos"|"error">>; // solo lugar_responsables; audita

// proponerLugar existente: PropuestaLugar suma contacto?: Partial<Contacto>, horarios?: Horarios, rubro?: string, captcha?: string

// cuenta (acciones/cuenta.ts)
aceptarTerminos(d: { version: string; mayorDe18: true }): Promise<Resultado<null>>;
exportarMisDatos(): Promise<Resultado<{ json: string }>>;                          // perfil, votos, reseñas, fotos, propuestas, solicitudes
eliminarMiCuenta(d: { confirmacion: "ELIMINAR" }): Promise<Resultado<null>>;     // borra fotos de Storage, luego auth.users (cascada)

// admin (acciones/admin.ts)
moderarResena(id: string, decision: "publicar"|"rechazar"|"ocultar", motivo?: string): Promise<Resultado<null>>;
resolverSolicitud(id: string, decision: "aprobada"|"rechazada", nota?: string): Promise<Resultado<null>>;   // RPC resolver_solicitud
resolverReporte(id: string, decision: "resuelto"|"descartado", nota?: string): Promise<Resultado<null>>;
bloquearUsuario(usuarioId: string, motivo: string): Promise<Resultado<null>>;     // perfiles.baneado_en + anula votos + oculta reseñas
desbloquearUsuario(usuarioId: string): Promise<Resultado<null>>;
```
Lecturas admin nuevas (`datos/admin.ts`): `obtenerResenasPendientes()`, `obtenerReportesAbiertos()`, `obtenerSolicitudesPendientes()`, y `ResumenAdmin` suma `resenas_pendientes`, `reportes_abiertos`, `solicitudes_pendientes` (extender `resumen_admin()` con `create or replace` en la migración 0800).

### E.3 Route Handlers

```ts
GET  /api/salud            -> 200 { ok: true, ts: string }     // sin DB, sin auth; lo usan monitores. Cache-Control: no-store
GET  /api/cron/diario      -> 200 { ok: true, db: "up", retencion: {...}, fotosBorradas: number } | 401
     // Authorization: Bearer ${CRON_SECRET} (Vercel Cron lo envía solo). 1) select liviano con la clave secreta
     // (`from("temporadas").select("id").limit(1)`), 2) rpc aplicar_retencion, 3) borrar de `fotos-pendientes` los archivos
     // de fotos rechazadas hace > 30 días y sus filas. Idempotente; responde 500 si falla la DB (así el cron lo muestra rojo).
POST /api/clic             -> 204 | 429   // body { lugarId: uuid; tipo: "whatsapp"|"telefono"|"instagram"|"web"|"como_llegar" }; sendBeacon; límite por hash de IP; rpc registrar_clic
```
Páginas/archivos de metadata: `app/sitemap.ts`, `app/robots.ts` (bloquea `/admin`, `/mi-cuenta`, `/api`, `/auth`, `/ingresar`), `app/ranking/[slug]/opengraph-image.tsx`, `app/lugar/[slug]/opengraph-image.tsx`, `/terminos`, `/cookies`, `/bases`, `/mi-cuenta/datos` (exportar/eliminar).

---

## F. Seguridad y privacidad

**RLS por tabla (resumen; todas con RLS activada):**

| Tabla | Lee | Escribe |
|---|---|---|
| `perfiles` | cada uno el suyo / admin | cada uno el suyo (trigger bloquea `rol`, `baneado_*`) |
| `secciones`, `categorias` (activas), `temporadas` | público | admin |
| `lugares`, `lugar_categorias`, `fotos` | público lo aprobado; el proponente lo suyo; admin todo | proponente (queda `pendiente`, triggers), admin |
| `horarios_lugar` | público si el lugar está aprobado | admin / Server Action de responsable |
| `lugar_responsables` | cada uno el suyo / admin | admin (vía `resolver_solicitud`) |
| `resenas` | publicadas; la propia; admin | la propia (trigger fija estado), admin modera; respuesta solo servidor |
| `resenas_publicas` (vista) | público (solo publicadas, autor abreviado) | — |
| `valoraciones_lugar` | público | solo trigger |
| `reportes` | los propios / admin | alta propia; admin resuelve |
| `solicitudes_lugar` | las propias / admin | alta propia; `resolver_solicitud` |
| `votos`, `votos_historial` | los propios / admin | solo `emitir_voto` (service_role) |
| `conteo_votos` | público | solo trigger |
| `auditoria`, `alertas_votos`, `ajustes_*` | solo admin | solo admin / servidor |
| `clics_lugar` | admin y responsables | solo `registrar_clic` |
| Storage `fotos-pendientes` / `fotos` | dueño de carpeta+admin / público | dueño de carpeta / admin |

**Reglas y controles**
- Toda función `security definer` fija `search_path = ''`, con `revoke ... from public, anon` explícito (patrón ya usado).
- Vistas que corren con permisos del dueño (`resenas_publicas`, `votos_semana`) están documentadas y exponen solo agregados o campos seguros; el linter de Supabase las marcará: es esperado.
- Las acciones validan con tipo + largo + lista cerrada, `limpiarTexto()` (ya existe) y nunca interpolan SQL. React escapa el HTML; **prohibido `dangerouslySetInnerHTML` con texto de usuarios**; JSON-LD se serializa con `JSON.stringify` escapando `<`.
- Cabeceras (en `next.config.ts` `headers()`): `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'` y CSP (permitir `*.supabase.co`, Turnstile, Vercel Analytics, `lh3.googleusercontent.com`, tiles del mapa). Cuidado con Leaflet y estilos inline; probar en QA.
- Moderación: texto pre-moderado, 3 reportes de personas distintas ocultan solas (reversible), revisión ≤ 72 h, motivo visible al autor, derecho de respuesta del responsable verificado. Normas de reseña publicadas en `/terminos`. Notice-and-takedown: botón "Reportar" + mail de contacto.
- Fotos: solo del usuario o con licencia; rechazar rostros identificables de terceros, menores y datos personales; se sirven recodificadas a `.webp` (la recompresión descarta EXIF/GPS: el cliente ya lo hace con canvas: verificar en QA que no quede metadata).
- **Retención**: `ip_hash` 90 días; auditoría 24 meses; reportes resueltos 12 meses; fotos rechazadas 30 días; reseñas rechazadas se conservan 12 meses para evitar reincidencia (decisión K-4).
- **Borrado de cuenta** (`eliminarMiCuenta`): borra sus archivos en `fotos-pendientes` y `fotos`, luego `auth.admin.deleteUser` → cascada a `perfiles`, `votos` (el trigger resta el conteo), `reseñas`, solicitudes y reportes pasan a `null`/se borran; `fotos.subida_por` queda `null` (las fotos aprobadas ya se borraron). Un `votos_historial.usuario_id` ya es columna sin FK: se anula en la misma acción.
- **Consentimiento**: aceptación versionada de Términos y edad (D.1). Cookies: solo las técnicas de sesión de Supabase/Google; Vercel Analytics y Speed Insights no usan cookies; **no hay banner de consentimiento**, hay página `/cookies` informativa. Si algún día se agrega algo que sí usa cookies (Meta Pixel, Google Analytics) hay que agregar banner antes.
- **Textos legales (punto 3)**, borrador que redacta `frontend-specialist` con la skill `legal:compliance-check` / `web-legal-compliance` y **revisa un abogado antes de lanzar**: *Términos* (uso, cuentas, 18+, reglas de reseñas y fotos, licencia de uso de lo que suben, moderación, baja, ley aplicable argentina, jurisdicción de Paraná), *Privacidad* (Ley 25.326 y Decreto 1558/2001: responsable, finalidad, datos que se recogen —nombre, email, avatar de Google, votos, reseñas, fotos, hash de IP—, encargados de tratamiento (Supabase, Vercel, Google, Cloudflare Turnstile, Sentry si se activa) con transferencia internacional, derechos de acceso/rectificación/supresión con la leyenda obligatoria de la AAIP (órgano de control) y plazo de respuesta, canal de contacto, retención), *Cookies*, *Bases del ranking* (cómo se vota, un voto por categoría, anti-fraude y anulaciones, que no es un concurso ni hay premios —si los hubiera, aplica la normativa de promociones—, ranking no es auditoría ni consejo, ni vincula a los comercios, publicidad rotulada, Ley 24.240 / Ley 22.802). Registro de la base en el Registro Nacional de Bases de Datos de la AAIP: consultar (K).

---

## G. Keep-alive y respaldo

### G.1 Keep-alive (el proyecto Free se pausa tras 1 semana sin actividad)

**Recomendado: Vercel Cron como primario + GitHub Actions como redundancia.**

- `vercel.json` (raíz, es un config exigido por el stack): `{ "crons": [{ "path": "/api/cron/diario", "schedule": "17 9 * * *" }] }`. Hobby admite cron diario y pocas tareas **[sin verificar los límites vigentes]**; Vercel envía `Authorization: Bearer $CRON_SECRET` si existe la variable `CRON_SECRET`.
- `/api/cron/diario` hace una consulta real a Postgres (cuenta como actividad), aplica retención y limpia fotos (E.3). **No hay secretos expuestos**: el endpoint exige `CRON_SECRET`; la clave secreta de Supabase vive solo en Vercel.
- Redundancia `.github/workflows/keepalive.yml`: cron `23 11 * * *` + `workflow_dispatch`, `curl -fsS -H "Authorization: Bearer $CRON_SECRET" "$SITE_URL/api/cron/diario"`; si falla el job se ve rojo y GitHub avisa por mail. Secretos del repo: `CRON_SECRET`, `SITE_URL` (variable, no secreto).
- Por qué no solo Actions: en repos con poca actividad GitHub desactiva los workflows programados tras 60 días sin commits (repos públicos) **[sin verificar para privados]** y el cron puede demorar; por qué no solo Vercel: depende de que el deploy esté sano. Ambos juntos = bajo costo, sin servidor propio.
- Monitoreo opcional (K): UptimeRobot/Better Stack gratis sobre `/api/salud`.

### G.2 Respaldo semanal (Free no trae backups)

`.github/workflows/backup.yml`, cron `0 6 * * 0` + `workflow_dispatch`:
1. `pg_dump` (cliente 17 o el de la versión del proyecto) con `--no-owner --no-privileges --schema=public --schema=auth --exclude-table-data='auth.sessions' --exclude-table-data='auth.refresh_tokens'` a `parana-AAAA-MM-DD.sql`.
2. `gzip` y **cifrado** con `gpg --symmetric --cipher-algo AES256 --batch --passphrase "$BACKUP_PASSPHRASE"` (el dump contiene emails: nunca queda en claro; si el repo es público o un artifact se filtra, no sirve).
3. `actions/upload-artifact` con `retention-days: 30` (4–5 copias rodantes).
4. Falla visible si el dump pesa 0 bytes.
- **Conexión: usar el Session pooler (IPv4) de Supabase** (`Project Settings → Database → Connection string → Session pooler`), no la directa: la directa es IPv6 en Free y los runners de GitHub son IPv4.
- Secretos del repo: `SUPABASE_DB_URL` (URI del pooler con la contraseña de la DB), `BACKUP_PASSPHRASE` (la genera devops con `openssl rand -base64 32`).
- **Restauración**: documentada en `docs/RESTAURAR.md` (devops): `gpg -d | gunzip | psql` sobre un proyecto nuevo + re-subir fotos. Se prueba **una vez** en un proyecto Supabase local antes de lanzar.
- Storage (fotos): no entra en el dump. Mientras sean < 200 MB y las fotos de licencia libre estén en el repo/`public/`, se acepta el riesgo; al pasar ese umbral o al pasar a Pro, agregar espejo semanal con `rclone` por el endpoint S3 de Supabase Storage. Pro incluye backups diarios de DB (no de Storage).
- Pausa: si igual se pausara, el proyecto se restaura desde el dashboard dentro de un plazo limitado **[sin verificar]**; el backup es el plan B.

---

## H. Pasos de consola: qué automatiza el agente y qué necesita al usuario

Principio: el usuario hace **solo** lo que implica su login, su contraseña, su cuenta de Google/Hostinger o un secreto que él debe custodiar. Todo lo demás lo hace `devops-deployer` con CLI. Los secretos que **se generan** (DB password, `CRON_SECRET`, `IP_HASH_SALT`, `BACKUP_PASSPHRASE`) los crea el agente con `openssl rand` y los guarda en `.env.local` (no versionado) y en Vercel/GitHub; **no se los muestra al usuario salvo la passphrase del backup, que se le pide guardar una vez en su gestor de contraseñas**.

| # | Paso | ¿Automatizable? | Cómo | Quién |
|---|---|---|---|---|
| H1 | Autenticar CLI de Supabase | **Usuario (1 vez, 1 clic)** | `npx supabase login` abre el navegador; alternativa: pegar un Access Token (`supabase.com/dashboard/account/tokens`) en `.env.local` como `SUPABASE_ACCESS_TOKEN` | Usuario |
| H2 | Crear proyecto Supabase Free `parana-elige` en `sa-east-1` | Sí | `supabase orgs list` → `supabase projects create parana-elige --org-id <id> --region sa-east-1 --db-password <generada>`; el plan Free es el de la org por defecto. Si la org ya tiene 2 proyectos activos, avisar (límite del Free) | Agente |
| H3 | Obtener URL y claves | Sí | `supabase projects api-keys --project-ref <ref>` → `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` a `.env.local` y a Vercel | Agente |
| H4 | Correr migraciones y seed | Sí | `supabase link --project-ref <ref>` → `supabase db push` → `psql "$SUPABASE_DB_URL" -f supabase/seed.sql -f supabase/seed_lugares.sql` (buckets ya están en la migración `..0400`) | Agente |
| H5 | Crear cliente OAuth de Google | **Usuario (~10 min, login de Google)** | Ver H5 abajo. Google no ofrece API para crear clientes OAuth web | Usuario |
| H6 | Habilitar proveedor Google en Supabase + URLs de redirect | Sí (tras H5) | Con `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` en `.env.local`: `supabase/config.toml` (`[auth.external.google]` con `env(...)`, `site_url`, `additional_redirect_urls`) y `supabase config push`; o `PATCH https://api.supabase.com/v1/projects/<ref>/config/auth` | Agente |
| H7 | Variables en Vercel | Sí | `vercel env add NOMBRE production` (y `preview` apuntando a staging, ver abajo). Requiere `vercel whoami` válido: si el CLI ya está logueado, no se pide nada; si no, 1 login | Agente (usuario solo si el CLI no está logueado) |
| H8 | Secretos de GitHub y workflows | Sí | `gh secret set CRON_SECRET`, `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`; `gh variable set SITE_URL` (usa la sesión de `gh` ya existente) | Agente |
| H9 | Emails admin | **Usuario (1 dato)** | Valor de `ADMIN_EMAILS`: ¿qué cuentas de Google administran? | Usuario |
| H10 | Staging (opcional, recomendado) | Sí | Segundo proyecto Free `parana-elige-staging` para los Preview de Vercel; se acepta que se pause. Agregar su callback al mismo cliente de Google | Agente (+ 1 línea del usuario en la consola de Google) |
| H11 | Turnstile (opcional, diferible) | **Usuario (cuenta Cloudflare gratis)** | Crear widget "Managed" para el/los dominios y dar `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`. Sin esto, funciona con límites más estrictos | Usuario |
| H12 | Sentry (opcional, fase 11) | **Usuario** (cuenta, "entrar con GitHub") | Pegar `SENTRY_DSN`; el resto lo hace el agente | Usuario |
| H13 | Datos del titular legal | **Usuario (1 dato, solo en la fase 5)** | Nombre/razón social, CUIT, domicilio, email de contacto | Usuario |
| H14 | Dominio | **Usuario (Hostinger/NIC.ar)** | Ver H14 abajo | Usuario (agente prepara Vercel y Supabase) |
| H15 | Dashboard de Vercel Analytics | Sí | `npm i @vercel/analytics @vercel/speed-insights` + habilitar con `vercel` CLI/API del proyecto; si exige el dashboard, 1 clic | Agente / usuario si hace falta |

**H5 detalle (Google Cloud Console, una vez):**
1. `console.cloud.google.com` → crear proyecto "Paraná Elige".
2. *Google Auth Platform* (o *APIs y servicios → Pantalla de consentimiento*): Tipo **Externo**; nombre de la app "Paraná Elige"; mail de soporte; mail de contacto del desarrollador; enlace a la política de privacidad `https://parana-elige.vercel.app/privacidad` (debe estar publicada antes: **depende de la fase 5**) y a los términos.
3. *Acceso a los datos (scopes)*: solo `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` (no sensibles: no exigen verificación de Google).
4. *Público*: **Publicar la app** (estado "En producción"; si queda en "Pruebas" solo entran 100 usuarios de prueba y los tokens vencen a los 7 días).
5. *Clientes → Crear cliente → Aplicación web*. **URI de redirección autorizada**: `https://<ref>.supabase.co/auth/v1/callback` (y `http://127.0.0.1:54321/auth/v1/callback` para desarrollo local; y el del staging si existe). Orígenes JS autorizados: `https://parana-elige.vercel.app`, `http://localhost:3000`, y luego el dominio.
6. Copiar **ID de cliente** y **Secreto** a `.env.local` como `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (el agente los lee de ahí; no los pega en chat ni en commits).
7. Posible advertencia "app sin verificar" mientras la URL sea `vercel.app` (no se puede verificar un dominio compartido) **[sin verificar]**: se resuelve al tener dominio propio (verificarlo en Search Console y completar la verificación de marca).

**H14 detalle (dominio):** `.com.ar` lo delega NIC Argentina; si está "comprado en Hostinger" hay que confirmar dónde están las nameservers (K-6). Pasos: (a) el agente ejecuta `vercel domains add <dominio>` y `vercel domains inspect` para obtener los registros exactos; (b) el usuario carga en Hostinger (o NIC.ar si el DNS vive ahí): registro **A** de `@` → la IP que indique Vercel (hoy `76.76.21.21`) y **CNAME** de `www` → `cname.vercel-dns.com` (usar los valores que muestre Vercel **[sin verificar]**), sin proxy; (c) el agente espera el certificado y, **antes** del corte, agrega el dominio a `additional_redirect_urls` de Supabase, a los orígenes de Google, a `NEXT_PUBLIC_SITE_URL` y configura el redirect 301 `parana-elige.vercel.app` → dominio.

**Lista mínima de lo que se le pide al usuario:** H1 (un login), H5 (crear cliente de Google), H9 (emails admin), H13 (datos legales, en fase 5), H14 (DNS al lanzar) y las decisiones de la sección K. Opcionales: H11, H12, monitor de uptime.

**Variables de entorno finales** (en `.env.example`, sin valores): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `IP_HASH_SALT`, `ADMIN_EMAILS`, `CRON_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `SENTRY_DSN`, `NEXT_PUBLIC_MAPA_TILES_URL`, `NEXT_PUBLIC_MAPA_TILES_ATRIBUCION`, `HABILITAR_INGRESO_DEV` (solo local). Solo CI/local, no en Vercel: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BACKUP_PASSPHRASE`. Mapa: los tiles estándar de OSM no admiten tráfico alto ni uso comercial: elegir proveedor antes del lanzamiento (K-7).

---

## I. Fases de ejecución (PRs chicos)

Convención: cada PR pasa `npm run build`, `npm run lint`, `tsc --noEmit`; los visibles pasan por `demanding-client-qa` (360/390, 768, 1280/1440); `devops-deployer` abre el PR (GitHub Flow) y el deploy es tras el merge humano. Modelos: **haiku** = mecánico/verificaciones; **sonnet** = código estándar; opus no hace falta.

| PR | Contenido | Dueño (modelo) | Depende de | Criterio de aceptación |
|---|---|---|---|---|
| **0.1** | **Sacar Google de la demo actual** (`EstrellasGoogle`, `lib/google.ts`, `rating/resenas/maps/rubroGoogle` de tipos y datos; "Cómo llegar" por coordenadas; atribución OSM) | developer (sonnet) + frontend (sonnet) | — | `rg` de C.5 vacío; build ok; ficha y rankings se ven bien en 390 px; QA aprobado. Sale a producción ya. |
| 1.1 | Crear proyecto, link, claves, `db push`, seed de categorías/temporada (C.0), Auth Google (H1–H6), env en Vercel (H7), preview/staging | devops (sonnet) + usuario H1/H5/H9 | 0.1 | Login real con Google en producción devuelve a `/mi-cuenta`; admin entra a `/admin`; RLS: un usuario anónimo no lee `votos` |
| 1.2 | `vercel.json` + `/api/salud` + `/api/cron/diario` + workflows `keepalive` y `backup`; `docs/RESTAURAR.md` | backend (sonnet) + devops (sonnet) | 1.1 | Cron responde 200 y 401 sin token; el job de backup genera artifact cifrado y se restaura en local; `.env.example` actualizado |
| 2.1 | Migraciones `..0600` y `..0900` + `emitir_voto` con baneo y cuentas nuevas + HMAC/IPv6 en `hashIpActual` | backend (sonnet) | 1.1 | `supabase db reset` local limpio; pruebas SQL de RLS (anon, user, admin) en `supabase/tests/` o script; no se puede auto-desbanear ni cambiar `origen` |
| 2.2 | `scripts/generar-seed-lugares.mjs` + `seed_lugares.sql` + fotos libres al bucket | backend (sonnet) | 2.1 | ~300 lugares aprobados, 0 campos de Google, idempotente (correrlo 2 veces no duplica) |
| 2.3 | **Corte de lecturas**: páginas pasan de `simulacion/*` a `datos/*` con `await`; ranking paginado; `etiquetas` y `votosSemana`; borrar `consultas.ts`/`datos.ts` de simulación | developer (sonnet) | 2.2 | Home, categorías, ranking, ficha, mapa y búsqueda muestran datos reales; Lighthouse performance ≥ 90 mobile en ranking; sin errores de consola |
| 2.4 | **Votar real**: `Voto.tsx` → `acciones/votar`, ingreso real, consentimiento (`aceptarTerminos`), `useRankingVivo` con fallback a polling; quitar `revalidateTag` del hot path | developer (sonnet) + frontend (sonnet) | 2.3, 3.1 (consentimiento) | Un usuario real vota y cambia el voto; segundo voto en otra categoría ok; 21º voto/min bloqueado con mensaje; ranking se actualiza en otra pestaña; QA aprobado |
| 3.1 | `/terminos`, `/privacidad` (reescrita), `/cookies`, `/bases`, pantalla de aceptación y edad, enlaces en pie y login | frontend (sonnet) + usuario H13 | 1.1 | Textos con `[[COMPLETAR]]` bloquean el deploy a producción (check en CI); revisión de abogado marcada; Google consent screen apunta a estas URL |
| 4.1 | Migración `..0700` + `datos/resenas.ts` + acciones de reseñas/reportes | backend (sonnet) | 2.1 | Tests SQL: no se publica solo con texto, 1 por lugar, cuenta < 24 h rechazada, 3 reportes ocultan, editar vuelve a moderar |
| 4.2 | UI de reseñas en la ficha (lista paginada, formulario, estrellas, estados vacío/carga/error, reportar, "mi reseña") y en `mi-cuenta` | frontend (sonnet) | 4.1, 2.4 | Funciona a 360/390; teclado y lectores; sin estrellas de Google en ningún lugar |
| 4.3 | Moderación de reseñas y reportes en `/admin` | frontend (sonnet) + developer | 4.1 | Admin publica/rechaza/oculta con motivo; queda en `auditoria` |
| 5.1 | Migración `..0800` + acciones `crearSolicitud`, `actualizarContacto`, `responderResena`, admin de solicitudes | backend (sonnet) | 2.1, 4.1 | Aprobar un reclamo crea el responsable; la baja oculta el lugar; las correcciones solo aplican claves permitidas |
| 5.2 | UI: "¿Es tu local? Reclamá", "Sugerir corrección", "Dar de baja", panel de solicitudes, `proponer` ampliado con contacto y horarios | frontend (sonnet) | 5.1 | Flujo completo reclamar → aprobar → editar contacto → se ve en la ficha |
| 6.1 | Fotos: `origen`, `sha256`, subida de dueños, límite 10/día, objetivo 1280 px / calidad 0,8 / ≤ 200 KB, limpieza de rechazadas en el cron, panel de cuota de Storage en admin | developer (sonnet) | 5.1 | Foto de 6 MB del celular sale ≤ 250 KB webp; duplicado rechazado; EXIF eliminado; aprobar mueve de bucket |
| 7.1 | Contacto en ficha (WhatsApp con mensaje prellenado, teléfono, Instagram, web, "Abierto ahora" desde horarios con zona `America/Argentina/Buenos_Aires`) + `/api/clic` | frontend (sonnet) + backend | 5.1 | Botones funcionan en móvil; clic suma en `clics_lugar`; "abierto ahora" correcto en cruce de medianoche |
| 8.1 | `sitemap.ts`, `robots.ts` | developer (haiku) | 2.3 | `/sitemap.xml` lista fichas y categorías aprobadas; `/admin` fuera |
| 8.2 | JSON-LD (`Restaurant`/`CafeOrCoffeeShop`/`BarOrPub`/`TouristAttraction` según rubro, `ItemList` en ranking, `BreadcrumbList`), og por categoría y ficha | developer (sonnet) | 4.2, 7.1 | Rich Results Test sin errores; `aggregateRating` **solo** con ≥ 3 reseñas propias publicadas y visibles en la página; og 1200x630 |
| 9.1 | `@vercel/analytics`, `@vercel/speed-insights` (sin cookies), alertas de deploy | developer (haiku) | 1.1 | Eventos visibles; sin cookies de terceros en DevTools |
| 9.2 | Sentry Free (opcional) con `sendDefaultPii: false`, mail por issue nuevo | developer (sonnet) + usuario H12 | 9.1 | Un error de prueba llega; privacidad menciona a Sentry |
| 10.1 | Endurecimiento: cabeceras + CSP, revisión de seguridad (`security-review`), prueba de carga ligera (k6 o `autocannon`: 200 req/s a ranking cacheado), revisión de RLS | backend (sonnet) + QA | todas | Sin hallazgos altos; ranking aguanta con < 5 consultas/min a Supabase |
| 11.1 | **Lanzamiento**: Vercel Pro (D1), dominio (H14), redirect 301, Supabase URL config, Search Console, `NEXT_PUBLIC_SITE_URL`, QA final, anuncio | devops (sonnet) + usuario DNS | todas | URL del dominio responde, login funciona en el dominio, canonical correcto |

Orden: `0.1` → `1.1` → `1.2` → `2.1` → `2.2` → `3.1` → `2.3` → `2.4` → QA → `4.1` → `4.2` → `4.3` → QA → `5.1` → `5.2` → `7.1` → `6.1` → QA → `8.1` ∥ `8.2` → `9.1` → `10.1` → `11.1`. (`3.1` va antes de `2.4` porque el login real exige consentimiento y la pantalla de Google necesita las URL públicas.)

---

## J. Monetización y plan de arranque (borrador)

- **Principio no negociable: el voto no se vende.** Ningún pago cambia votos, puestos ni orden de ranking. Lo pago se rotula "Destacado" o "Publicidad" (Ley 24.240 y Ley de Lealtad Comercial 22.802).
- **Arranque**: 4 categorías activas (**Pizzerías, Hamburgueserías, Cafeterías, Atardeceres**). Atardeceres no es comercial: da identidad de ciudad y viralidad sin conflicto de intereses. El resto se abre una por vez cada 2–3 semanas como "evento".
- **Metas de arranque** (90 días): 150 fichas con categoría activa verificadas, 2.000 usuarios, 10.000 votos, 20 % de fichas reclamadas.
- **Opciones de ingreso** (en orden): (1) *Perfil destacado* mensual: insignia, fotos extra, botones de contacto con estadísticas de clics (`clics_lugar`), prioridad en listado/mapa **fuera del ranking**; (2) *Kit de ganador* (placa/calco "Elegido por Paraná 2027" + piezas para redes, solo top 3 al cierre); (3) *Publicidad nativa* rotulada, venta directa (sin redes publicitarias: no hay cookies de terceros); (4) alianzas con medios, cámaras gastronómicas, turismo municipal; (5) informe anual agregado del sector. Precios: a decidir (K-8).
- **Cuándo cobrar**: no antes de 2.000 usuarios registrados o 10.000 visitas/mes, y **solo después de pasar a Supabase Pro + Vercel Pro** (backups y licencia comercial). Costo fijo estimado al cobrar: Supabase Pro USD 25 + Vercel Pro USD 20 + dominio ≈ USD 45/mes: se cubre con 2–3 perfiles destacados.
- **Métricas**: usuarios, votantes únicos/semana, votos por votante, % anulados (< 2 %), reseñas/semana y tiempo de moderación (< 72 h), fichas reclamadas, clics a WhatsApp/Instagram/"cómo llegar" por ficha (valor que se le vende al local).
- **Facturación y cobro**: monotributo/ARCA y Mercado Pago (hay skills `mercadopago:*` cuando llegue el momento). Premios o sorteos requieren bases y revisar normativa provincial: se evitan en el arranque.

---

## K. Riesgos y decisiones abiertas

### K.1 Riesgos

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | Pausa por inactividad | Media | Alto | Keep-alive doble (G.1) y monitor `/api/salud` |
| R2 | Pérdida de datos (sin backups) | Baja | Alto | Dump semanal cifrado probado + Pro al cobrar |
| R3 | 500 MB DB / 1 GB Storage se llenan | Baja el año 1 | Medio | Objetivo ≤ 200 KB/foto, panel de cuota, umbrales de B.1 |
| R4 | Pico viral agota Realtime/instancia del Free | Media | Medio | Caché 60 s, polling de respaldo, Realtime solo en ranking, `exigir_captcha_voto` |
| R5 | Cuentas Google falsas inflan votos | Media | Alto | Alertas (pico, IP, cuentas nuevas), anulación, Turnstile condicional, bases públicas |
| R6 | Reseña difamatoria | Media | Alto | Texto pre-moderado, reportes que ocultan, 72 h, derecho de respuesta, notice-and-takedown |
| R7 | Uso comercial en Vercel Hobby | Alta si se cobra | Medio | Pro al lanzamiento comercial (D1) |
| R8 | Origen de la lista de lugares (Maps sin API) | Baja–media | Medio | Sin rating/reseñas/place_id, verificación cruzada, reclamos, no repetir el relevamiento |
| R9 | Tiles de OSM no admiten tráfico comercial | Alta | Medio | Proveedor con clave/plan antes de lanzar (K-7) |
| R10 | Cuota de optimización de imágenes de Vercel | Media | Medio | Una sola variante, caché larga, `unoptimized` + variantes cliente si hace falta |
| R11 | Google OAuth "sin verificar" en `vercel.app` | Media | Bajo | Dominio propio y verificación de marca |
| R12 | Cron de Vercel Hobby limitado/impreciso | Media | Bajo | Redundancia con Actions |
| R13 | `ip_hash` y emails son datos personales (25.326) | — | Medio | Retención 90 días, política, derechos, borrado de cuenta |

### K.2 Decisiones abiertas (con default; se avanza con el default salvo aviso)

1. **Vercel Pro al lanzamiento** (D1): default **sí**, USD 20/mes, justo antes de 11.1.
2. **Lista inicial de lugares** (C.5): default conservar con verificación cruzada y reclamos.
3. **Categorías iniciales**: default **Pizzerías, Hamburgueserías, Cafeterías, Atardeceres**.
4. **Moderación de reseñas**: default **texto pre-moderado, estrellas solas sin moderar**; ¿quién modera y cuánto tiempo tiene? Si no puede cumplir 72 h, desactivar texto al inicio (solo estrellas).
5. **Edad mínima**: default **18**.
6. **Dominio**: ¿el `.com.ar` está delegado en Hostinger o en NIC.ar? ¿Cuál es? Define H14.
7. **Mapa**: default MapTiler/Stadia con plan comercial o Protomaps (PMTiles) self-hosted **[costos sin verificar]** antes de 11.1.
8. **Precios y fecha de cobro** (J): se deciden después del lanzamiento, no bloquean.
9. **Titular legal** (H13) y si se inscribe la base en la AAIP (consultar abogado).
10. **Fechas de la temporada 2027** y si el voto es cambiable toda la temporada (default **sí**).
11. **Fotos al borrar la cuenta**: default **se borran**.
12. **Staging** (H10): default **sí** (segundo proyecto Free), se tolera que se pause.
13. **Regla del repo**: `CLAUDE.md` (sin trackear aún) ya manda migraciones a `supabase/`; este plan coincide, no hace falta tocarlo. Único archivo nuevo en raíz: `vercel.json` (config exigida por el stack); `.github/` es carpeta estándar.
