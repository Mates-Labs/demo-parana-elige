-- =============================================================================
-- Paraná Elige · Migración 20: avisos por correo (bandeja de salida)
-- -----------------------------------------------------------------------------
-- Fase 3 · T5. Requiere las migraciones 1 a 19.
--
-- • perfiles.avisos_correo: activados de fábrica; cada persona los puede apagar.
-- • avisos_correo: cola de salida. Sin acceso desde el cliente. No guarda correos
--   electrónicos: la dirección se lee de Auth recién al enviar.
-- • Triggers: al pasar de "pendiente" a aprobado o rechazado un lugar, una foto o
--   un reclamo, se encola un aviso. Nunca hacen fallar la moderación.
-- • tomar_avisos(): reparte la cola sin duplicar y recupera envíos colgados.
-- • aplicar_retencion() (cuerpo de la migración 16 + purga a los 30 días) y
--   resumen_admin_fase2() (cuerpo de la migración 16 + avisos_fallidos).
--
-- Se puede correr más de una vez (idempotente). No encola nada retroactivo.
-- =============================================================================

alter table public.perfiles
  add column if not exists avisos_correo boolean not null default true;

create table if not exists public.avisos_correo (
  id                  bigint generated always as identity primary key,
  usuario_id          uuid not null references public.perfiles (id) on delete cascade,
  tipo                text not null check (tipo in ('lugar_aprobado', 'lugar_rechazado', 'foto_aprobada', 'foto_rechazada', 'reclamo_aprobado', 'reclamo_rechazado')),
  objetivo_id         uuid not null,
  datos               jsonb not null,   -- nombre y slug del lugar, motivo. NUNCA el correo.
  estado              text not null default 'pendiente' check (estado in ('pendiente', 'enviando', 'enviado', 'fallido', 'omitido')),
  intentos            smallint not null default 0,
  proximo_intento_en  timestamptz not null default now(),
  error               text check (char_length(error) <= 120),
  creado_en           timestamptz not null default now(),
  enviado_en          timestamptz,
  constraint avisos_correo_sin_repetir unique (tipo, objetivo_id, usuario_id)
);

create index if not exists avisos_correo_cola_idx on public.avisos_correo (proximo_intento_en, id)
  where estado in ('pendiente', 'enviando');
create index if not exists avisos_correo_usuario_idx on public.avisos_correo (usuario_id);

alter table public.avisos_correo enable row level security;
-- Sin políticas: solo el servidor (service_role) y las funciones SECURITY DEFINER.
revoke all on public.avisos_correo from anon, authenticated;
grant all on public.avisos_correo to service_role;

-- -----------------------------------------------------------------------------
-- Encolado. Se lee la fila como jsonb porque las tres tablas tienen columnas distintas.
-- -----------------------------------------------------------------------------
create or replace function public.encolar_aviso_moderacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fila     jsonb;
  v_estado   text;
  v_usuario  uuid;
  v_lugar    uuid;
  v_tipo     text;
  v_motivo   text;
begin
  begin
    v_fila := to_jsonb(new);
    v_estado := v_fila ->> 'estado';

    if (to_jsonb(old) ->> 'estado') is distinct from 'pendiente' then
      return null;
    end if;

    if tg_table_name = 'lugares' and v_estado in ('aprobado', 'rechazado') then
      v_usuario := (v_fila ->> 'propuesto_por')::uuid;
      v_lugar := (v_fila ->> 'id')::uuid;
      v_tipo := 'lugar_' || v_estado;
      v_motivo := v_fila ->> 'motivo_rechazo';
    elsif tg_table_name = 'fotos' and v_estado in ('aprobado', 'rechazado') then
      v_usuario := (v_fila ->> 'subida_por')::uuid;
      v_lugar := (v_fila ->> 'lugar_id')::uuid;
      v_tipo := case v_estado when 'aprobado' then 'foto_aprobada' else 'foto_rechazada' end;
      v_motivo := v_fila ->> 'motivo_rechazo';
    elsif tg_table_name = 'solicitudes_lugar' and v_fila ->> 'tipo' = 'reclamo' and v_estado in ('aprobada', 'rechazada') then
      v_usuario := (v_fila ->> 'usuario_id')::uuid;
      v_lugar := (v_fila ->> 'lugar_id')::uuid;
      v_tipo := case v_estado when 'aprobada' then 'reclamo_aprobado' else 'reclamo_rechazado' end;
      v_motivo := v_fila ->> 'nota_admin';
    else
      return null;
    end if;

    -- Sin autor, o quien modera es la propia persona: no hay a quién avisar.
    if v_usuario is null or v_usuario is not distinct from auth.uid() then
      return null;
    end if;

    insert into public.avisos_correo (usuario_id, tipo, objetivo_id, datos)
    select p.id, v_tipo, (v_fila ->> 'id')::uuid,
           jsonb_build_object(
             'nombre', l.nombre,
             'slug', l.slug,
             'motivo', case when v_estado in ('rechazado', 'rechazada') then left(v_motivo, 300) end
           )
      from public.perfiles p, public.lugares l
     where p.id = v_usuario
       and p.avisos_correo
       and p.eliminacion_en is null
       and l.id = v_lugar
    on conflict (tipo, objetivo_id, usuario_id) do nothing;
  exception when others then
    -- Un aviso perdido es preferible a frenar la moderación.
    raise warning 'encolar_aviso_moderacion (%): %', tg_table_name, sqlstate;
  end;
  return null;
end;
$$;

revoke execute on function public.encolar_aviso_moderacion() from public, anon, authenticated;
grant  execute on function public.encolar_aviso_moderacion() to service_role;

drop trigger if exists lugares_encolar_aviso on public.lugares;
create trigger lugares_encolar_aviso
  after update on public.lugares
  for each row when (old.estado is distinct from new.estado)
  execute function public.encolar_aviso_moderacion();

drop trigger if exists fotos_encolar_aviso on public.fotos;
create trigger fotos_encolar_aviso
  after update on public.fotos
  for each row when (old.estado is distinct from new.estado)
  execute function public.encolar_aviso_moderacion();

drop trigger if exists solicitudes_encolar_aviso on public.solicitudes_lugar;
create trigger solicitudes_encolar_aviso
  after update on public.solicitudes_lugar
  for each row when (old.estado is distinct from new.estado)
  execute function public.encolar_aviso_moderacion();

-- -----------------------------------------------------------------------------
-- tomar_avisos(): solo servidor. Reclama hasta p_maximo avisos (skip locked: dos
-- corridas a la vez no toman el mismo). Uno "enviando" se recupera a los 15 min.
-- -----------------------------------------------------------------------------
create or replace function public.tomar_avisos(p_maximo integer default 5)
returns setof public.avisos_correo
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Más de 7 días sin salir: ya no tiene sentido avisar.
  update public.avisos_correo
     set estado = 'omitido', error = 'caducado'
   where creado_en < now() - interval '7 days'
     and (estado = 'pendiente' or (estado = 'enviando' and proximo_intento_en <= now()));

  update public.avisos_correo a
     set estado = 'omitido', error = 'desactivado'
    from public.perfiles p
   where p.id = a.usuario_id
     and a.estado = 'pendiente'
     and (not p.avisos_correo or p.eliminacion_en is not null);

  update public.avisos_correo
     set estado = 'fallido', error = 'sin_respuesta'
   where estado = 'enviando' and intentos >= 4 and proximo_intento_en <= now();

  return query
  with elegidos as (
    select c.id
      from public.avisos_correo c
     where c.estado in ('pendiente', 'enviando')
       and c.proximo_intento_en <= now()
       and c.intentos < 4
     order by c.proximo_intento_en, c.id
     limit greatest(least(coalesce(p_maximo, 5), 50), 0)
       for update skip locked
  )
  update public.avisos_correo a
     set estado = 'enviando',
         intentos = a.intentos + 1,
         proximo_intento_en = now() + interval '15 minutes'
    from elegidos e
   where a.id = e.id
  returning a.*;
end;
$$;

revoke execute on function public.tomar_avisos(integer) from public, anon, authenticated;
grant  execute on function public.tomar_avisos(integer) to service_role;

-- -----------------------------------------------------------------------------
-- Retención: las filas se borran a los 30 días.
-- -----------------------------------------------------------------------------
create or replace function public.purgar_avisos()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrados integer;
begin
  delete from public.avisos_correo where creado_en < now() - interval '30 days';
  get diagnostics v_borrados = row_count;
  return v_borrados;
end;
$$;

revoke execute on function public.purgar_avisos() from public, anon, authenticated;
grant  execute on function public.purgar_avisos() to service_role;

-- -----------------------------------------------------------------------------
-- aplicar_retencion(): cuerpo de la migración 16 + purga de avisos.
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

  return jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'limites', v_limites,
    'auditoria', v_auditoria,
    'reportes', v_reportes,
    'resenas_rechazadas', v_rechazadas,
    'errores', v_errores,
    'solicitudes', v_solicitudes,
    'avisos', v_avisos
  );
end;
$$;

revoke execute on function public.aplicar_retencion() from public, anon, authenticated;
grant  execute on function public.aplicar_retencion() to service_role;

-- -----------------------------------------------------------------------------
-- resumen_admin_fase2(): cuerpo de la migración 16 + avisos_fallidos.
-- -----------------------------------------------------------------------------
create or replace function public.resumen_admin_fase2()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede ver el resumen.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'errores_nuevos', (
      select count(*) from public.errores_app
       where visto_en is null and ultima_en > now() - interval '24 hours'
    ),
    'ediciones_pendientes', (
      select count(*) from public.solicitudes_lugar s
       where s.estado = 'pendiente' and s.tipo = 'correccion'
         and exists (select 1 from public.lugar_responsables r
                      where r.lugar_id = s.lugar_id and r.usuario_id = s.usuario_id)
    ),
    'reclamos_pendientes', (
      select count(*) from public.solicitudes_lugar
       where estado = 'pendiente' and tipo = 'reclamo'
    ),
    'avisos_fallidos', (
      select count(*) from public.avisos_correo where estado = 'fallido'
    )
  );
end;
$$;

revoke execute on function public.resumen_admin_fase2() from public, anon;
grant  execute on function public.resumen_admin_fase2() to authenticated, service_role;
