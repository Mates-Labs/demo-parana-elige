-- =============================================================================
-- Paraná Elige · Migración 7: reseñas propias, valoraciones y reportes
-- -----------------------------------------------------------------------------
-- • Reseñas de 1 a 5 estrellas + texto opcional (10 a 500 caracteres).
--   El texto se pre-modera; las estrellas sin texto se publican solas
--   (configurable en ajustes_resenas).
-- • Una reseña por persona y por lugar. Cuenta con antigüedad mínima (24 h).
-- • Promedio y cantidad mantenidos por trigger (valoraciones_lugar).
-- • Vista pública resenas_publicas con autor abreviado ("Pedro R.").
-- • Reportes de contenido: 3 personas distintas ocultan una reseña (reversible).
-- • La IP hasheada de cada reseña vive aparte (resenas_internas), sin lectura
--   para clientes.
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'public' and t.typname = 'estado_resena') then
    create type public.estado_resena as enum ('pendiente', 'publicada', 'rechazada', 'oculta');
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Ajustes (una sola fila, editable por admin sin tocar código)
-- -----------------------------------------------------------------------------
create table if not exists public.ajustes_resenas (
  id                       smallint primary key default 1 check (id = 1),
  premoderar_texto         boolean not null default true,
  premoderar_estrellas     boolean not null default false,
  reportes_para_ocultar    integer not null default 3 check (reportes_para_ocultar >= 1),
  cuenta_minima_horas      integer not null default 24 check (cuenta_minima_horas >= 0),
  resenas_por_dia_usuario  integer not null default 5 check (resenas_por_dia_usuario >= 1)
);

insert into public.ajustes_resenas (id) values (1) on conflict (id) do nothing;

alter table public.ajustes_resenas enable row level security;

drop policy if exists "ajustes_resenas: admin" on public.ajustes_resenas;
create policy "ajustes_resenas: admin"
  on public.ajustes_resenas for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke all on public.ajustes_resenas from anon, authenticated;
grant select, update on public.ajustes_resenas to authenticated;
grant all on public.ajustes_resenas to service_role;

-- -----------------------------------------------------------------------------
-- Reseñas
-- -----------------------------------------------------------------------------
create table if not exists public.resenas (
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
  revisado_por    uuid references public.perfiles (id) on delete set null,
  revisado_en     timestamptz,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint resenas_una_por_persona unique (lugar_id, usuario_id)
);

create index if not exists resenas_lugar_idx        on public.resenas (lugar_id, estado, creado_en desc);
create index if not exists resenas_usuario_idx      on public.resenas (usuario_id);
create index if not exists resenas_pendientes_idx   on public.resenas (creado_en) where estado = 'pendiente';

drop trigger if exists resenas_actualizado_en on public.resenas;
create trigger resenas_actualizado_en
  before update on public.resenas
  for each row execute function public.tocar_actualizado_en();

-- IP hasheada de la reseña: aparte para que nadie la lea con la RLS de "resenas".
-- Sin políticas ni permisos para clientes: la escribe solo la Server Action (clave secreta).
create table if not exists public.resenas_internas (
  resena_id  uuid primary key references public.resenas (id) on delete cascade,
  ip_hash    text,                                  -- se anula a los 90 días (aplicar_retencion)
  creado_en  timestamptz not null default now()
);

alter table public.resenas_internas enable row level security;
revoke all on public.resenas_internas from anon, authenticated;
grant all on public.resenas_internas to service_role;

-- -----------------------------------------------------------------------------
-- Reglas de negocio que la RLS no expresa. Una persona común no puede publicarse
-- sola, ni tocar la respuesta, ni reseñar sin consentimiento o con cuenta nueva.
-- -----------------------------------------------------------------------------
create or replace function public.proteger_resena()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a         public.ajustes_resenas%rowtype;
  v_perfil  public.perfiles%rowtype;
  v_pre     boolean;
  v_hoy     integer;
begin
  -- Llamada desde otro trigger (por ejemplo, el auto-ocultado por reportes): no se filtra.
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  -- Servidor, editor SQL y admins: sin restricciones.
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  select * into a from public.ajustes_resenas where id = 1;
  v_pre := case when new.texto is null then a.premoderar_estrellas else a.premoderar_texto end;

  if tg_op = 'INSERT' then
    select * into v_perfil from public.perfiles where id = new.usuario_id;
    if not found
       or v_perfil.creado_en > now() - make_interval(hours => a.cuenta_minima_horas) then
      raise exception 'Tu cuenta es muy nueva para dejar reseñas. Probá de nuevo más tarde.' using errcode = 'P0001';
    end if;
    if v_perfil.baneado_en is not null then
      raise exception 'Tu cuenta no puede dejar reseñas.' using errcode = '42501';
    end if;
    if v_perfil.terminos_aceptados_en is null or v_perfil.mayor_18_confirmado_en is null then
      raise exception 'Tenés que aceptar los Términos y confirmar que sos mayor de 18 para reseñar.' using errcode = 'P0001';
    end if;

    select count(*) into v_hoy from public.resenas
     where usuario_id = new.usuario_id and creado_en > now() - interval '1 day';
    if v_hoy >= a.resenas_por_dia_usuario then
      raise exception 'Llegaste al máximo de reseñas por día.' using errcode = 'P0001';
    end if;

    if new.respuesta is not null or new.respuesta_en is not null or new.respuesta_por is not null
       or new.revisado_por is not null then
      raise exception 'Campo reservado.' using errcode = '42501';
    end if;

    new.motivo_rechazo := null;
    new.revisado_en := null;
    new.estado := case when v_pre then 'pendiente'::public.estado_resena else 'publicada'::public.estado_resena end;

  else
    if old.estado = 'oculta' then
      raise exception 'Esta reseña fue ocultada por moderación.' using errcode = '42501';
    end if;
    if new.lugar_id <> old.lugar_id or new.usuario_id <> old.usuario_id
       or new.respuesta is distinct from old.respuesta
       or new.respuesta_en is distinct from old.respuesta_en
       or new.respuesta_por is distinct from old.respuesta_por
       or new.revisado_por is distinct from old.revisado_por then
      raise exception 'Solo un admin o el responsable puede cambiar eso.' using errcode = '42501';
    end if;

    new.id := old.id;
    new.creado_en := old.creado_en;
    new.revisado_en := old.revisado_en;

    if new.texto is distinct from old.texto or new.estrellas is distinct from old.estrellas then
      -- Editar vuelve a moderar.
      new.estado := case when v_pre then 'pendiente'::public.estado_resena else 'publicada'::public.estado_resena end;
      new.motivo_rechazo := null;
    else
      new.estado := old.estado;
      new.motivo_rechazo := old.motivo_rechazo;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists resenas_proteger on public.resenas;
create trigger resenas_proteger
  before insert or update on public.resenas
  for each row execute function public.proteger_resena();

-- -----------------------------------------------------------------------------
-- Valoraciones: promedio y cantidad públicos, mantenidos por trigger
-- -----------------------------------------------------------------------------
create table if not exists public.valoraciones_lugar (
  lugar_id  uuid primary key references public.lugares (id) on delete cascade,
  promedio  numeric(2,1) not null check (promedio between 1 and 5),
  cantidad  integer not null check (cantidad > 0)
);

alter table public.valoraciones_lugar enable row level security;

drop policy if exists "valoraciones: lectura pública" on public.valoraciones_lugar;
create policy "valoraciones: lectura pública"
  on public.valoraciones_lugar for select
  to anon, authenticated
  using (true);

revoke all on public.valoraciones_lugar from anon, authenticated;
grant select on public.valoraciones_lugar to anon, authenticated;
grant all on public.valoraciones_lugar to service_role;

create or replace function public.recalcular_valoracion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lugar     uuid;
  v_promedio  numeric;
  v_cantidad  integer;
begin
  v_lugar := case when tg_op = 'DELETE' then old.lugar_id else new.lugar_id end;

  select round(avg(estrellas)::numeric, 1), count(*)
    into v_promedio, v_cantidad
    from public.resenas
   where lugar_id = v_lugar and estado = 'publicada';

  if v_cantidad = 0 then
    delete from public.valoraciones_lugar where lugar_id = v_lugar;
  elsif exists (select 1 from public.lugares where id = v_lugar) then
    -- (el exists evita un error al borrar un lugar: sus reseñas se borran en cascada)
    insert into public.valoraciones_lugar (lugar_id, promedio, cantidad)
    values (v_lugar, v_promedio, v_cantidad)
    on conflict (lugar_id) do update
      set promedio = excluded.promedio, cantidad = excluded.cantidad;
  end if;
  return null;
end;
$$;

drop trigger if exists resenas_recalcular on public.resenas;
create trigger resenas_recalcular
  after insert or update or delete on public.resenas
  for each row execute function public.recalcular_valoracion();

-- -----------------------------------------------------------------------------
-- RLS de reseñas
-- El público lee reseñas SOLO por la vista resenas_publicas (más abajo): la tabla
-- base solo la ve su autora/autor y los admins, así no se expone usuario_id.
-- -----------------------------------------------------------------------------
alter table public.resenas enable row level security;

drop policy if exists "resenas: lectura de las propias y admin" on public.resenas;
create policy "resenas: lectura de las propias y admin"
  on public.resenas for select
  to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "resenas: escribe la suya" on public.resenas;
create policy "resenas: escribe la suya"
  on public.resenas for insert
  to authenticated
  with check (
    usuario_id = (select auth.uid())
    and exists (select 1 from public.lugares l where l.id = lugar_id and l.estado = 'aprobado')
  );

drop policy if exists "resenas: edita la suya" on public.resenas;
create policy "resenas: edita la suya"
  on public.resenas for update
  to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

drop policy if exists "resenas: borra la suya o admin" on public.resenas;
create policy "resenas: borra la suya o admin"
  on public.resenas for delete
  to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "resenas: admin modera" on public.resenas;
create policy "resenas: admin modera"
  on public.resenas for update
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke all on public.resenas from anon, authenticated;
grant select, insert, update, delete on public.resenas to authenticated;
grant all on public.resenas to service_role;

-- -----------------------------------------------------------------------------
-- Vista pública con nombre abreviado ("Pedro R.").
-- Corre con los permisos de su dueño A PROPÓSITO (sin security_invoker): solo
-- expone reseñas publicadas de lugares aprobados y nunca email, avatar, usuario_id
-- ni ip_hash. El linter de Supabase la marca: es lo esperado.
-- -----------------------------------------------------------------------------
create or replace view public.resenas_publicas as
select
  r.id,
  r.lugar_id,
  r.estrellas,
  r.texto,
  r.respuesta,
  r.respuesta_en,
  r.creado_en,
  coalesce(nullif(split_part(trim(p.nombre), ' ', 1), ''), 'Anónimo')
    || case
         when position(' ' in trim(p.nombre)) > 0
           then ' ' || upper(left(regexp_replace(trim(p.nombre), '^.*\s', ''), 1)) || '.'
         else ''
       end as autor
from public.resenas r
join public.perfiles p on p.id = r.usuario_id
join public.lugares l on l.id = r.lugar_id and l.estado = 'aprobado'
where r.estado = 'publicada'
  and p.baneado_en is null;

revoke all on public.resenas_publicas from anon, authenticated;
grant select on public.resenas_publicas to anon, authenticated;
grant all on public.resenas_publicas to service_role;

-- -----------------------------------------------------------------------------
-- Reportes de contenido
-- -----------------------------------------------------------------------------
create table if not exists public.reportes (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null check (tipo in ('resena', 'foto', 'lugar')),
  objetivo_id   uuid not null,
  usuario_id    uuid references public.perfiles (id) on delete set null,
  motivo        text not null check (motivo in ('ofensivo', 'difamatorio', 'spam', 'falso', 'datos_personales', 'otro')),
  detalle       text check (char_length(detalle) <= 300),
  estado        text not null default 'abierto' check (estado in ('abierto', 'resuelto', 'descartado')),
  nota_admin    text check (char_length(nota_admin) <= 500),
  revisado_por  uuid references public.perfiles (id) on delete set null,
  revisado_en   timestamptz,
  creado_en     timestamptz not null default now(),
  constraint reportes_uno_por_persona unique (usuario_id, tipo, objetivo_id)
);

create index if not exists reportes_abiertos_idx on public.reportes (creado_en) where estado = 'abierto';
create index if not exists reportes_objetivo_idx on public.reportes (tipo, objetivo_id);

alter table public.reportes enable row level security;

drop policy if exists "reportes: crea el suyo" on public.reportes;
create policy "reportes: crea el suyo"
  on public.reportes for insert
  to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'abierto');

drop policy if exists "reportes: ve los suyos, admin todos" on public.reportes;
create policy "reportes: ve los suyos, admin todos"
  on public.reportes for select
  to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "reportes: admin resuelve" on public.reportes;
create policy "reportes: admin resuelve"
  on public.reportes for update
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke all on public.reportes from anon, authenticated;
grant select, insert, update on public.reportes to authenticated;
grant all on public.reportes to service_role;

-- Valida el reporte antes de guardarlo: el contenido tiene que existir y quien
-- reporta no puede dejar campos de moderación cargados.
create or replace function public.validar_reporte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existe boolean;
begin
  if new.tipo = 'resena' then
    select exists (select 1 from public.resenas where id = new.objetivo_id and estado = 'publicada') into v_existe;
  elsif new.tipo = 'foto' then
    select exists (select 1 from public.fotos where id = new.objetivo_id and estado = 'aprobado') into v_existe;
  else
    select exists (select 1 from public.lugares where id = new.objetivo_id and estado = 'aprobado') into v_existe;
  end if;

  if not v_existe then
    raise exception 'Lo que querés reportar no existe o ya no está publicado.' using errcode = 'P0002';
  end if;

  if public.es_rol_cliente() and not public.es_admin() then
    new.nota_admin := null;
    new.revisado_por := null;
    new.revisado_en := null;
  end if;
  return new;
end;
$$;

drop trigger if exists reportes_validar on public.reportes;
create trigger reportes_validar
  before insert on public.reportes
  for each row execute function public.validar_reporte();

-- N personas distintas reportan una reseña => se oculta preventivamente (reversible por admin).
create or replace function public.autoocultar_por_reportes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max  integer;
  v_n    integer;
begin
  if new.tipo = 'resena' then
    select reportes_para_ocultar into v_max from public.ajustes_resenas where id = 1;
    select count(distinct usuario_id) into v_n
      from public.reportes
     where tipo = 'resena' and objetivo_id = new.objetivo_id and estado = 'abierto';

    if v_n >= v_max then
      update public.resenas
         set estado = 'oculta',
             motivo_rechazo = 'Ocultada automáticamente por reportes, a la espera de revisión.'
       where id = new.objetivo_id and estado = 'publicada';
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists reportes_autoocultar on public.reportes;
create trigger reportes_autoocultar
  after insert on public.reportes
  for each row execute function public.autoocultar_por_reportes();

-- -----------------------------------------------------------------------------
-- Permisos de ejecución: las funciones de trigger no las llama ningún cliente.
-- -----------------------------------------------------------------------------
revoke execute on function public.proteger_resena()          from public, anon, authenticated;
revoke execute on function public.recalcular_valoracion()    from public, anon, authenticated;
revoke execute on function public.validar_reporte()          from public, anon, authenticated;
revoke execute on function public.autoocultar_por_reportes() from public, anon, authenticated;
grant  execute on function public.proteger_resena()          to service_role;
grant  execute on function public.recalcular_valoracion()    to service_role;
grant  execute on function public.validar_reporte()          to service_role;
grant  execute on function public.autoocultar_por_reportes() to service_role;
