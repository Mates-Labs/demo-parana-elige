-- =============================================================================
-- Paraná Elige · Migración 8: solicitudes, auditoría y clics de contacto
-- -----------------------------------------------------------------------------
-- • solicitudes_lugar: reclamo (dueño), corrección y baja. Las resuelve un admin
--   con resolver_solicitud(), que aplica el efecto y audita en una transacción.
-- • auditoria: registro de acciones sensibles y de cada cambio de estado de
--   reseñas, fotos y lugares. Solo lo lee un admin.
-- • clics_lugar: clics de contacto agregados por día (sin identificar personas).
-- • resumen_admin(): suma reseñas, reportes y solicitudes pendientes.
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'public' and t.typname = 'tipo_solicitud') then
    create type public.tipo_solicitud as enum ('reclamo', 'correccion', 'baja');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'public' and t.typname = 'estado_solicitud') then
    create type public.estado_solicitud as enum ('pendiente', 'aprobada', 'rechazada');
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Solicitudes sobre un lugar
-- -----------------------------------------------------------------------------
create table if not exists public.solicitudes_lugar (
  id            uuid primary key default gen_random_uuid(),
  lugar_id      uuid not null references public.lugares (id) on delete cascade,
  usuario_id    uuid not null references public.perfiles (id) on delete cascade,
  tipo          public.tipo_solicitud not null,
  relacion      text check (relacion in ('duenio', 'encargado', 'empleado', 'otro')),
  mensaje       text not null check (char_length(mensaje) between 10 and 1000),
  prueba        text check (char_length(prueba) <= 500),   -- ej: "escribo desde el DM de @local / mail @local.com.ar"
  cambios       jsonb not null default '{}'::jsonb,        -- solo claves permitidas (ver validar_solicitud)
  estado        public.estado_solicitud not null default 'pendiente',
  nota_admin    text check (char_length(nota_admin) <= 500),
  resuelto_por  uuid references public.perfiles (id) on delete set null,
  resuelto_en   timestamptz,
  creado_en     timestamptz not null default now()
);

create unique index if not exists solicitudes_una_abierta
  on public.solicitudes_lugar (lugar_id, usuario_id, tipo) where estado = 'pendiente';
create index if not exists solicitudes_pendientes_idx
  on public.solicitudes_lugar (creado_en) where estado = 'pendiente';
create index if not exists solicitudes_usuario_idx on public.solicitudes_lugar (usuario_id);

-- Valida lo que escribe una persona: claves y formato de "cambios" (los mismos
-- límites de las columnas de "lugares"), y deja vacíos los campos del admin.
create or replace function public.validar_solicitud()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_clave  text;
  v_valor  text;
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  if jsonb_typeof(new.cambios) <> 'object' or char_length(new.cambios::text) > 1500 then
    raise exception 'Los cambios no son válidos.' using errcode = '22023';
  end if;

  for v_clave in select jsonb_object_keys(new.cambios) loop
    if v_clave not in ('direccion', 'barrio', 'telefono', 'whatsapp', 'instagram', 'web') then
      raise exception 'No se puede corregir "%" con una solicitud.', v_clave using errcode = '22023';
    end if;
    if jsonb_typeof(new.cambios -> v_clave) <> 'string' then
      raise exception 'El cambio de "%" no es válido.', v_clave using errcode = '22023';
    end if;
    v_valor := trim(new.cambios ->> v_clave);
    if v_valor <> '' and not (
         case v_clave
           when 'direccion' then char_length(v_valor) <= 150
           when 'barrio'    then char_length(v_valor) <= 60
           when 'telefono'  then v_valor ~ '^\+?[0-9 ()-]{6,20}$'
           when 'whatsapp'  then v_valor ~ '^\+?[0-9]{8,15}$'
           when 'instagram' then v_valor ~ '^[A-Za-z0-9._]{1,30}$'
           when 'web'       then v_valor ~ '^https?://' and char_length(v_valor) <= 200
         end
       ) then
      raise exception 'El valor de "%" no tiene un formato válido.', v_clave using errcode = '22023';
    end if;
  end loop;

  if new.tipo = 'reclamo' and new.relacion is null then
    raise exception 'Indicá qué relación tenés con el lugar.' using errcode = '22023';
  end if;

  new.nota_admin := null;
  new.resuelto_en := null;
  return new;
end;
$$;

drop trigger if exists solicitudes_validar on public.solicitudes_lugar;
create trigger solicitudes_validar
  before insert on public.solicitudes_lugar
  for each row execute function public.validar_solicitud();

alter table public.solicitudes_lugar enable row level security;

drop policy if exists "solicitudes: crea la suya" on public.solicitudes_lugar;
create policy "solicitudes: crea la suya"
  on public.solicitudes_lugar for insert
  to authenticated
  with check (
    usuario_id = (select auth.uid())
    and estado = 'pendiente'
    and resuelto_por is null
    and exists (select 1 from public.lugares l where l.id = lugar_id and l.estado = 'aprobado')
  );

drop policy if exists "solicitudes: ve las suyas, admin todas" on public.solicitudes_lugar;
create policy "solicitudes: ve las suyas, admin todas"
  on public.solicitudes_lugar for select
  to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));
-- Sin política de update/delete: solo resolver_solicitud() (admin) modifica.

revoke all on public.solicitudes_lugar from anon, authenticated;
grant select, insert on public.solicitudes_lugar to authenticated;
grant all on public.solicitudes_lugar to service_role;

-- -----------------------------------------------------------------------------
-- Auditoría de acciones sensibles
-- -----------------------------------------------------------------------------
create table if not exists public.auditoria (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  accion      text not null,
  entidad     text not null,
  entidad_id  uuid,
  detalle     jsonb not null default '{}'::jsonb,
  creado_en   timestamptz not null default now()
);

create index if not exists auditoria_entidad_idx on public.auditoria (entidad, entidad_id, creado_en desc);
create index if not exists auditoria_fecha_idx   on public.auditoria (creado_en);

alter table public.auditoria enable row level security;

drop policy if exists "auditoria: solo admin lee" on public.auditoria;
create policy "auditoria: solo admin lee"
  on public.auditoria for select
  to authenticated
  using ((select public.es_admin()));

revoke all on public.auditoria from anon, authenticated;
grant select on public.auditoria to authenticated;
grant all on public.auditoria to service_role;

-- Registra una acción. El actor es quien llama (auth.uid()) o, si la llama el
-- servidor con la clave secreta, el que le pase p_actor.
create or replace function public.auditar(
  p_accion      text,
  p_entidad     text,
  p_entidad_id  uuid,
  p_detalle     jsonb default '{}'::jsonb,
  p_actor       uuid  default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.auditoria (actor_id, accion, entidad, entidad_id, detalle)
  values (coalesce(p_actor, auth.uid()), p_accion, p_entidad, p_entidad_id, coalesce(p_detalle, '{}'::jsonb));
$$;

revoke execute on function public.auditar(text, text, uuid, jsonb, uuid) from public, anon, authenticated;
grant  execute on function public.auditar(text, text, uuid, jsonb, uuid) to service_role;

-- Cada cambio de estado de reseña, foto o lugar queda registrado.
create or replace function public.auditar_moderacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.auditar(
    tg_table_name || '.estado', tg_table_name, new.id,
    jsonb_build_object('de', old.estado, 'a', new.estado, 'motivo', to_jsonb(new) ->> 'motivo_rechazo')
  );
  return null;
end;
$$;

revoke execute on function public.auditar_moderacion() from public, anon, authenticated;
grant  execute on function public.auditar_moderacion() to service_role;

drop trigger if exists resenas_auditar on public.resenas;
create trigger resenas_auditar
  after update on public.resenas
  for each row when (old.estado is distinct from new.estado)
  execute function public.auditar_moderacion();

drop trigger if exists fotos_auditar on public.fotos;
create trigger fotos_auditar
  after update on public.fotos
  for each row when (old.estado is distinct from new.estado)
  execute function public.auditar_moderacion();

drop trigger if exists lugares_auditar on public.lugares;
create trigger lugares_auditar
  after update on public.lugares
  for each row when (old.estado is distinct from new.estado)
  execute function public.auditar_moderacion();

-- -----------------------------------------------------------------------------
-- resolver_solicitud(): un admin aprueba o rechaza. Aplica el efecto y audita,
-- todo en una transacción.
--   reclamo    -> crea el responsable y marca el lugar como verificado
--   baja       -> el lugar pasa a "rechazado" (deja de mostrarse)
--   correccion -> aplica solo las claves permitidas de "cambios"
-- Nombre, coordenadas, rubro y estado los edita solo un admin a mano.
-- -----------------------------------------------------------------------------
create or replace function public.resolver_solicitud(p_id uuid, p_decision text, p_nota text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s  public.solicitudes_lugar%rowtype;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede resolver solicitudes.' using errcode = '42501';
  end if;
  if p_decision not in ('aprobada', 'rechazada') then
    raise exception 'Decisión inválida.' using errcode = '22023';
  end if;

  select * into s from public.solicitudes_lugar where id = p_id and estado = 'pendiente' for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'no_pendiente');
  end if;

  if p_decision = 'aprobada' then
    if s.tipo = 'reclamo' then
      insert into public.lugar_responsables (lugar_id, usuario_id, rol, aprobado_por)
      values (s.lugar_id, s.usuario_id, case when s.relacion = 'duenio' then 'duenio' else 'encargado' end, auth.uid())
      on conflict do nothing;
      update public.lugares set verificado_en = now() where id = s.lugar_id;

    elsif s.tipo = 'baja' then
      update public.lugares
         set estado = 'rechazado',
             motivo_rechazo = 'Baja solicitada por el responsable',
             revisado_por = auth.uid(),
             revisado_en = now()
       where id = s.lugar_id;

    elsif s.tipo = 'correccion' then
      update public.lugares set
        direccion = coalesce(nullif(trim(s.cambios ->> 'direccion'), ''), direccion),
        barrio    = coalesce(nullif(trim(s.cambios ->> 'barrio'), ''), barrio),
        telefono  = coalesce(nullif(trim(s.cambios ->> 'telefono'), ''), telefono),
        whatsapp  = coalesce(nullif(trim(s.cambios ->> 'whatsapp'), ''), whatsapp),
        instagram = coalesce(nullif(trim(s.cambios ->> 'instagram'), ''), instagram),
        web       = coalesce(nullif(trim(s.cambios ->> 'web'), ''), web)
       where id = s.lugar_id;
    end if;
  end if;

  update public.solicitudes_lugar
     set estado = p_decision::public.estado_solicitud,
         nota_admin = p_nota,
         resuelto_por = auth.uid(),
         resuelto_en = now()
   where id = p_id;

  perform public.auditar(
    'solicitud.' || p_decision, 'solicitudes_lugar', p_id,
    jsonb_build_object('tipo', s.tipo, 'lugar_id', s.lugar_id, 'usuario_id', s.usuario_id)
  );

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.resolver_solicitud(uuid, text, text) from public, anon;
grant  execute on function public.resolver_solicitud(uuid, text, text) to authenticated, service_role;

revoke execute on function public.validar_solicitud() from public, anon, authenticated;
grant  execute on function public.validar_solicitud() to service_role;

-- -----------------------------------------------------------------------------
-- Clics de contacto agregados por día (mide el valor que se le muestra a cada local)
-- El día se cuenta en hora de Argentina.
-- -----------------------------------------------------------------------------
create table if not exists public.clics_lugar (
  lugar_id  uuid not null references public.lugares (id) on delete cascade,
  dia       date not null default ((now() at time zone 'America/Argentina/Buenos_Aires')::date),
  tipo      text not null check (tipo in ('whatsapp', 'telefono', 'instagram', 'web', 'como_llegar')),
  total     integer not null default 0 check (total >= 0),
  primary key (lugar_id, dia, tipo)
);

alter table public.clics_lugar enable row level security;

drop policy if exists "clics: admin y responsables" on public.clics_lugar;
create policy "clics: admin y responsables"
  on public.clics_lugar for select
  to authenticated
  using (
    (select public.es_admin())
    or exists (
      select 1 from public.lugar_responsables r
       where r.lugar_id = clics_lugar.lugar_id and r.usuario_id = (select auth.uid())
    )
  );

revoke all on public.clics_lugar from anon, authenticated;
grant select on public.clics_lugar to authenticated;
grant all on public.clics_lugar to service_role;

-- Suma un clic. Solo la llama el servidor (/api/clic) con la clave secreta, que
-- antes aplica el límite por hash de IP. Ignora lugares que no están aprobados.
create or replace function public.registrar_clic(p_lugar uuid, p_tipo text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.clics_lugar (lugar_id, tipo, total)
  select l.id, p_tipo, 1
    from public.lugares l
   where l.id = p_lugar and l.estado = 'aprobado'
  on conflict (lugar_id, dia, tipo)
    do update set total = public.clics_lugar.total + 1;
$$;

revoke execute on function public.registrar_clic(uuid, text) from public, anon, authenticated;
grant  execute on function public.registrar_clic(uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- resumen_admin(): igual que en la migración 5, más los pendientes nuevos.
-- -----------------------------------------------------------------------------
create or replace function public.resumen_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_temporada uuid;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede ver el resumen.' using errcode = '42501';
  end if;

  select id into v_temporada from public.temporadas where activa limit 1;

  return jsonb_build_object(
    'temporada_id',           v_temporada,
    'votos_temporada',        (select count(*) from public.votos where temporada_id = v_temporada and not anulado),
    'votos_anulados',         (select count(*) from public.votos where temporada_id = v_temporada and anulado),
    'votos_ultimas_24h',      (select count(*) from public.votos_historial where creado_en > now() - interval '24 hours'),
    'personas_votaron',       (select count(distinct usuario_id) from public.votos where temporada_id = v_temporada and not anulado),
    'personas_registradas',   (select count(*) from public.perfiles),
    'lugares_aprobados',      (select count(*) from public.lugares where estado = 'aprobado'),
    'lugares_pendientes',     (select count(*) from public.lugares where estado = 'pendiente'),
    'categorias_pendientes',  (select count(*) from public.lugar_categorias where estado = 'pendiente'),
    'fotos_pendientes',       (select count(*) from public.fotos where estado = 'pendiente'),
    'alertas_abiertas',       (select count(*) from public.alertas_votos where estado = 'abierta'),
    'resenas_pendientes',     (select count(*) from public.resenas where estado = 'pendiente'),
    'reportes_abiertos',      (select count(*) from public.reportes where estado = 'abierto'),
    'solicitudes_pendientes', (select count(*) from public.solicitudes_lugar where estado = 'pendiente')
  );
end;
$$;

revoke execute on function public.resumen_admin() from public, anon;
grant  execute on function public.resumen_admin() to authenticated, service_role;
