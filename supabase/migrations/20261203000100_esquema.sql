-- =============================================================================
-- Lo Mejor de Paraná · Migración 1: esquema base
-- -----------------------------------------------------------------------------
-- Tablas, tipos, índices, vistas de ranking y triggers de mantenimiento.
-- Convención: nombres en español, en snake_case y sin tildes ni ñ.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------

-- Estado de todo lo que modera un admin (lugares, fotos, lugar en categoría).
create type public.estado_moderacion as enum ('pendiente', 'aprobado', 'rechazado');

-- Rol de cada persona usuaria.
create type public.rol_usuario as enum ('usuario', 'admin');

-- Estado de una alerta de votos sospechosos.
create type public.estado_alerta as enum ('abierta', 'revisada', 'descartada');

-- -----------------------------------------------------------------------------
-- Función genérica: actualiza la columna "actualizado_en" en cada UPDATE.
-- -----------------------------------------------------------------------------
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Perfiles: un registro por cada cuenta de auth.users
-- -----------------------------------------------------------------------------
create table public.perfiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text,
  avatar_url  text,
  rol         public.rol_usuario not null default 'usuario',
  creado_en   timestamptz not null default now()
);

comment on table public.perfiles is 'Datos públicos mínimos de cada cuenta. El rol admin se asigna a mano (ver README).';

-- Crea el perfil automáticamente cuando alguien entra por primera vez con Google.
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- ¿La persona que hace la consulta es admin?
-- SECURITY DEFINER para poder leer "perfiles" sin chocar con su propia RLS.
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

-- ¿La consulta viene de una persona usuaria común (anon o authenticated)?
-- Las conexiones del servidor (service_role) y del editor SQL (sin JWT) no lo son.
-- Se mira el rol del JWT y no current_user, porque dentro de una función
-- SECURITY DEFINER current_user pasa a ser el dueño de la función.
create or replace function public.es_rol_cliente()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'role', '') in ('anon', 'authenticated');
$$;

-- Nadie puede auto-ascenderse a admin: solo un admin, el servidor o el editor SQL cambian el rol.
create or replace function public.proteger_rol_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.rol is distinct from old.rol and public.es_rol_cliente() and not public.es_admin() then
    raise exception 'No tenés permiso para cambiar el rol.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger perfiles_proteger_rol
  before update on public.perfiles
  for each row execute function public.proteger_rol_perfil();

-- -----------------------------------------------------------------------------
-- Secciones: agrupan categorías (Comida, Paisajes, Lugares, Salidas)
-- -----------------------------------------------------------------------------
create table public.secciones (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre     text not null check (char_length(nombre) between 2 and 40),
  emoji      text,
  orden      integer not null default 0,
  creado_en  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Categorías: cada ranking (Milanesa, Mejor atardecer, Bares...)
-- -----------------------------------------------------------------------------
create table public.categorias (
  id              uuid primary key default gen_random_uuid(),
  seccion_id      uuid not null references public.secciones (id) on delete restrict,
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre          text not null check (char_length(nombre) between 2 and 60),
  -- Frase para compartir: "Yo voté a X como {titulo} de Paraná" → "la mejor milanesa".
  titulo          text not null check (char_length(titulo) between 2 and 80),
  descripcion     text check (char_length(descripcion) <= 300),
  emoji           text,
  activa          boolean not null default false,  -- visible y votable
  destacada       boolean not null default false,  -- aparece en el inicio
  es_portada      boolean not null default false,  -- su ganador es la foto de portada
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

-- Solo una categoría puede ser la de portada.
create unique index categorias_una_sola_portada on public.categorias (es_portada) where es_portada;
create index categorias_seccion_idx on public.categorias (seccion_id, orden);

create trigger categorias_actualizado_en
  before update on public.categorias
  for each row execute function public.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- Temporadas: los votos se cuentan por temporada (ej: "2027")
-- -----------------------------------------------------------------------------
create table public.temporadas (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre      text not null check (char_length(nombre) between 2 and 40),
  inicia_en   timestamptz,          -- null = abierta desde ya
  termina_en  timestamptz,          -- null = sin fecha de cierre
  activa      boolean not null default false,
  creado_en   timestamptz not null default now(),
  constraint temporadas_fechas_validas check (inicia_en is null or termina_en is null or termina_en > inicia_en)
);

-- Solo una temporada activa a la vez.
create unique index temporadas_una_sola_activa on public.temporadas (activa) where activa;

-- -----------------------------------------------------------------------------
-- Lugares
-- -----------------------------------------------------------------------------
create table public.lugares (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre          text not null check (char_length(nombre) between 2 and 80),
  descripcion     text check (char_length(descripcion) <= 1000),
  direccion       text check (char_length(direccion) <= 150),
  barrio          text check (char_length(barrio) <= 60),
  lat             double precision check (lat between -90 and 90),
  lng             double precision check (lng between -180 and 180),
  whatsapp        text check (whatsapp ~ '^\+?[0-9]{8,15}$'),          -- solo dígitos, ej: 5493434000000
  instagram       text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),     -- usuario sin @
  estado          public.estado_moderacion not null default 'pendiente',
  motivo_rechazo  text,
  es_ejemplo      boolean not null default false,  -- datos ficticios del seed
  propuesto_por   uuid references public.perfiles (id) on delete set null,
  revisado_por    uuid references public.perfiles (id) on delete set null,
  revisado_en     timestamptz,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint lugares_coordenadas_completas check ((lat is null) = (lng is null))
);

create index lugares_estado_idx on public.lugares (estado);
create index lugares_propuesto_por_idx on public.lugares (propuesto_por);

create trigger lugares_actualizado_en
  before update on public.lugares
  for each row execute function public.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- Lugar ↔ categoría: en qué rankings participa cada lugar
-- -----------------------------------------------------------------------------
create table public.lugar_categorias (
  lugar_id       uuid not null references public.lugares (id) on delete cascade,
  categoria_id   uuid not null references public.categorias (id) on delete cascade,
  estado         public.estado_moderacion not null default 'pendiente',
  propuesto_por  uuid references public.perfiles (id) on delete set null,
  revisado_por   uuid references public.perfiles (id) on delete set null,
  revisado_en    timestamptz,
  creado_en      timestamptz not null default now(),
  primary key (lugar_id, categoria_id)
);

create index lugar_categorias_categoria_idx on public.lugar_categorias (categoria_id, estado);

-- -----------------------------------------------------------------------------
-- Fotos
-- La foto vive en el bucket "fotos-pendientes" mientras está pendiente o
-- rechazada, y en el bucket público "fotos" cuando se aprueba (misma ruta).
-- -----------------------------------------------------------------------------
create table public.fotos (
  id              uuid primary key default gen_random_uuid(),
  lugar_id        uuid not null references public.lugares (id) on delete cascade,
  ruta            text not null unique,  -- ej: "{usuario_id}/{uuid}.webp"
  ancho           integer check (ancho > 0),
  alto            integer check (alto > 0),
  peso_bytes      integer check (peso_bytes > 0),
  texto_alt       text check (char_length(texto_alt) <= 200),
  subida_por      uuid references public.perfiles (id) on delete set null,
  estado          public.estado_moderacion not null default 'pendiente',
  es_portada      boolean not null default false,
  motivo_rechazo  text,
  revisado_por    uuid references public.perfiles (id) on delete set null,
  revisado_en     timestamptz,
  creado_en       timestamptz not null default now()
);

create index fotos_lugar_idx on public.fotos (lugar_id, estado);
create index fotos_subida_por_idx on public.fotos (subida_por);
-- Una sola foto de portada por lugar.
create unique index fotos_una_portada_por_lugar on public.fotos (lugar_id) where es_portada;

-- Protege los campos de moderación: una persona común no puede aprobarse sola,
-- marcarse como ejemplo ni elegir la portada.
create or replace function public.proteger_moderacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.estado <> 'pendiente' or new.revisado_por is not null then
      raise exception 'Lo que proponés queda pendiente hasta que lo revise un admin.' using errcode = '42501';
    end if;
  elsif new.estado is distinct from old.estado or new.revisado_por is distinct from old.revisado_por then
    raise exception 'Solo un admin puede moderar.' using errcode = '42501';
  end if;

  -- IF anidados (y no AND) porque cada tabla tiene columnas distintas.
  if tg_table_name = 'lugares' then
    if new.es_ejemplo then
      raise exception 'Campo reservado para admins.' using errcode = '42501';
    end if;
  elsif tg_table_name = 'fotos' then
    if new.es_portada then
      raise exception 'Campo reservado para admins.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create trigger lugares_proteger_moderacion
  before insert or update on public.lugares
  for each row execute function public.proteger_moderacion();

create trigger lugar_categorias_proteger_moderacion
  before insert or update on public.lugar_categorias
  for each row execute function public.proteger_moderacion();

create trigger fotos_proteger_moderacion
  before insert or update on public.fotos
  for each row execute function public.proteger_moderacion();

-- Freno anti-spam: máximo de cosas pendientes por persona.
create or replace function public.limitar_pendientes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_pendientes integer;
  v_maximo integer;
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  v_maximo := case tg_table_name when 'fotos' then 20 else 10 end;

  if tg_table_name = 'lugares' then
    select count(*) into v_pendientes from public.lugares
      where propuesto_por = auth.uid() and estado = 'pendiente';
  elsif tg_table_name = 'lugar_categorias' then
    select count(*) into v_pendientes from public.lugar_categorias
      where propuesto_por = auth.uid() and estado = 'pendiente';
  else
    select count(*) into v_pendientes from public.fotos
      where subida_por = auth.uid() and estado = 'pendiente';
  end if;

  if v_pendientes >= v_maximo then
    raise exception 'Tenés demasiadas propuestas pendientes. Esperá a que las revisemos.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger lugares_limitar_pendientes
  before insert on public.lugares
  for each row execute function public.limitar_pendientes();

create trigger lugar_categorias_limitar_pendientes
  before insert on public.lugar_categorias
  for each row execute function public.limitar_pendientes();

create trigger fotos_limitar_pendientes
  before insert on public.fotos
  for each row execute function public.limitar_pendientes();

-- -----------------------------------------------------------------------------
-- Votos
-- -----------------------------------------------------------------------------
create table public.votos (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references public.perfiles (id) on delete cascade,
  temporada_id    uuid not null references public.temporadas (id) on delete restrict,
  categoria_id    uuid not null,
  lugar_id        uuid not null,
  ip_hash         text,                       -- SHA-256 con sal; nunca la IP en texto plano
  anulado         boolean not null default false,
  anulado_motivo  text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  -- Un voto por persona, por categoría y por temporada. Se puede cambiar, no duplicar.
  constraint votos_uno_por_categoria_y_temporada unique (usuario_id, categoria_id, temporada_id),
  -- Solo se puede votar a un lugar que participa en esa categoría.
  constraint votos_lugar_en_categoria foreign key (lugar_id, categoria_id)
    references public.lugar_categorias (lugar_id, categoria_id) on delete cascade
);

create index votos_ranking_idx on public.votos (temporada_id, categoria_id, lugar_id) where not anulado;
create index votos_lugar_fecha_idx on public.votos (lugar_id, actualizado_en);
create index votos_ip_idx on public.votos (ip_hash, categoria_id, actualizado_en);

create trigger votos_actualizado_en
  before update on public.votos
  for each row execute function public.tocar_actualizado_en();

-- Historial de cada voto y cambio de voto (auditoría y detección de picos).
create table public.votos_historial (
  id                 bigint generated always as identity primary key,
  voto_id            uuid references public.votos (id) on delete set null,
  usuario_id         uuid,
  temporada_id       uuid not null,
  categoria_id       uuid not null,
  lugar_id           uuid not null,
  lugar_anterior_id  uuid,
  accion             text not null check (accion in ('nuevo', 'cambio')),
  ip_hash            text,
  creado_en          timestamptz not null default now()
);

create index votos_historial_lugar_idx on public.votos_historial (lugar_id, categoria_id, creado_en);
create index votos_historial_ip_idx on public.votos_historial (ip_hash, categoria_id, creado_en);

-- -----------------------------------------------------------------------------
-- Conteo de votos: tabla pública que alimenta el ranking en vivo (Realtime).
-- La mantiene un trigger sobre "votos"; nadie la escribe directamente.
-- -----------------------------------------------------------------------------
create table public.conteo_votos (
  temporada_id    uuid not null references public.temporadas (id) on delete cascade,
  categoria_id    uuid not null references public.categorias (id) on delete cascade,
  lugar_id        uuid not null references public.lugares (id) on delete cascade,
  votos           integer not null default 0 check (votos >= 0),
  actualizado_en  timestamptz not null default now(),
  primary key (temporada_id, categoria_id, lugar_id)
);

create index conteo_votos_categoria_idx on public.conteo_votos (temporada_id, categoria_id, votos desc);

-- -----------------------------------------------------------------------------
-- Alertas de votos sospechosos (las revisa el admin)
-- -----------------------------------------------------------------------------
create table public.alertas_votos (
  id             uuid primary key default gen_random_uuid(),
  tipo           text not null check (tipo in ('pico_lugar', 'ip_repetida')),
  temporada_id   uuid not null references public.temporadas (id) on delete cascade,
  categoria_id   uuid not null references public.categorias (id) on delete cascade,
  lugar_id       uuid references public.lugares (id) on delete cascade,
  ip_hash        text,
  cantidad       integer not null,
  ventana_desde  timestamptz not null,
  ventana_hasta  timestamptz not null,
  detalle        jsonb not null default '{}'::jsonb,
  estado         public.estado_alerta not null default 'abierta',
  nota           text,
  revisado_por   uuid references public.perfiles (id) on delete set null,
  revisado_en    timestamptz,
  creado_en      timestamptz not null default now()
);

create index alertas_votos_estado_idx on public.alertas_votos (estado, creado_en desc);

-- -----------------------------------------------------------------------------
-- Ajustes del anti-fraude (una sola fila). Se pueden cambiar sin tocar código.
-- -----------------------------------------------------------------------------
create table public.ajustes_antifraude (
  id                         smallint primary key default 1 check (id = 1),
  -- Rate limit de la votación
  votos_por_minuto_usuario   integer not null default 20,
  votos_por_10min_ip         integer not null default 120,  -- alto a propósito: en Argentina muchas personas comparten IP (CGNAT de las telefónicas, wifi de facultades)
  -- Alerta "pico": muchos votos a un mismo lugar en poco tiempo
  pico_cantidad              integer not null default 25,
  pico_minutos               integer not null default 10,
  -- Alerta "IP repetida": muchas cuentas distintas votando desde la misma IP
  ip_cuentas                 integer not null default 8,
  ip_minutos                 integer not null default 60,
  actualizado_en             timestamptz not null default now()
);

insert into public.ajustes_antifraude (id) values (1);

create trigger ajustes_antifraude_actualizado_en
  before update on public.ajustes_antifraude
  for each row execute function public.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- Rate limiting (ventanas fijas). Solo la usan funciones del servidor.
-- -----------------------------------------------------------------------------
create table public.limites_tasa (
  clave           text not null,
  ventana_inicio  timestamptz not null,
  contador        integer not null default 0,
  primary key (clave, ventana_inicio)
);

-- -----------------------------------------------------------------------------
-- Vistas de ranking
-- security_invoker: respetan la RLS de quien consulta (solo ve lo aprobado).
-- -----------------------------------------------------------------------------

-- Ranking completo: todos los lugares aprobados de cada categoría, con sus votos
-- (0 si todavía no tienen) y su puesto en cada temporada.
create view public.ranking
with (security_invoker = true) as
select
  t.id                         as temporada_id,
  lc.categoria_id,
  lc.lugar_id,
  coalesce(cv.votos, 0)        as votos,
  rank() over (
    partition by t.id, lc.categoria_id
    order by coalesce(cv.votos, 0) desc
  )                            as posicion
from public.temporadas t
cross join public.lugar_categorias lc
join public.lugares l
  on l.id = lc.lugar_id and l.estado = 'aprobado'
left join public.conteo_votos cv
  on cv.temporada_id = t.id
 and cv.categoria_id = lc.categoria_id
 and cv.lugar_id = lc.lugar_id
where lc.estado = 'aprobado';

-- Total de votos de cada ranking (para mostrar que es real).
create view public.totales_categoria
with (security_invoker = true) as
select temporada_id, categoria_id, sum(votos)::integer as total_votos
from public.ranking
group by temporada_id, categoria_id;
