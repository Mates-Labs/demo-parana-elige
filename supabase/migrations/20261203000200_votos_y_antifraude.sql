-- =============================================================================
-- Lo Mejor de Paraná · Migración 2: votación y anti-fraude
-- -----------------------------------------------------------------------------
-- • consumir_limite(): rate limiting con ventanas fijas en Postgres.
-- • ajustar_conteo_votos(): mantiene "conteo_votos" al día (ranking en vivo).
-- • emitir_voto(): ÚNICA forma de votar. La llama el servidor (/api/votar) con
--   la clave secreta, después de verificar la sesión y calcular el hash de IP.
-- • detectar_anomalias(): crea alertas de picos y de IP repetida.
-- • Funciones de admin: anular votos de una alerta y borrar datos de ejemplo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Rate limiting
-- Devuelve true si todavía hay cupo en la ventana actual (y lo consume).
-- -----------------------------------------------------------------------------
create or replace function public.consumir_limite(
  p_clave   text,
  p_maximo  integer,
  p_ventana interval
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_segundos  double precision := extract(epoch from p_ventana);
  v_inicio    timestamptz := to_timestamp(floor(extract(epoch from now()) / v_segundos) * v_segundos);
  v_contador  integer;
begin
  insert into public.limites_tasa (clave, ventana_inicio, contador)
  values (p_clave, v_inicio, 1)
  on conflict (clave, ventana_inicio)
    do update set contador = public.limites_tasa.contador + 1
  returning contador into v_contador;

  -- Limpieza ocasional de ventanas viejas (~1 de cada 200 llamadas).
  if random() < 0.005 then
    delete from public.limites_tasa where ventana_inicio < now() - interval '1 day';
  end if;

  return v_contador <= p_maximo;
end;
$$;

-- -----------------------------------------------------------------------------
-- Conteo de votos (trigger sobre "votos")
-- Los votos anulados no cuentan.
-- -----------------------------------------------------------------------------
create or replace function public.ajustar_conteo_votos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Restar el voto viejo
  if tg_op in ('UPDATE', 'DELETE') and not old.anulado then
    update public.conteo_votos
       set votos = greatest(votos - 1, 0), actualizado_en = now()
     where temporada_id = old.temporada_id
       and categoria_id = old.categoria_id
       and lugar_id = old.lugar_id;
  end if;

  -- Sumar el voto nuevo
  if tg_op in ('INSERT', 'UPDATE') and not new.anulado then
    insert into public.conteo_votos (temporada_id, categoria_id, lugar_id, votos)
    values (new.temporada_id, new.categoria_id, new.lugar_id, 1)
    on conflict (temporada_id, categoria_id, lugar_id)
      do update set votos = public.conteo_votos.votos + 1, actualizado_en = now();
  end if;

  return null;
end;
$$;

create trigger votos_ajustar_conteo_insert_delete
  after insert or delete on public.votos
  for each row execute function public.ajustar_conteo_votos();

-- Solo cuando cambia algo que afecta el conteo.
create trigger votos_ajustar_conteo_update
  after update of lugar_id, categoria_id, temporada_id, anulado on public.votos
  for each row execute function public.ajustar_conteo_votos();

-- -----------------------------------------------------------------------------
-- Detección de votos sospechosos
-- Se llama desde emitir_voto() después de cada voto o cambio.
-- -----------------------------------------------------------------------------
create or replace function public.detectar_anomalias(
  p_temporada_id  uuid,
  p_categoria_id  uuid,
  p_lugar_id      uuid,
  p_ip_hash       text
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

  -- 1) Pico: muchos votos para el mismo lugar en poco tiempo.
  v_desde := now() - make_interval(mins => v_ajustes.pico_minutos);

  select count(*) into v_cantidad
    from public.votos_historial
   where lugar_id = p_lugar_id
     and categoria_id = p_categoria_id
     and temporada_id = p_temporada_id
     and creado_en >= v_desde;

  if v_cantidad >= v_ajustes.pico_cantidad then
    -- Si ya hay una alerta abierta para este pico, se extiende en vez de duplicarla.
    select id into v_alerta
      from public.alertas_votos
     where tipo = 'pico_lugar'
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
        ('pico_lugar', p_temporada_id, p_categoria_id, p_lugar_id, v_cantidad, v_desde, now(),
         jsonb_build_object('minutos', v_ajustes.pico_minutos, 'umbral', v_ajustes.pico_cantidad));
    else
      update public.alertas_votos
         set cantidad = greatest(cantidad, v_cantidad),
             ventana_hasta = now()
       where id = v_alerta;
    end if;
  end if;

  -- 2) IP repetida: muchas cuentas distintas votando desde la misma IP.
  if p_ip_hash is not null then
    v_desde := now() - make_interval(mins => v_ajustes.ip_minutos);
    v_alerta := null;

    select count(distinct usuario_id) into v_cantidad
      from public.votos_historial
     where ip_hash = p_ip_hash
       and categoria_id = p_categoria_id
       and temporada_id = p_temporada_id
       and creado_en >= v_desde;

    if v_cantidad >= v_ajustes.ip_cuentas then
      select id into v_alerta
        from public.alertas_votos
       where tipo = 'ip_repetida'
         and estado = 'abierta'
         and ip_hash = p_ip_hash
         and categoria_id = p_categoria_id
         and temporada_id = p_temporada_id
         and ventana_hasta >= v_desde
       order by creado_en desc
       limit 1;

      if v_alerta is null then
        insert into public.alertas_votos
          (tipo, temporada_id, categoria_id, ip_hash, cantidad, ventana_desde, ventana_hasta, detalle)
        values
          ('ip_repetida', p_temporada_id, p_categoria_id, p_ip_hash, v_cantidad, v_desde, now(),
           jsonb_build_object('minutos', v_ajustes.ip_minutos, 'umbral', v_ajustes.ip_cuentas));
      else
        update public.alertas_votos
           set cantidad = greatest(cantidad, v_cantidad),
               ventana_hasta = now()
         where id = v_alerta;
      end if;
    end if;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- emitir_voto(): vota o cambia el voto en una sola transacción.
--
-- Devuelve un JSON con "resultado":
--   'nuevo' | 'cambio' | 'sin_cambios'         → todo bien
--   'limite'                                   → rate limit alcanzado
--   'sin_temporada'                            → no hay temporada abierta
--   'categoria_inactiva' | 'lugar_invalido'    → datos inválidos
-- -----------------------------------------------------------------------------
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
      -- Otro pedido simultáneo de la misma persona ya creó el voto.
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

  return jsonb_build_object(
    'resultado', v_accion,
    'voto_id', v_voto.id,
    'lugar_anterior_id', case when v_accion = 'cambio' then v_voto.lugar_id end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Admin: anular los votos de una alerta (no se borran: dejan de contar).
-- -----------------------------------------------------------------------------
create or replace function public.anular_votos_alerta(p_alerta_id uuid, p_nota text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alerta    public.alertas_votos%rowtype;
  v_anulados  integer;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede anular votos.' using errcode = '42501';
  end if;

  select * into v_alerta from public.alertas_votos where id = p_alerta_id for update;
  if not found then
    raise exception 'La alerta no existe.' using errcode = 'P0002';
  end if;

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

-- -----------------------------------------------------------------------------
-- Admin: borrar todos los datos de ejemplo del seed (lugares ficticios y todo
-- lo que cuelga de ellos: fotos, votos, conteos).
-- -----------------------------------------------------------------------------
create or replace function public.borrar_datos_ejemplo()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrados integer;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede borrar los datos de ejemplo.' using errcode = '42501';
  end if;

  delete from public.lugares where es_ejemplo;
  get diagnostics v_borrados = row_count;
  return v_borrados;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos de ejecución
-- Supabase da EXECUTE a anon/authenticated por defecto: lo sacamos donde no va.
-- -----------------------------------------------------------------------------
revoke execute on function public.consumir_limite(text, integer, interval) from public, anon, authenticated;
revoke execute on function public.ajustar_conteo_votos() from public, anon, authenticated;
revoke execute on function public.detectar_anomalias(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.emitir_voto(uuid, uuid, uuid, text) from public, anon, authenticated;
grant  execute on function public.emitir_voto(uuid, uuid, uuid, text) to service_role;

-- Las de admin se pueden llamar con la sesión del admin (verifican es_admin()).
revoke execute on function public.anular_votos_alerta(uuid, text) from public, anon;
revoke execute on function public.borrar_datos_ejemplo() from public, anon;
grant  execute on function public.anular_votos_alerta(uuid, text) to authenticated, service_role;
grant  execute on function public.borrar_datos_ejemplo() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Realtime: el ranking escucha los cambios de "conteo_votos".
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.conteo_votos;
  end if;
end;
$$;
