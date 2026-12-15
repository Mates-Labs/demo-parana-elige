-- =============================================================================
-- Paraná Elige · Migración 17: solo se reclaman comercios + filtro de teléfonos
-- -----------------------------------------------------------------------------
-- Fase 2 · T3. Requiere las migraciones 1 a 16.
--
-- • lugar_es_reclamable(): alguna categoría aprobada comercial, ninguna de espacio
--   público y no es el Teatro 3 de Febrero (municipal). Cuenta también las categorías
--   inactivas. Espejo de esReclamable() en src/lib/datos/reclamable.ts.
-- • validar_solicitud() (cuerpo de la migración 16): rechaza el reclamo de un lugar
--   no reclamable.
-- • proteger_resena() (cuerpo de la migración 15): el filtro de teléfonos admite dos
--   separadores entre dígitos y el de enlaces suma "wa.me/".
--
-- No toca datos. Se puede correr más de una vez (idempotente).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) La regla
-- -----------------------------------------------------------------------------
create or replace function public.lugar_es_reclamable(p_lugar uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1
             from public.lugar_categorias lc
             join public.categorias c on c.id = lc.categoria_id
            where lc.lugar_id = l.id and lc.estado = 'aprobado'
              and c.slug in ('restaurantes', 'parrillas', 'pizzerias', 'hamburgueserias', 'rotiserias',
                             'cafeterias', 'panaderias', 'heladerias', 'bares', 'teatro-y-cine')
         )
     and not exists (
           select 1
             from public.lugar_categorias lc
             join public.categorias c on c.id = lc.categoria_id
            where lc.lugar_id = l.id and lc.estado = 'aprobado'
              and c.slug in ('plazas-y-parques', 'rio-y-playas', 'miradores')
         )
     and l.slug <> 'teatro-3-de-febrero'
    from public.lugares l
   where l.id = p_lugar
$$;

revoke execute on function public.lugar_es_reclamable(uuid) from public, anon, authenticated;
grant  execute on function public.lugar_es_reclamable(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 2) validar_solicitud()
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
    if public.lugar_es_reclamable(new.lugar_id) is not true then
      raise exception 'Este lugar no se puede reclamar: es un espacio público o no es un comercio.' using errcode = 'P0001';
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
-- 3) proteger_resena()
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
  -- Toda reseña lleva texto: la premoderación del texto manda.
  v_pre := a.premoderar_texto;

  -- Aspectos: sin repetidos y en orden estable.
  new.aspectos := coalesce(
    (select array_agg(distinct x order by x) from unnest(new.aspectos) as x),
    '{}'::text[]
  );

  if tg_op = 'INSERT' or new.texto is distinct from old.texto then
    if new.texto is null then
      raise exception 'Escribí tu comentario (entre 10 y 500 caracteres).' using errcode = 'P0001';
    end if;
    -- Enlaces, correos y teléfonos (8 o más dígitos, con hasta dos separadores entre dígitos, como "(343) 456-7890").
    if new.texto ~* '(https?://|www\.|\ywa\.me/)'
       or new.texto ~ '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+'
       or new.texto ~ '([0-9][ .()-]{0,2}){8,}' then
      raise exception 'La reseña no puede incluir enlaces, correos ni teléfonos.' using errcode = 'P0001';
    end if;
  end if;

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

    -- Un lugar propio no se reseña: quien lo administra o lo propuso.
    if exists (select 1 from public.lugar_responsables r
                where r.lugar_id = new.lugar_id and r.usuario_id = new.usuario_id)
       or exists (select 1 from public.lugares l
                   where l.id = new.lugar_id and l.propuesto_por = new.usuario_id) then
      raise exception 'No podés reseñar un lugar del que sos responsable.' using errcode = 'P0001';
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

    if new.texto is distinct from old.texto
       or new.estrellas is distinct from old.estrellas
       or new.recomienda is distinct from old.recomienda
       or new.aspectos is distinct from old.aspectos then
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

revoke execute on function public.proteger_resena() from public, anon, authenticated;
grant  execute on function public.proteger_resena() to service_role;
