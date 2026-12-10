-- =============================================================================
-- Paraná Elige · Migración 16: reclamar un lugar y edición del dueño verificado
-- -----------------------------------------------------------------------------
-- Fase 2 · T3. Requiere las migraciones 1 a 15 (la 15 no es obligatoria, pero van en orden).
--
-- • solicitudes_lugar.contacto: teléfono o correo para verificar el reclamo.
--   Se anula 30 días después de resolver (aplicar_retencion → purgar_solicitudes).
-- • lugares.verificado_por_rol ('duenio' | 'encargado'): columna pública, sin datos
--   personales. La protege proteger_campos_sistema_lugar (solo admin).
-- • validar_solicitud() reemplazada (migración 8): contacto del reclamo, horarios
--   y nota de horario solo para el responsable verificado, cuenta con antigüedad,
--   Términos + 18, tope de 3 solicitudes pendientes por persona, lugar ya verificado.
-- • resolver_solicitud() reemplazada (migración 8): el reclamo guarda el rol público
--   y la corrección del responsable aplica horario_nota y horarios. Toda edición es
--   una solicitud pendiente: nunca se publica sola.
-- • quitar_responsable(): el admin retira a un responsable y, si era el último,
--   baja la insignia. Queda auditado.
-- • purgar_solicitudes(), aplicar_retencion() (cuerpo de la migración 13 + purga de
--   solicitudes) y resumen_admin_fase2() (cuerpo de la migración 13 + contadores).
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Columnas nuevas
-- -----------------------------------------------------------------------------
alter table public.solicitudes_lugar
  add column if not exists contacto text check (char_length(contacto) between 5 and 120);

alter table public.lugares
  add column if not exists verificado_por_rol text check (verificado_por_rol in ('duenio', 'encargado'));

-- -----------------------------------------------------------------------------
-- 2) Campos de sistema de "lugares": cuerpo de la migración 6 + verificado_por_rol.
--    Una persona común no puede darse origen, verificación, rol de verificación ni osm_id.
-- -----------------------------------------------------------------------------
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
    if new.origen <> 'propuesta' or new.verificado_en is not null or new.osm_id is not null
       or new.verificado_por_rol is not null then
      raise exception 'Campo reservado para admins.' using errcode = '42501';
    end if;
  elsif new.origen is distinct from old.origen
     or new.verificado_en is distinct from old.verificado_en
     or new.verificado_por_rol is distinct from old.verificado_por_rol
     or new.osm_id is distinct from old.osm_id then
    raise exception 'Campo reservado para admins.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Lugares ya verificados antes de esta migración: se toma el rol del responsable (dueño si hay uno).
update public.lugares l
   set verificado_por_rol = coalesce(
         (select case when bool_or(r.rol = 'duenio') then 'duenio' else 'encargado' end
            from public.lugar_responsables r
           where r.lugar_id = l.id),
         'encargado')
 where l.verificado_en is not null and l.verificado_por_rol is null;

-- -----------------------------------------------------------------------------
-- 3) validar_solicitud(): cuerpo de la migración 8 con estos cambios
--    a) claves nuevas: horario_nota (texto <= 200) y horarios (hasta 14 tramos
--       {dia 0..6, abre "HH:MM", cierra "HH:MM"}); solo las puede pedir un
--       responsable verificado de ese lugar. Con la clave presente se reemplaza
--       el valor (horario_nota "" lo borra; horarios [] borra todos los tramos);
--       en el resto de las claves el valor vacío significa "no cambiar".
--    b) reclamo: exige contacto; no se puede reclamar un lugar ya verificado.
--    c) cuenta con antigüedad mínima, Términos + 18 y no suspendida.
--    d) máximo 3 solicitudes pendientes por persona.
--    e) límite de "cambios" sube a 2.500 caracteres; una corrección no puede ir vacía.
--    Ahora es SECURITY DEFINER (lee perfiles y lugar_responsables sin chocar con su RLS).
-- -----------------------------------------------------------------------------
create or replace function public.validar_solicitud()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a              public.ajustes_resenas%rowtype;
  v_perfil       public.perfiles%rowtype;
  v_clave        text;
  v_valor        text;
  v_tramo        jsonb;
  v_responsable  boolean;
  v_pendientes   integer;
  v_verificado   timestamptz;
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  select * into a from public.ajustes_resenas where id = 1;
  select * into v_perfil from public.perfiles where id = new.usuario_id;
  if not found
     or v_perfil.creado_en > now() - make_interval(hours => a.cuenta_minima_horas) then
    raise exception 'Tu cuenta es muy nueva para enviar solicitudes. Probá de nuevo más tarde.' using errcode = 'P0001';
  end if;
  if v_perfil.baneado_en is not null then
    raise exception 'Tu cuenta no puede enviar solicitudes.' using errcode = '42501';
  end if;
  if v_perfil.terminos_aceptados_en is null or v_perfil.mayor_18_confirmado_en is null then
    raise exception 'Tenés que aceptar los Términos y confirmar que sos mayor de 18 para enviar solicitudes.' using errcode = 'P0001';
  end if;

  select count(*) into v_pendientes
    from public.solicitudes_lugar
   where usuario_id = new.usuario_id and estado = 'pendiente';
  if v_pendientes >= 3 then
    raise exception 'Tenés demasiadas solicitudes pendientes. Esperá a que las revisemos.' using errcode = 'P0001';
  end if;

  v_responsable := exists (
    select 1 from public.lugar_responsables r
     where r.lugar_id = new.lugar_id and r.usuario_id = new.usuario_id
  );

  if jsonb_typeof(new.cambios) <> 'object' or char_length(new.cambios::text) > 2500 then
    raise exception 'Los cambios no son válidos.' using errcode = '22023';
  end if;

  -- Solo una corrección lleva cambios; en las demás se descartan.
  if new.tipo <> 'correccion' then
    new.cambios := '{}'::jsonb;
  elsif new.cambios = '{}'::jsonb then
    raise exception 'No hay cambios para enviar.' using errcode = '22023';
  end if;

  for v_clave in select jsonb_object_keys(new.cambios) loop
    if v_clave not in ('direccion', 'barrio', 'telefono', 'whatsapp', 'instagram', 'web', 'horario_nota', 'horarios') then
      raise exception 'No se puede corregir "%" con una solicitud.', v_clave using errcode = '22023';
    end if;

    if v_clave in ('horario_nota', 'horarios') and not v_responsable then
      raise exception 'Solo la persona responsable verificada puede cambiar los horarios.' using errcode = '42501';
    end if;

    if v_clave = 'horarios' then
      if jsonb_typeof(new.cambios -> 'horarios') <> 'array' then
        raise exception 'Los horarios no son válidos.' using errcode = '22023';
      end if;
      if jsonb_array_length(new.cambios -> 'horarios') > 14 then
        raise exception 'Hay demasiados tramos de horario (máximo 14).' using errcode = '22023';
      end if;
      for v_tramo in select jsonb_array_elements(new.cambios -> 'horarios') loop
        if jsonb_typeof(v_tramo) <> 'object' then
          raise exception 'Los horarios no son válidos.' using errcode = '22023';
        end if;
        if (select count(*) from jsonb_object_keys(v_tramo)) <> 3
           or not (v_tramo ?& array['dia', 'abre', 'cierra']) then
          raise exception 'Los horarios no son válidos.' using errcode = '22023';
        end if;
        if jsonb_typeof(v_tramo -> 'dia') <> 'number'
           or jsonb_typeof(v_tramo -> 'abre') <> 'string'
           or jsonb_typeof(v_tramo -> 'cierra') <> 'string' then
          raise exception 'Los horarios no son válidos.' using errcode = '22023';
        end if;
        if (v_tramo ->> 'dia') !~ '^[0-6]$'
           or (v_tramo ->> 'abre') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
           or (v_tramo ->> 'cierra') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
           or (v_tramo ->> 'abre') = (v_tramo ->> 'cierra') then
          raise exception 'Hay un horario con formato inválido.' using errcode = '22023';
        end if;
      end loop;
      continue;
    end if;

    if jsonb_typeof(new.cambios -> v_clave) <> 'string' then
      raise exception 'El cambio de "%" no es válido.', v_clave using errcode = '22023';
    end if;
    v_valor := trim(new.cambios ->> v_clave);
    if v_valor <> '' and not (
         case v_clave
           when 'direccion'    then char_length(v_valor) <= 150
           when 'barrio'       then char_length(v_valor) <= 60
           when 'telefono'     then v_valor ~ '^\+?[0-9 ()-]{6,20}$'
           when 'whatsapp'     then v_valor ~ '^\+?[0-9]{8,15}$'
           when 'instagram'    then v_valor ~ '^[A-Za-z0-9._]{1,30}$'
           when 'web'          then v_valor ~ '^https?://' and char_length(v_valor) <= 200
           when 'horario_nota' then char_length(v_valor) <= 200
         end
       ) then
      raise exception 'El valor de "%" no tiene un formato válido.', v_clave using errcode = '22023';
    end if;
  end loop;

  if new.tipo = 'reclamo' then
    if new.relacion is null then
      raise exception 'Indicá qué relación tenés con el lugar.' using errcode = '22023';
    end if;
    select l.verificado_en into v_verificado from public.lugares l where l.id = new.lugar_id;
    if v_verificado is not null then
      raise exception 'Este lugar ya tiene un responsable verificado.' using errcode = 'P0001';
    end if;
    new.contacto := trim(new.contacto);
    if new.contacto is null or char_length(new.contacto) < 5 then
      raise exception 'Dejanos un teléfono o un correo para verificar el reclamo.' using errcode = '22023';
    end if;
  else
    -- El contacto solo existe para verificar un reclamo (minimización de datos).
    new.contacto := null;
  end if;

  new.nota_admin := null;
  new.resuelto_en := null;
  return new;
end;
$$;

revoke execute on function public.validar_solicitud() from public, anon, authenticated;
grant  execute on function public.validar_solicitud() to service_role;

-- -----------------------------------------------------------------------------
-- 4) resolver_solicitud(): cuerpo de la migración 8 con estos cambios
--    • reclamo: verificado_en se conserva si ya existía y verificado_por_rol queda
--      en 'duenio' si algún responsable lo es, si no 'encargado'.
--      ('empleado' y 'otro' se aprueban como 'encargado', igual que antes.)
--    • correccion: además aplica horario_nota y reemplaza horarios_lugar (borra y
--      vuelve a insertar, en la misma transacción). Si la persona ya no es
--      responsable, no se aprueba ({ ok: false, motivo: 'ya_no_responsable' }).
--    • la auditoría suma el rol y el resultado (así queda la "notificación" para el admin).
-- -----------------------------------------------------------------------------
create or replace function public.resolver_solicitud(p_id uuid, p_decision text, p_nota text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s              public.solicitudes_lugar%rowtype;
  v_responsable  boolean;
  v_rol          text;
  v_rol_publico  text;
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

  v_responsable := exists (
    select 1 from public.lugar_responsables r
     where r.lugar_id = s.lugar_id and r.usuario_id = s.usuario_id
  );

  if p_decision = 'aprobada' then
    if s.tipo = 'reclamo' then
      v_rol := case when s.relacion = 'duenio' then 'duenio' else 'encargado' end;
      insert into public.lugar_responsables (lugar_id, usuario_id, rol, aprobado_por)
      values (s.lugar_id, s.usuario_id, v_rol, auth.uid())
      on conflict do nothing;

      select case when bool_or(r.rol = 'duenio') then 'duenio' else 'encargado' end
        into v_rol_publico
        from public.lugar_responsables r
       where r.lugar_id = s.lugar_id;

      update public.lugares
         set verificado_en = coalesce(verificado_en, now()),
             verificado_por_rol = v_rol_publico
       where id = s.lugar_id;

    elsif s.tipo = 'baja' then
      update public.lugares
         set estado = 'rechazado',
             motivo_rechazo = 'Baja solicitada por el responsable',
             revisado_por = auth.uid(),
             revisado_en = now()
       where id = s.lugar_id;

    elsif s.tipo = 'correccion' then
      if (s.cambios ? 'horarios' or s.cambios ? 'horario_nota') and not v_responsable then
        return jsonb_build_object('ok', false, 'motivo', 'ya_no_responsable');
      end if;

      update public.lugares set
        direccion    = coalesce(nullif(trim(s.cambios ->> 'direccion'), ''), direccion),
        barrio       = coalesce(nullif(trim(s.cambios ->> 'barrio'), ''), barrio),
        telefono     = coalesce(nullif(trim(s.cambios ->> 'telefono'), ''), telefono),
        whatsapp     = coalesce(nullif(trim(s.cambios ->> 'whatsapp'), ''), whatsapp),
        instagram    = coalesce(nullif(trim(s.cambios ->> 'instagram'), ''), instagram),
        web          = coalesce(nullif(trim(s.cambios ->> 'web'), ''), web),
        horario_nota = case when s.cambios ? 'horario_nota'
                            then nullif(trim(s.cambios ->> 'horario_nota'), '')
                            else horario_nota end
       where id = s.lugar_id;

      if s.cambios ? 'horarios' then
        delete from public.horarios_lugar where lugar_id = s.lugar_id;
        insert into public.horarios_lugar (lugar_id, dia, abre, cierra)
        select s.lugar_id, (h ->> 'dia')::smallint, (h ->> 'abre')::time, (h ->> 'cierra')::time
          from jsonb_array_elements(s.cambios -> 'horarios') as h
        on conflict do nothing;
      end if;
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
    jsonb_build_object(
      'tipo', s.tipo,
      'lugar_id', s.lugar_id,
      'usuario_id', s.usuario_id,
      'relacion', s.relacion,
      'verificado_por_rol', v_rol_publico
    )
  );

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.resolver_solicitud(uuid, text, text) from public, anon;
grant  execute on function public.resolver_solicitud(uuid, text, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5) quitar_responsable(): solo admin (o servidor). Retira a una persona de la ficha;
--    si era la última, el lugar pierde la insignia. Rechaza sus ediciones de horario
--    pendientes. Audita. Devuelve { ok, quedan } o { ok: false, motivo }.
-- -----------------------------------------------------------------------------
create or replace function public.quitar_responsable(p_lugar uuid, p_usuario uuid, p_nota text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol     text;
  v_quedan  integer;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede quitar responsables.' using errcode = '42501';
  end if;

  delete from public.lugar_responsables
   where lugar_id = p_lugar and usuario_id = p_usuario
  returning rol into v_rol;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'no_es_responsable');
  end if;

  select count(*) into v_quedan from public.lugar_responsables where lugar_id = p_lugar;

  update public.lugares
     set verificado_en = case when v_quedan = 0 then null else verificado_en end,
         verificado_por_rol = case
           when v_quedan = 0 then null
           else (select case when bool_or(r.rol = 'duenio') then 'duenio' else 'encargado' end
                   from public.lugar_responsables r where r.lugar_id = p_lugar)
         end
   where id = p_lugar;

  update public.solicitudes_lugar
     set estado = 'rechazada',
         nota_admin = 'Ya no sos responsable de este lugar.',
         resuelto_por = auth.uid(),
         resuelto_en = now()
   where lugar_id = p_lugar and usuario_id = p_usuario
     and tipo = 'correccion' and estado = 'pendiente'
     and (cambios ? 'horarios' or cambios ? 'horario_nota');

  perform public.auditar(
    'responsable.quitar', 'lugares', p_lugar,
    jsonb_build_object('usuario_id', p_usuario, 'rol', v_rol, 'quedan', v_quedan, 'nota', left(coalesce(p_nota, ''), 300))
  );

  return jsonb_build_object('ok', true, 'quedan', v_quedan);
end;
$$;

revoke execute on function public.quitar_responsable(uuid, uuid, text) from public, anon;
grant  execute on function public.quitar_responsable(uuid, uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6) purgar_solicitudes(): solo servidor.
--    • anula el contacto 30 días después de resolver la solicitud;
--    • borra correcciones y bajas resueltas hace más de 12 meses (los reclamos
--      aprobados se conservan: su efecto vive en lugar_responsables).
-- -----------------------------------------------------------------------------
create or replace function public.purgar_solicitudes()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contactos  integer;
  v_borradas   integer;
begin
  update public.solicitudes_lugar
     set contacto = null
   where contacto is not null
     and resuelto_en is not null
     and resuelto_en < now() - interval '30 days';
  get diagnostics v_contactos = row_count;

  delete from public.solicitudes_lugar
   where estado <> 'pendiente'
     and tipo in ('correccion', 'baja')
     and resuelto_en < now() - interval '12 months';
  get diagnostics v_borradas = row_count;

  return jsonb_build_object('contactos', v_contactos, 'borradas', v_borradas);
end;
$$;

revoke execute on function public.purgar_solicitudes() from public, anon, authenticated;
grant  execute on function public.purgar_solicitudes() to service_role;

-- -----------------------------------------------------------------------------
-- 7) aplicar_retencion(): cuerpo de la migración 13 + purga de solicitudes.
--    Mismo nombre y firma; solo suma la clave "solicitudes" al jsonb.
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

  return jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'limites', v_limites,
    'auditoria', v_auditoria,
    'reportes', v_reportes,
    'resenas_rechazadas', v_rechazadas,
    'errores', v_errores,
    'solicitudes', v_solicitudes
  );
end;
$$;

revoke execute on function public.aplicar_retencion() from public, anon, authenticated;
grant  execute on function public.aplicar_retencion() to service_role;

-- -----------------------------------------------------------------------------
-- 8) resumen_admin_fase2(): cuerpo de la migración 13 + contadores de T3.
--    ediciones_pendientes = correcciones pendientes de responsables verificados;
--    reclamos_pendientes  = reclamos pendientes (también cuentan en solicitudes_pendientes).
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
    )
  );
end;
$$;

revoke execute on function public.resumen_admin_fase2() from public, anon;
grant  execute on function public.resumen_admin_fase2() to authenticated, service_role;
