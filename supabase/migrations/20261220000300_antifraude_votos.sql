-- =============================================================================
-- Paraná Elige · Migración 21: antifraude de votos con anulación reversible
-- -----------------------------------------------------------------------------
-- Fase 3 · T6 (primera mitad). Requiere las migraciones 1 a 20.
--
-- Principio: lo sospechoso va a REVISIÓN y decide una persona. Ningún voto se anula solo.
--
-- • Anulación reversible: cada anulación es un "lote" (anulaciones_votos) con motivo, autor y
--   fecha. Restaurar un lote (o votos sueltos de un lote) devuelve los votos al ranking.
-- • Cola de revisión: se suman alertas "cambios_repetidos" y "ritmo_imposible" (por cuenta) a las de
--   pico, IP repetida y cuentas nuevas. Las señales de cada voto se calculan al abrir la alerta
--   (obtener_votos_alerta) y no se guardan.
-- • Cierre del agujero de perfiles: creado_en e id eran editables por la propia persona (grant de
--   update de tabla + trigger que no los cubría): se podía "envejecer" la cuenta para saltear los
--   controles de antigüedad. Ahora creado_en/id son inmutables para toda sesión de cliente, las
--   fechas de aceptación de Términos solo pueden fijarse "a ahora" y el update queda limitado por
--   columna.
-- • votos.actualizado_en pasa a cambiar solo cuando cambia el lugar o la categoría (antes también
--   cambiaba al anular, restaurar o al borrar el hash de IP a los 90 días).
-- • Retención: el hash de IP de las alertas se borra a los 90 días, igual que el de los votos.
--
-- Se puede correr más de una vez (idempotente). Lo único que toca datos existentes es el
-- "backfill" de la sección 3: agrupa en lotes los votos ya anulados (no cambia ningún conteo).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0) Fecha de alta confiable de una cuenta: la más antigua entre el perfil y el acceso (Auth).
--    Así una cuenta cuyo "creado_en" ya hubiera sido adulterado no se ve más nueva ni más vieja de
--    lo que es en los controles. Solo la usan otras funciones del servidor.
-- -----------------------------------------------------------------------------
create or replace function public.cuenta_creada_en(p_usuario uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select least(p.creado_en, coalesce(u.created_at, p.creado_en))
    from public.perfiles p
    left join auth.users u on u.id = p.id
   where p.id = p_usuario;
$$;

revoke execute on function public.cuenta_creada_en(uuid) from public, anon, authenticated;
grant  execute on function public.cuenta_creada_en(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 1) Perfiles: creado_en e id inmutables; aceptación de Términos solo "a ahora"; update por columna
-- -----------------------------------------------------------------------------
create or replace function public.proteger_rol_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Para toda sesión de cliente (incluido un admin): la identidad y la fecha de alta no se tocan.
  if public.es_rol_cliente() then
    if new.id is distinct from old.id or new.creado_en is distinct from old.creado_en then
      raise exception 'No tenés permiso para cambiar la fecha de alta de la cuenta.' using errcode = '42501';
    end if;
  end if;

  if public.es_rol_cliente() and not public.es_admin() then
    if new.rol is distinct from old.rol then
      raise exception 'No tenés permiso para cambiar el rol.' using errcode = '42501';
    end if;
    if new.baneado_en is distinct from old.baneado_en
       or new.baneado_motivo is distinct from old.baneado_motivo
       or new.eliminacion_en is distinct from old.eliminacion_en then
      raise exception 'No tenés permiso para cambiar el estado de la cuenta.' using errcode = '42501';
    end if;

    -- Aceptar los Términos fija la fecha de "ahora": no se puede retroceder, adelantar ni borrar.
    if new.terminos_aceptados_en is distinct from old.terminos_aceptados_en then
      if new.terminos_aceptados_en is null
         or new.terminos_aceptados_en < now() - interval '10 minutes'
         or new.terminos_aceptados_en > now() + interval '5 minutes' then
        raise exception 'No tenés permiso para cambiar la fecha de aceptación de los Términos.' using errcode = '42501';
      end if;
    end if;
    if new.mayor_18_confirmado_en is distinct from old.mayor_18_confirmado_en then
      if new.mayor_18_confirmado_en is null
         or new.mayor_18_confirmado_en < now() - interval '10 minutes'
         or new.mayor_18_confirmado_en > now() + interval '5 minutes' then
        raise exception 'No tenés permiso para cambiar la fecha de confirmación de edad.' using errcode = '42501';
      end if;
    end if;
    if new.terminos_version is distinct from old.terminos_version
       and new.terminos_aceptados_en is not distinct from old.terminos_aceptados_en then
      raise exception 'No tenés permiso para cambiar la versión de los Términos aceptada.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Update por columna: lo que el cliente edita de verdad (nombre, avisos, aceptación de Términos) y
-- lo que edita un admin con su sesión (rol, suspensión). id, creado_en y eliminacion_en quedan afuera.
-- Se arma con las columnas que existan, para que no falle si falta una migración anterior.
do $$
declare
  v_columnas text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_columnas
    from information_schema.columns
   where table_schema = 'public'
     and table_name = 'perfiles'
     and column_name in ('nombre', 'avatar_url', 'rol', 'terminos_aceptados_en', 'terminos_version',
                         'mayor_18_confirmado_en', 'baneado_en', 'baneado_motivo', 'avisos_correo');
  execute 'revoke update on public.perfiles from authenticated';
  execute 'grant update (' || v_columnas || ') on public.perfiles to authenticated';
end;
$$;

-- -----------------------------------------------------------------------------
-- 2) votos: estado de anulación y "actualizado_en" que no se mueve por mantenimiento
-- -----------------------------------------------------------------------------
create table if not exists public.anulaciones_votos (
  id             uuid primary key default gen_random_uuid(),
  alerta_id      uuid references public.alertas_votos (id) on delete set null,
  motivo         text not null check (char_length(motivo) between 5 and 300),  -- solo lo ve un admin
  cantidad       integer not null check (cantidad >= 0),
  creado_por     uuid references public.perfiles (id) on delete set null,
  creado_en      timestamptz not null default now(),
  revertida_por  uuid references public.perfiles (id) on delete set null,
  revertida_en   timestamptz
);

comment on table public.anulaciones_votos is
  'Lotes de votos anulados por un admin. Reversibles: restaurar_anulacion() devuelve los votos al ranking.';

create index if not exists anulaciones_votos_alerta_idx on public.anulaciones_votos (alerta_id);
create index if not exists anulaciones_votos_fecha_idx on public.anulaciones_votos (creado_en desc);

alter table public.anulaciones_votos enable row level security;

drop policy if exists "anulaciones_votos: solo admin" on public.anulaciones_votos;
create policy "anulaciones_votos: solo admin"
  on public.anulaciones_votos for select
  to authenticated
  using ((select public.es_admin()));
-- Sin políticas de escritura: solo anular_votos() y restaurar_anulacion().

revoke all on public.anulaciones_votos from anon, authenticated;
grant select on public.anulaciones_votos to authenticated;
grant all on public.anulaciones_votos to service_role;

alter table public.votos
  add column if not exists anulado_en   timestamptz,
  add column if not exists anulacion_id uuid references public.anulaciones_votos (id) on delete set null;

create index if not exists votos_anulacion_idx on public.votos (anulacion_id) where anulacion_id is not null;

create or replace function public.votos_tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.lugar_id is distinct from old.lugar_id
     or new.categoria_id is distinct from old.categoria_id
     or new.temporada_id is distinct from old.temporada_id then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

drop trigger if exists votos_actualizado_en on public.votos;
create trigger votos_actualizado_en
  before update on public.votos
  for each row execute function public.votos_tocar_actualizado_en();

revoke execute on function public.votos_tocar_actualizado_en() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3) Backfill: los votos anulados con la versión anterior se agrupan en un lote por alerta.
--    No cambia ningún conteo (solo completa anulado_en y anulacion_id).
-- -----------------------------------------------------------------------------
do $$
declare
  r record;
  v_lote uuid;
begin
  for r in
    select substring(v.anulado_motivo from '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')::uuid as alerta_id,
           count(*)::integer as cantidad
      from public.votos v
     where v.anulado and v.anulacion_id is null and v.anulado_motivo like 'Alerta %'
     group by 1
  loop
    continue when r.alerta_id is null;
    select id into v_lote from public.anulaciones_votos where alerta_id = r.alerta_id order by creado_en limit 1;
    if v_lote is null then
      insert into public.anulaciones_votos (alerta_id, motivo, cantidad, creado_por, creado_en)
      select a.id, 'Anulación previa a la cola de revisión (alerta ' || a.tipo || ')', r.cantidad,
             a.revisado_por, coalesce(a.revisado_en, a.creado_en)
        from public.alertas_votos a
       where a.id = r.alerta_id
      returning id into v_lote;
    end if;
    continue when v_lote is null;   -- la alerta ya no existe: esos votos quedan anulados sin lote

    update public.votos v
       set anulacion_id = v_lote,
           anulado_en = coalesce(v.anulado_en, (select creado_en from public.anulaciones_votos where id = v_lote))
     where v.anulado and v.anulacion_id is null and v.anulado_motivo like '%' || r.alerta_id::text;
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4) Alertas: alertas por cuenta, umbrales ajustables, índice del historial
-- -----------------------------------------------------------------------------
alter table public.alertas_votos
  add column if not exists usuario_id uuid references public.perfiles (id) on delete set null;

-- Las alertas por cuenta no pertenecen a una categoría.
alter table public.alertas_votos alter column categoria_id drop not null;

alter table public.alertas_votos drop constraint if exists alertas_votos_tipo_check;
alter table public.alertas_votos
  add constraint alertas_votos_tipo_check
  check (tipo in ('pico_lugar', 'ip_repetida', 'cuentas_nuevas', 'cambios_repetidos', 'ritmo_imposible'));

create index if not exists alertas_votos_usuario_idx on public.alertas_votos (usuario_id, tipo) where usuario_id is not null;

alter table public.ajustes_antifraude
  add column if not exists revision_puntos      integer not null default 4  check (revision_puntos >= 1),   -- votos preseleccionados al revisar
  add column if not exists voto_inmediato_min   integer not null default 10 check (voto_inmediato_min >= 1), -- votó antes de N minutos de crear la cuenta
  add column if not exists ip_cuentas_lugar     integer not null default 3  check (ip_cuentas_lugar >= 2),   -- N cuentas, misma IP, mismo lugar
  add column if not exists ip_lugar_horas       integer not null default 24 check (ip_lugar_horas >= 1),
  add column if not exists cambios_umbral       integer not null default 5  check (cambios_umbral >= 2),    -- N cambios de voto de una cuenta
  add column if not exists cambios_horas        integer not null default 24 check (cambios_horas >= 1),
  add column if not exists ritmo_votos          integer not null default 12 check (ritmo_votos >= 2),        -- N votos de una cuenta en ritmo_segundos
  add column if not exists ritmo_segundos       integer not null default 60 check (ritmo_segundos >= 5);

create index if not exists votos_historial_usuario_idx on public.votos_historial (usuario_id, creado_en);

-- -----------------------------------------------------------------------------
-- 5) Detección
-- -----------------------------------------------------------------------------
-- "cuentas_nuevas": igual que en la migración 6, pero con la fecha de alta confiable.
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
   where h.lugar_id = p_lugar_id
     and h.categoria_id = p_categoria_id
     and h.temporada_id = p_temporada_id
     and h.creado_en >= v_desde
     and public.cuenta_creada_en(h.usuario_id) > h.creado_en - make_interval(hours => v_ajustes.cuenta_nueva_horas);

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

-- Alertas por cuenta: muchos cambios de voto en el día, o un ritmo que una persona no sostiene.
create or replace function public.detectar_conducta_cuenta(
  p_temporada_id  uuid,
  p_usuario_id    uuid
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

  -- 1) Cambios repetidos
  v_desde := now() - make_interval(hours => v_ajustes.cambios_horas);
  select count(*) into v_cantidad
    from public.votos_historial
   where usuario_id = p_usuario_id
     and temporada_id = p_temporada_id
     and accion = 'cambio'
     and creado_en >= v_desde;

  if v_cantidad >= v_ajustes.cambios_umbral then
    select id into v_alerta
      from public.alertas_votos
     where tipo = 'cambios_repetidos' and estado = 'abierta'
       and usuario_id = p_usuario_id and temporada_id = p_temporada_id
       and ventana_hasta >= v_desde
     order by creado_en desc
     limit 1;

    if v_alerta is null then
      insert into public.alertas_votos
        (tipo, temporada_id, usuario_id, cantidad, ventana_desde, ventana_hasta, detalle)
      values
        ('cambios_repetidos', p_temporada_id, p_usuario_id, v_cantidad, v_desde, now(),
         jsonb_build_object('horas', v_ajustes.cambios_horas, 'umbral', v_ajustes.cambios_umbral));
    else
      update public.alertas_votos
         set cantidad = greatest(cantidad, v_cantidad), ventana_hasta = now()
       where id = v_alerta;
    end if;
  end if;

  -- 2) Ritmo imposible
  v_desde := now() - make_interval(secs => v_ajustes.ritmo_segundos);
  select count(*) into v_cantidad
    from public.votos_historial
   where usuario_id = p_usuario_id
     and temporada_id = p_temporada_id
     and creado_en >= v_desde;

  if v_cantidad >= v_ajustes.ritmo_votos then
    v_alerta := null;
    select id into v_alerta
      from public.alertas_votos
     where tipo = 'ritmo_imposible' and estado = 'abierta'
       and usuario_id = p_usuario_id and temporada_id = p_temporada_id
       and ventana_hasta >= now() - interval '10 minutes'
     order by creado_en desc
     limit 1;

    if v_alerta is null then
      insert into public.alertas_votos
        (tipo, temporada_id, usuario_id, cantidad, ventana_desde, ventana_hasta, detalle)
      values
        ('ritmo_imposible', p_temporada_id, p_usuario_id, v_cantidad, v_desde, now(),
         jsonb_build_object('segundos', v_ajustes.ritmo_segundos, 'umbral', v_ajustes.ritmo_votos));
    else
      update public.alertas_votos
         set cantidad = greatest(cantidad, v_cantidad), ventana_hasta = now()
       where id = v_alerta;
    end if;
  end if;
end;
$$;

revoke execute on function public.detectar_conducta_cuenta(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.detectar_conducta_cuenta(uuid, uuid) to service_role;

-- emitir_voto(): cuerpo de la migración 6 + detección por cuenta. Si la detección falla, el voto sigue.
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
  --    Un voto anulado sigue anulado aunque se cambie de lugar (no se toca "anulado").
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

  begin
    perform public.detectar_conducta_cuenta(v_temporada, p_usuario_id);
  exception when others then
    -- El voto manda: una falla de la detección por cuenta no lo deshace.
    raise warning 'detectar_conducta_cuenta falló: %', sqlerrm;
  end;

  return jsonb_build_object(
    'resultado', v_accion,
    'voto_id', v_voto.id,
    'lugar_anterior_id', case when v_accion = 'cambio' then v_voto.lugar_id end
  );
end;
$$;

revoke execute on function public.emitir_voto(uuid, uuid, uuid, text) from public, anon, authenticated;
grant  execute on function public.emitir_voto(uuid, uuid, uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- 6) Qué votos abarca una alerta (uso interno) y revisión con señales (admin)
-- -----------------------------------------------------------------------------
create or replace function public.votos_de_alerta(p_alerta uuid)
returns table (o_voto uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_alerta  public.alertas_votos%rowtype;
  v_horas   integer;
begin
  select * into v_alerta from public.alertas_votos where id = p_alerta;
  if not found then
    return;
  end if;
  v_horas := coalesce((v_alerta.detalle ->> 'horas')::integer,
                      (select cuenta_nueva_horas from public.ajustes_antifraude where id = 1), 24);

  return query
  select distinct h.voto_id
    from public.votos_historial h
    join public.votos v on v.id = h.voto_id
   where h.temporada_id = v_alerta.temporada_id
     and h.creado_en between v_alerta.ventana_desde and v_alerta.ventana_hasta
     and (v_alerta.categoria_id is null or h.categoria_id = v_alerta.categoria_id)
     and (v_alerta.lugar_id is null or (h.lugar_id = v_alerta.lugar_id and v.lugar_id = v_alerta.lugar_id))
     -- Cada tipo exige su dato clave: si ya se borró (retención de 90 días), la alerta no abarca nada.
     and case v_alerta.tipo
           when 'ip_repetida' then v_alerta.ip_hash is not null and h.ip_hash = v_alerta.ip_hash
           when 'cambios_repetidos' then v_alerta.usuario_id is not null and h.usuario_id = v_alerta.usuario_id
           when 'ritmo_imposible' then v_alerta.usuario_id is not null and h.usuario_id = v_alerta.usuario_id
           else v_alerta.lugar_id is not null
         end
     and (v_alerta.tipo <> 'cuentas_nuevas'
          or public.cuenta_creada_en(h.usuario_id) > h.creado_en - make_interval(hours => v_horas));
end;
$$;

revoke execute on function public.votos_de_alerta(uuid) from public, anon, authenticated;
grant  execute on function public.votos_de_alerta(uuid) to service_role;

-- Votos de una alerta con sus señales. Alias "Cuenta N" (nunca el id ni el correo). Tope: 200.
--   cuenta_nueva ... cuenta con menos de cuenta_nueva_horas al votar ........ 2 puntos
--   voto_inmediato . votó antes de voto_inmediato_min minutos de crear la cuenta 2
--   ip_compartida .. misma IP (hash) con ip_cuentas_lugar o más cuentas al mismo lugar en ip_lugar_horas 2
--   ritmo_rapido ... ritmo_votos o más votos de la cuenta en ritmo_segundos ... 2
--   solo_este_lugar  la cuenta tiene 2 o más votos y todos son a este lugar ... 1
-- "sugerido" = puntos >= revision_puntos. La señal "con_cupon" (informativa, 0 puntos) la agrega el servidor.
create or replace function public.obtener_votos_alerta(p_alerta uuid)
returns table (
  voto_id            uuid,
  alias              text,
  puntos             integer,
  senales            text[],
  votado_en          timestamptz,
  anulado            boolean,
  anulacion_id       uuid,
  lugar_id           uuid,
  categoria_id       uuid,
  edad_cuenta_horas  integer,
  sugerido           boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_aj public.ajustes_antifraude%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede revisar votos.' using errcode = '42501';
  end if;
  select * into v_aj from public.ajustes_antifraude where id = 1;

  return query
  with sel as (
    select v.id as vid, v.usuario_id as uid, v.lugar_id as lid, v.categoria_id as cid, v.temporada_id as tid,
           v.anulado as anu, v.anulacion_id as aid, v.actualizado_en as t, v.ip_hash as ip,
           public.cuenta_creada_en(v.usuario_id) as creada
      from public.votos v
     where v.id in (select o_voto from public.votos_de_alerta(p_alerta))
  ), calc as (
    select s.*,
      (s.t - s.creada < make_interval(hours => v_aj.cuenta_nueva_horas)) as f_nueva,
      (s.t - s.creada < make_interval(mins => v_aj.voto_inmediato_min))  as f_inmediato,
      (s.ip is not null and (
         select count(distinct h.usuario_id)
           from public.votos_historial h
          where h.ip_hash = s.ip
            and h.lugar_id = s.lid
            and h.creado_en between s.t - make_interval(hours => v_aj.ip_lugar_horas)
                                and s.t + make_interval(hours => v_aj.ip_lugar_horas)
       ) >= v_aj.ip_cuentas_lugar) as f_ip,
      (select count(*) >= 2 and count(distinct v2.lugar_id) = 1
         from public.votos v2
        where v2.usuario_id = s.uid and v2.temporada_id = s.tid) as f_solo,
      ((select count(*)
          from public.votos_historial h2
         where h2.usuario_id = s.uid
           and h2.creado_en between s.t - make_interval(secs => v_aj.ritmo_segundos) and s.t
       ) >= v_aj.ritmo_votos) as f_ritmo
      from sel s
  ), pts as (
    select c.*,
      (case when c.f_nueva then 2 else 0 end + case when c.f_inmediato then 2 else 0 end
       + case when c.f_ip then 2 else 0 end + case when c.f_ritmo then 2 else 0 end
       + case when c.f_solo then 1 else 0 end) as p,
      dense_rank() over (order by c.uid) as n
      from calc c
  )
  select x.vid, 'Cuenta ' || x.n, x.p,
         array_remove(array[
           case when x.f_nueva then 'cuenta_nueva' end,
           case when x.f_inmediato then 'voto_inmediato' end,
           case when x.f_ip then 'ip_compartida' end,
           case when x.f_ritmo then 'ritmo_rapido' end,
           case when x.f_solo then 'solo_este_lugar' end
         ], null),
         x.t, x.anu, x.aid, x.lid, x.cid,
         greatest(floor(extract(epoch from (x.t - x.creada)) / 3600), 0)::integer,
         x.p >= v_aj.revision_puntos
    from pts x
   order by x.p desc, x.t desc
   limit 200;
end;
$$;

revoke execute on function public.obtener_votos_alerta(uuid) from public, anon;
grant  execute on function public.obtener_votos_alerta(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7) Anular y restaurar (admin; auditan en la misma transacción)
-- -----------------------------------------------------------------------------
create or replace function public.anular_votos(p_alerta uuid, p_votos uuid[], p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alerta   public.alertas_votos%rowtype;
  v_motivo   text := btrim(coalesce(p_motivo, ''));
  v_ids      uuid[];
  v_lote     uuid;
  v_anulados integer;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede anular votos.' using errcode = '42501';
  end if;
  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'El motivo tiene que tener entre 5 y 300 caracteres.' using errcode = '22023';
  end if;
  if p_votos is null or cardinality(p_votos) = 0 or cardinality(p_votos) > 500 then
    raise exception 'Elegí entre 1 y 500 votos.' using errcode = '22023';
  end if;

  select * into v_alerta from public.alertas_votos where id = p_alerta for update;
  if not found then
    raise exception 'La alerta no existe.' using errcode = 'P0002';
  end if;

  -- Todos los votos elegidos tienen que pertenecer a la alerta.
  if exists (
    select 1 from unnest(p_votos) as e(id)
     where e.id not in (select o_voto from public.votos_de_alerta(p_alerta))
  ) then
    raise exception 'Hay votos que no pertenecen a esta alerta.' using errcode = '22023';
  end if;

  select coalesce(array_agg(v.id), '{}'::uuid[]) into v_ids
    from public.votos v
   where v.id = any (p_votos) and not v.anulado;

  if cardinality(v_ids) = 0 then
    return jsonb_build_object('anulados', 0, 'lote', null);
  end if;

  insert into public.anulaciones_votos (alerta_id, motivo, cantidad, creado_por)
  values (p_alerta, v_motivo, cardinality(v_ids), auth.uid())
  returning id into v_lote;

  update public.votos
     set anulado = true,
         anulado_motivo = 'Revisión de actividad sospechosa',
         anulado_en = now(),
         anulacion_id = v_lote
   where id = any (v_ids) and not anulado;
  get diagnostics v_anulados = row_count;

  update public.anulaciones_votos set cantidad = v_anulados where id = v_lote;

  update public.alertas_votos
     set estado = 'revisada',
         detalle = detalle || jsonb_build_object(
           'votos_anulados', coalesce((detalle ->> 'votos_anulados')::integer, 0) + v_anulados),
         revisado_por = auth.uid(),
         revisado_en = now()
   where id = p_alerta;

  perform public.auditar('votos.anular', 'anulaciones_votos', v_lote,
    jsonb_build_object('alerta_id', p_alerta, 'tipo', v_alerta.tipo, 'cantidad', v_anulados, 'motivo', v_motivo));

  return jsonb_build_object('anulados', v_anulados, 'lote', v_lote);
end;
$$;

revoke execute on function public.anular_votos(uuid, uuid[], text) from public, anon;
grant  execute on function public.anular_votos(uuid, uuid[], text) to authenticated, service_role;

-- Restaura todo un lote, o solo los votos indicados. Idempotente: restaurar dos veces no hace nada.
create or replace function public.restaurar_anulacion(p_lote uuid, p_votos uuid[] default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lote        public.anulaciones_votos%rowtype;
  v_restaurados integer;
  v_completo    boolean;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede restaurar votos.' using errcode = '42501';
  end if;

  select * into v_lote from public.anulaciones_votos where id = p_lote for update;
  if not found then
    raise exception 'La anulación no existe.' using errcode = 'P0002';
  end if;

  update public.votos
     set anulado = false, anulado_motivo = null, anulado_en = null
   where anulacion_id = p_lote
     and anulado
     and (p_votos is null or id = any (p_votos));
  get diagnostics v_restaurados = row_count;

  v_completo := not exists (select 1 from public.votos where anulacion_id = p_lote and anulado);
  if v_completo and v_lote.revertida_en is null then
    update public.anulaciones_votos set revertida_por = auth.uid(), revertida_en = now() where id = p_lote;
  end if;

  if v_restaurados > 0 then
    perform public.auditar('votos.restaurar', 'anulaciones_votos', p_lote,
      jsonb_build_object('restaurados', v_restaurados, 'lote_completo', v_completo));
  end if;

  return jsonb_build_object('restaurados', v_restaurados, 'lote_completo', v_completo);
end;
$$;

revoke execute on function public.restaurar_anulacion(uuid, uuid[]) from public, anon;
grant  execute on function public.restaurar_anulacion(uuid, uuid[]) to authenticated, service_role;

-- anular_votos_alerta(): se mantiene la firma (la usa la pantalla actual). Ahora crea un lote reversible
-- con TODOS los votos de la alerta. El motivo es la nota (o un texto por defecto).
create or replace function public.anular_votos_alerta(p_alerta_id uuid, p_nota text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alerta   public.alertas_votos%rowtype;
  v_ids      uuid[];
  v_nota     text := btrim(coalesce(p_nota, ''));
  v_resp     jsonb;
  v_anulados integer := 0;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede anular votos.' using errcode = '42501';
  end if;

  select * into v_alerta from public.alertas_votos where id = p_alerta_id for update;
  if not found then
    raise exception 'La alerta no existe.' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(v.id), '{}'::uuid[]) into v_ids
    from public.votos v
   where not v.anulado and v.id in (select o_voto from public.votos_de_alerta(p_alerta_id));

  if cardinality(v_ids) > 0 then
    v_resp := public.anular_votos(
      p_alerta_id, v_ids,
      case when char_length(v_nota) >= 5 then left(v_nota, 300) else 'Anulación de la alerta ' || v_alerta.tipo end);
    v_anulados := (v_resp ->> 'anulados')::integer;
  end if;

  update public.alertas_votos
     set estado = 'revisada',
         nota = coalesce(nullif(v_nota, ''), nota),
         detalle = case when cardinality(v_ids) = 0
                        then detalle || jsonb_build_object('votos_anulados', 0) else detalle end,
         revisado_por = auth.uid(),
         revisado_en = now()
   where id = p_alerta_id;

  return v_anulados;
end;
$$;

revoke execute on function public.anular_votos_alerta(uuid, text) from public, anon;
grant  execute on function public.anular_votos_alerta(uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 8) Retención: hash de IP y referencias a la cuenta en las alertas
-- -----------------------------------------------------------------------------
create or replace function public.aplicar_retencion()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_votos        integer;
  v_historial    integer;
  v_resenas      integer;
  v_limites      integer;
  v_auditoria    integer;
  v_reportes     integer;
  v_rechazadas   integer;
  v_errores      integer;
  v_solicitudes  jsonb;
  v_avisos       integer;
  v_alertas_ip   integer;
  v_alertas_old  integer;
  v_cupones      integer := 0;
begin
  update public.votos
     set ip_hash = null
   where ip_hash is not null and creado_en < now() - interval '90 days';
  get diagnostics v_votos = row_count;

  update public.votos_historial
     set ip_hash = null
   where ip_hash is not null and creado_en < now() - interval '90 days';
  get diagnostics v_historial = row_count;

  update public.resenas_internas
     set ip_hash = null
   where ip_hash is not null and creado_en < now() - interval '90 days';
  get diagnostics v_resenas = row_count;

  -- Alertas: el hash de IP y la cuenta señalada se borran a los 90 días; las ya resueltas, a los 12 meses.
  update public.alertas_votos
     set ip_hash = null, usuario_id = null
   where (ip_hash is not null or usuario_id is not null) and creado_en < now() - interval '90 days';
  get diagnostics v_alertas_ip = row_count;

  delete from public.alertas_votos
   where estado <> 'abierta' and creado_en < now() - interval '12 months';
  get diagnostics v_alertas_old = row_count;

  delete from public.limites_tasa where ventana_inicio < now() - interval '1 day';
  get diagnostics v_limites = row_count;

  delete from public.auditoria where creado_en < now() - interval '24 months';
  get diagnostics v_auditoria = row_count;

  delete from public.reportes
   where estado <> 'abierto' and creado_en < now() - interval '12 months';
  get diagnostics v_reportes = row_count;

  delete from public.resenas
   where estado = 'rechazada' and actualizado_en < now() - interval '12 months';
  get diagnostics v_rechazadas = row_count;

  v_errores := public.purgar_errores();
  v_solicitudes := public.purgar_solicitudes();
  v_avisos := public.purgar_avisos();

  -- purgar_cupones() llega con la migración 22: consulta dinámica para que esta función sirva antes y después.
  if to_regprocedure('public.purgar_cupones()') is not null then
    execute 'select public.purgar_cupones()' into v_cupones;
  end if;

  return jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'alertas_sin_ip', v_alertas_ip,
    'alertas_borradas', v_alertas_old,
    'limites', v_limites,
    'auditoria', v_auditoria,
    'reportes', v_reportes,
    'resenas_rechazadas', v_rechazadas,
    'errores', v_errores,
    'solicitudes', v_solicitudes,
    'avisos', v_avisos,
    'cupones', v_cupones
  );
end;
$$;

revoke execute on function public.aplicar_retencion() from public, anon, authenticated;
grant  execute on function public.aplicar_retencion() to service_role;

-- -----------------------------------------------------------------------------
-- 9) resumen_admin_fase3(): contadores de la fase 3 para el panel (admin)
-- -----------------------------------------------------------------------------
create or replace function public.resumen_admin_fase3()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cupones_activos   integer := 0;
  v_cupones_apagados  boolean := true;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede ver el resumen.' using errcode = '42501';
  end if;

  -- Tablas de la migración 22: consulta dinámica para que esta función sirva antes y después.
  if to_regclass('public.cupones') is not null then
    execute $q$select count(*)::integer from public.cupones where estado = 'activo'$q$ into v_cupones_activos;
  end if;
  if to_regclass('public.ajustes_cupones') is not null then
    execute $q$select not cupones_activos from public.ajustes_cupones where id = 1$q$ into v_cupones_apagados;
  end if;

  return jsonb_build_object(
    'alertas_abiertas', (select count(*) from public.alertas_votos where estado = 'abierta'),
    'votos_anulados_revertibles', (select count(*) from public.votos where anulado and anulacion_id is not null),
    'lotes_vigentes', (select count(*) from public.anulaciones_votos where revertida_en is null),
    'cupones_activos', v_cupones_activos,
    'cupones_apagados', coalesce(v_cupones_apagados, true)
  );
end;
$$;

revoke execute on function public.resumen_admin_fase3() from public, anon;
grant  execute on function public.resumen_admin_fase3() to authenticated, service_role;
