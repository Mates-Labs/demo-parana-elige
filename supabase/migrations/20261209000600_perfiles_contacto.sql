-- =============================================================================
-- Paraná Elige · Migración 6: permisos del Data API, perfiles, contacto, fotos
-- -----------------------------------------------------------------------------
-- 0) GRANTs explícitos de TODO lo que ya existe (migraciones 1 a 5). En los
--    proyectos nuevos de Supabase las tablas de `public` ya no quedan expuestas
--    al Data API por defecto: cada tabla/vista/función necesita sus GRANT.
--    La seguridad real sigue siendo la RLS (migración 3); el GRANT solo abre la puerta.
-- 1) Perfiles: consentimiento de Términos, mayoría de edad y baneo.
-- 2) Lugares: contacto, rubro, etiquetas, origen y verificación.
-- 3) horarios_lugar y lugar_responsables.
-- 4) Fotos: origen y huella SHA-256.
-- 5) Antifraude: captcha condicional, cuentas nuevas, baneo en emitir_voto().
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0) Permisos base del Data API
-- Primero se limpia lo que Supabase haya dado por defecto y luego se da lo justo.
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from anon, authenticated;

-- Lectura pública (la RLS filtra a lo aprobado / activo).
grant select on
  public.secciones, public.categorias, public.temporadas,
  public.lugares, public.lugar_categorias, public.fotos,
  public.conteo_votos, public.ranking, public.totales_categoria
to anon, authenticated;

-- Cada persona su perfil (la RLS + el trigger protegen rol y baneo).
grant select, update on public.perfiles to authenticated;

-- Escritura de personas logueadas y de admins (la RLS decide quién puede qué).
grant insert, update, delete on public.lugares, public.lugar_categorias, public.fotos to authenticated;
grant insert, update, delete on public.secciones, public.categorias, public.temporadas to authenticated;

-- Votos: solo lectura de lo propio / admin. Se escribe únicamente con emitir_voto().
grant select on public.votos, public.votos_historial to authenticated;

-- Alertas y ajustes del antifraude: solo admin (la RLS lo exige).
grant select, update on public.alertas_votos, public.ajustes_antifraude to authenticated;

-- limites_tasa: sin acceso para anon ni authenticated.

-- El servidor (clave secreta) puede todo; lo que no deba lo limita cada función.
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Las políticas RLS y los triggers llaman a estas dos funciones con los permisos de quien consulta.
grant execute on function public.es_admin()       to anon, authenticated, service_role;
grant execute on function public.es_rol_cliente() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 1) Perfiles: consentimiento, edad y baneo
-- -----------------------------------------------------------------------------
alter table public.perfiles
  add column if not exists terminos_aceptados_en  timestamptz,
  add column if not exists terminos_version       text check (char_length(terminos_version) <= 20),
  add column if not exists mayor_18_confirmado_en timestamptz,
  add column if not exists baneado_en             timestamptz,
  add column if not exists baneado_motivo         text check (char_length(baneado_motivo) <= 300);

-- Nadie se auto-asciende a admin ni se desbanea: solo un admin, el servidor o el editor SQL.
create or replace function public.proteger_rol_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.es_rol_cliente() and not public.es_admin() then
    if new.rol is distinct from old.rol then
      raise exception 'No tenés permiso para cambiar el rol.' using errcode = '42501';
    end if;
    if new.baneado_en is distinct from old.baneado_en
       or new.baneado_motivo is distinct from old.baneado_motivo then
      raise exception 'No tenés permiso para cambiar el estado de la cuenta.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2) Lugares: contacto, rubro, etiquetas, procedencia y verificación
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'public' and t.typname = 'origen_lugar') then
    -- relevamiento: lista propia del equipo; osm: cargados con datos de OpenStreetMap (ODbL);
    -- propuesta: la sugirió una persona; admin: la cargó un admin.
    create type public.origen_lugar as enum ('relevamiento', 'osm', 'propuesta', 'admin');
  end if;
end;
$$;

alter table public.lugares
  add column if not exists rubro         text check (char_length(rubro) <= 60),
  add column if not exists telefono      text check (telefono ~ '^\+?[0-9 ()-]{6,20}$'),
  add column if not exists web           text check (web ~ '^https?://' and char_length(web) <= 200),
  add column if not exists horario_nota  text check (char_length(horario_nota) <= 200),
  add column if not exists etiquetas     text[] not null default '{}'
    check (
      cardinality(etiquetas) <= 8
      and etiquetas <@ array['Ideal en pareja', 'Con amigos', 'Con chicos', 'Al aire libre',
                             'Precio accesible', 'Abre tarde', 'Vista al río', 'Acepta mascotas']
    ),
  add column if not exists origen        public.origen_lugar not null default 'propuesta',
  add column if not exists osm_id        text check (char_length(osm_id) <= 40),
  add column if not exists verificado_en timestamptz;

create index if not exists lugares_origen_idx on public.lugares (origen);

-- Campos de sistema: una persona común no puede darse origen, verificación ni osm_id.
create or replace function public.proteger_campos_sistema_lugar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.origen <> 'propuesta' or new.verificado_en is not null or new.osm_id is not null then
      raise exception 'Campo reservado para admins.' using errcode = '42501';
    end if;
  elsif new.origen is distinct from old.origen
     or new.verificado_en is distinct from old.verificado_en
     or new.osm_id is distinct from old.osm_id then
    raise exception 'Campo reservado para admins.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists lugares_proteger_campos_sistema on public.lugares;
create trigger lugares_proteger_campos_sistema
  before insert or update on public.lugares
  for each row execute function public.proteger_campos_sistema_lugar();

-- -----------------------------------------------------------------------------
-- 3a) Horarios (varios tramos por día; 0 = domingo; cierra < abre = pasa medianoche)
-- -----------------------------------------------------------------------------
create table if not exists public.horarios_lugar (
  id        uuid primary key default gen_random_uuid(),
  lugar_id  uuid not null references public.lugares (id) on delete cascade,
  dia       smallint not null check (dia between 0 and 6),
  abre      time not null,
  cierra    time not null,
  constraint horarios_tramo_valido check (abre <> cierra),
  constraint horarios_sin_repetidos unique (lugar_id, dia, abre, cierra)
);

create index if not exists horarios_lugar_idx on public.horarios_lugar (lugar_id, dia);

alter table public.horarios_lugar enable row level security;

drop policy if exists "horarios: lectura pública de lugares aprobados" on public.horarios_lugar;
create policy "horarios: lectura pública de lugares aprobados"
  on public.horarios_lugar for select
  to anon, authenticated
  using (
    exists (select 1 from public.lugares l where l.id = lugar_id and l.estado = 'aprobado')
    or (select public.es_admin())
  );

drop policy if exists "horarios: admin gestiona" on public.horarios_lugar;
create policy "horarios: admin gestiona"
  on public.horarios_lugar for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));
-- Dueños y proponentes escriben horarios desde una Server Action (clave secreta) tras validar el permiso.

revoke all on public.horarios_lugar from anon, authenticated;
grant select on public.horarios_lugar to anon, authenticated;
grant insert, update, delete on public.horarios_lugar to authenticated;
grant all on public.horarios_lugar to service_role;

-- -----------------------------------------------------------------------------
-- 3b) Responsables de la ficha (dueños verificados)
-- -----------------------------------------------------------------------------
create table if not exists public.lugar_responsables (
  lugar_id      uuid not null references public.lugares (id) on delete cascade,
  usuario_id    uuid not null references public.perfiles (id) on delete cascade,
  rol           text not null default 'duenio' check (rol in ('duenio', 'encargado')),
  aprobado_por  uuid references public.perfiles (id) on delete set null,
  creado_en     timestamptz not null default now(),
  primary key (lugar_id, usuario_id)
);

create index if not exists lugar_responsables_usuario_idx on public.lugar_responsables (usuario_id);

alter table public.lugar_responsables enable row level security;

drop policy if exists "responsables: cada uno ve los suyos, el admin todos" on public.lugar_responsables;
create policy "responsables: cada uno ve los suyos, el admin todos"
  on public.lugar_responsables for select
  to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

drop policy if exists "responsables: admin gestiona" on public.lugar_responsables;
create policy "responsables: admin gestiona"
  on public.lugar_responsables for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke all on public.lugar_responsables from anon, authenticated;
grant select, insert, update, delete on public.lugar_responsables to authenticated;
grant all on public.lugar_responsables to service_role;

-- -----------------------------------------------------------------------------
-- 4) Fotos: origen y huella para detectar duplicados
-- -----------------------------------------------------------------------------
alter table public.fotos
  add column if not exists origen text not null default 'usuario'
    check (origen in ('usuario', 'duenio', 'admin', 'licencia_libre')),
  add column if not exists sha256 text check (sha256 ~ '^[0-9a-f]{64}$');

create unique index if not exists fotos_sin_duplicados
  on public.fotos (lugar_id, sha256)
  where sha256 is not null and estado <> 'rechazado';

-- Una persona común solo sube fotos de origen "usuario".
create or replace function public.proteger_campos_sistema_foto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.origen <> 'usuario' then
      raise exception 'Campo reservado para admins.' using errcode = '42501';
    end if;
  elsif new.origen is distinct from old.origen then
    raise exception 'Campo reservado para admins.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists fotos_proteger_campos_sistema on public.fotos;
create trigger fotos_proteger_campos_sistema
  before insert or update on public.fotos
  for each row execute function public.proteger_campos_sistema_foto();

-- -----------------------------------------------------------------------------
-- 5) Antifraude: captcha condicional y alerta de cuentas nuevas
-- -----------------------------------------------------------------------------
alter table public.ajustes_antifraude
  add column if not exists exigir_captcha_voto   boolean not null default false,
  add column if not exists cuenta_nueva_horas    integer not null default 24 check (cuenta_nueva_horas >= 1),
  add column if not exists cuentas_nuevas_umbral integer not null default 10 check (cuentas_nuevas_umbral >= 1);

alter table public.alertas_votos drop constraint if exists alertas_votos_tipo_check;
alter table public.alertas_votos
  add constraint alertas_votos_tipo_check
  check (tipo in ('pico_lugar', 'ip_repetida', 'cuentas_nuevas'));

-- Alerta "cuentas nuevas": muchos votos al mismo lugar de cuentas recién creadas.
create or replace function public.detectar_cuentas_nuevas(
  p_temporada_id  uuid,
  p_categoria_id  uuid,
  p_lugar_id      uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ajustes   public.ajustes_antifraude%rowtype;
  v_desde     timestamptz;
  v_cantidad  integer;
  v_alerta    uuid;
begin
  select * into v_ajustes from public.ajustes_antifraude where id = 1;
  v_desde := now() - make_interval(mins => v_ajustes.pico_minutos);

  select count(distinct h.usuario_id) into v_cantidad
    from public.votos_historial h
    join public.perfiles p on p.id = h.usuario_id
   where h.lugar_id = p_lugar_id
     and h.categoria_id = p_categoria_id
     and h.temporada_id = p_temporada_id
     and h.creado_en >= v_desde
     and p.creado_en > h.creado_en - make_interval(hours => v_ajustes.cuenta_nueva_horas);

  if v_cantidad >= v_ajustes.cuentas_nuevas_umbral then
    select id into v_alerta
      from public.alertas_votos
     where tipo = 'cuentas_nuevas'
       and estado = 'abierta'
       and lugar_id = p_lugar_id
       and categoria_id = p_categoria_id
       and temporada_id = p_temporada_id
       and ventana_hasta >= v_desde
     order by creado_en desc
     limit 1;

    if v_alerta is null then
      insert into public.alertas_votos
        (tipo, temporada_id, categoria_id, lugar_id, cantidad, ventana_desde, ventana_hasta, detalle)
      values
        ('cuentas_nuevas', p_temporada_id, p_categoria_id, p_lugar_id, v_cantidad, v_desde, now(),
         jsonb_build_object('minutos', v_ajustes.pico_minutos,
                            'umbral', v_ajustes.cuentas_nuevas_umbral,
                            'horas', v_ajustes.cuenta_nueva_horas));
    else
      update public.alertas_votos
         set cantidad = greatest(cantidad, v_cantidad),
             ventana_hasta = now()
       where id = v_alerta;
    end if;
  end if;
end;
$$;

revoke execute on function public.detectar_cuentas_nuevas(uuid, uuid, uuid) from public, anon, authenticated;
grant  execute on function public.detectar_cuentas_nuevas(uuid, uuid, uuid) to service_role;

-- emitir_voto(): igual que en la migración 2, más (a) rechazo de cuentas baneadas
-- y (b) detección de cuentas nuevas. Devuelve además 'baneado' en "resultado".
create or replace function public.emitir_voto(
  p_usuario_id    uuid,
  p_categoria_id  uuid,
  p_lugar_id      uuid,
  p_ip_hash       text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ajustes    public.ajustes_antifraude%rowtype;
  v_temporada  uuid;
  v_voto       public.votos%rowtype;
  v_accion     text;
begin
  select * into v_ajustes from public.ajustes_antifraude where id = 1;

  -- 0) Cuentas baneadas: no votan.
  if exists (select 1 from public.perfiles where id = p_usuario_id and baneado_en is not null) then
    return jsonb_build_object('resultado', 'baneado');
  end if;

  -- 1) Rate limit por cuenta y por IP (el contador se guarda aunque se rechace).
  if not public.consumir_limite('voto:usuario:' || p_usuario_id, v_ajustes.votos_por_minuto_usuario, interval '1 minute') then
    return jsonb_build_object('resultado', 'limite');
  end if;
  if p_ip_hash is not null
     and not public.consumir_limite('voto:ip:' || p_ip_hash, v_ajustes.votos_por_10min_ip, interval '10 minutes') then
    return jsonb_build_object('resultado', 'limite');
  end if;

  -- 2) Validaciones
  select id into v_temporada
    from public.temporadas
   where activa
     and (inicia_en is null or inicia_en <= now())
     and (termina_en is null or termina_en > now());
  if v_temporada is null then
    return jsonb_build_object('resultado', 'sin_temporada');
  end if;

  if not exists (select 1 from public.categorias where id = p_categoria_id and activa) then
    return jsonb_build_object('resultado', 'categoria_inactiva');
  end if;

  if not exists (
    select 1
      from public.lugar_categorias lc
      join public.lugares l on l.id = lc.lugar_id
     where lc.lugar_id = p_lugar_id
       and lc.categoria_id = p_categoria_id
       and lc.estado = 'aprobado'
       and l.estado = 'aprobado'
  ) then
    return jsonb_build_object('resultado', 'lugar_invalido');
  end if;

  -- 3) Crear o cambiar el voto. FOR UPDATE evita carreras entre dos clics seguidos.
  select * into v_voto
    from public.votos
   where usuario_id = p_usuario_id
     and categoria_id = p_categoria_id
     and temporada_id = v_temporada
     for update;

  if found then
    if v_voto.lugar_id = p_lugar_id then
      return jsonb_build_object('resultado', 'sin_cambios', 'voto_id', v_voto.id);
    end if;

    update public.votos
       set lugar_id = p_lugar_id, ip_hash = p_ip_hash
     where id = v_voto.id;
    v_accion := 'cambio';
  else
    begin
      insert into public.votos (usuario_id, temporada_id, categoria_id, lugar_id, ip_hash)
      values (p_usuario_id, v_temporada, p_categoria_id, p_lugar_id, p_ip_hash)
      returning * into v_voto;
      v_accion := 'nuevo';
    exception when unique_violation then
      return jsonb_build_object('resultado', 'sin_cambios');
    end;
  end if;

  -- 4) Historial y detección de anomalías
  insert into public.votos_historial
    (voto_id, usuario_id, temporada_id, categoria_id, lugar_id, lugar_anterior_id, accion, ip_hash)
  values
    (v_voto.id, p_usuario_id, v_temporada, p_categoria_id, p_lugar_id,
     case when v_accion = 'cambio' then v_voto.lugar_id end, v_accion, p_ip_hash);

  perform public.detectar_anomalias(v_temporada, p_categoria_id, p_lugar_id, p_ip_hash);
  perform public.detectar_cuentas_nuevas(v_temporada, p_categoria_id, p_lugar_id);

  return jsonb_build_object(
    'resultado', v_accion,
    'voto_id', v_voto.id,
    'lugar_anterior_id', case when v_accion = 'cambio' then v_voto.lugar_id end
  );
end;
$$;

revoke execute on function public.emitir_voto(uuid, uuid, uuid, text) from public, anon, authenticated;
grant  execute on function public.emitir_voto(uuid, uuid, uuid, text) to service_role;

-- anular_votos_alerta(): igual que en la migración 2, pero una alerta de
-- "cuentas nuevas" solo anula los votos de cuentas que eran nuevas al votar
-- (no los de gente con cuenta vieja que votó al mismo lugar en esa ventana).
create or replace function public.anular_votos_alerta(p_alerta_id uuid, p_nota text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alerta    public.alertas_votos%rowtype;
  v_anulados  integer;
  v_horas     integer;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede anular votos.' using errcode = '42501';
  end if;

  select * into v_alerta from public.alertas_votos where id = p_alerta_id for update;
  if not found then
    raise exception 'La alerta no existe.' using errcode = 'P0002';
  end if;

  v_horas := coalesce((v_alerta.detalle ->> 'horas')::integer, 24);

  update public.votos v
     set anulado = true,
         anulado_motivo = 'Alerta ' || v_alerta.tipo || ' ' || v_alerta.id
   where not v.anulado
     and v.categoria_id = v_alerta.categoria_id
     and v.temporada_id = v_alerta.temporada_id
     and (v_alerta.lugar_id is null or v.lugar_id = v_alerta.lugar_id)
     and v.id in (
       select h.voto_id
         from public.votos_historial h
        where h.categoria_id = v_alerta.categoria_id
          and h.temporada_id = v_alerta.temporada_id
          and h.creado_en between v_alerta.ventana_desde and v_alerta.ventana_hasta
          and (v_alerta.lugar_id is null or h.lugar_id = v_alerta.lugar_id)
          and (v_alerta.ip_hash is null or h.ip_hash = v_alerta.ip_hash)
          and (
            v_alerta.tipo <> 'cuentas_nuevas'
            or exists (
              select 1 from public.perfiles p
               where p.id = h.usuario_id
                 and p.creado_en > h.creado_en - make_interval(hours => v_horas)
            )
          )
     );
  get diagnostics v_anulados = row_count;

  update public.alertas_votos
     set estado = 'revisada',
         nota = coalesce(p_nota, nota),
         detalle = detalle || jsonb_build_object('votos_anulados', v_anulados),
         revisado_por = auth.uid(),
         revisado_en = now()
   where id = p_alerta_id;

  return v_anulados;
end;
$$;

revoke execute on function public.anular_votos_alerta(uuid, text) from public, anon;
grant  execute on function public.anular_votos_alerta(uuid, text) to authenticated, service_role;
