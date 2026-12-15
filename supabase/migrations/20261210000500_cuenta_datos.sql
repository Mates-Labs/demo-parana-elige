-- =============================================================================
-- Paraná Elige · Migración 18: autogestión de la cuenta (mis datos y baja)
-- -----------------------------------------------------------------------------
-- Fase 2 · T4. Requiere las migraciones 1 a 17.
--
-- • perfiles.eliminacion_en: marca que la baja empezó (sirve para terminarla si
--   algo falla a mitad). Una persona común no la puede tocar.
-- • exportar_mis_datos(): copia de los datos de QUIEN LLAMA (auth.uid()). Nunca
--   devuelve ip_hash.
-- • eliminar_datos_usuario(): solo servidor (service_role). Borra o anonimiza
--   todo lo de una persona en una transacción y deja constancia en auditoría.
--   Los archivos de Storage los borra la app ANTES de llamarla y la cuenta de
--   acceso (auth.users) la borra la app DESPUÉS.
--   Los rankings y las valoraciones se recalculan solos (triggers de votos y
--   reseñas); la insignia "verificado" se baja con quitar_responsable().
--
-- Se puede correr más de una vez (idempotente). No borra datos al aplicarse.
-- =============================================================================

alter table public.perfiles
  add column if not exists eliminacion_en timestamptz;

-- -----------------------------------------------------------------------------
-- 1) proteger_rol_perfil(): cuerpo de la migración 6 + eliminacion_en
-- -----------------------------------------------------------------------------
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
       or new.baneado_motivo is distinct from old.baneado_motivo
       or new.eliminacion_en is distinct from old.eliminacion_en then
      raise exception 'No tenés permiso para cambiar el estado de la cuenta.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2) exportar_mis_datos(): SECURITY DEFINER para poder leer lo propio que la RLS
--    no expone (email de auth.users, nombres de lugares no publicados). Todo se
--    filtra por auth.uid(); no recibe parámetros.
-- -----------------------------------------------------------------------------
create or replace function public.exportar_mis_datos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    raise exception 'Iniciá sesión para continuar.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'version', 1,
    'generado_en', now(),
    'cuenta', (
      select jsonb_build_object(
        'id', u.id,
        'email', u.email,
        'nombre', p.nombre,
        'avatar_url', p.avatar_url,
        'creada_en', coalesce(p.creado_en, u.created_at),
        'ultimo_ingreso_en', u.last_sign_in_at,
        'terminos_aceptados_en', p.terminos_aceptados_en,
        'terminos_version', p.terminos_version,
        'mayor_18_confirmado_en', p.mayor_18_confirmado_en,
        'suspension', case when p.baneado_en is null then null
                           else jsonb_build_object('desde', p.baneado_en, 'motivo', p.baneado_motivo) end
      )
      from auth.users u
      left join public.perfiles p on p.id = u.id
      where u.id = v_id
    ),
    'votos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'categoria', c.nombre, 'lugar', l.nombre, 'temporada', t.nombre,
               'creado_en', v.creado_en, 'actualizado_en', v.actualizado_en, 'anulado', v.anulado)
             order by v.creado_en)
        from public.votos v
        left join public.categorias c on c.id = v.categoria_id
        left join public.lugares l on l.id = v.lugar_id
        left join public.temporadas t on t.id = v.temporada_id
       where v.usuario_id = v_id), '[]'::jsonb),
    'historial_votos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'categoria', c.nombre, 'lugar', l.nombre, 'lugar_anterior', la.nombre,
               'accion', h.accion, 'creado_en', h.creado_en)
             order by h.creado_en)
        from public.votos_historial h
        left join public.categorias c on c.id = h.categoria_id
        left join public.lugares l on l.id = h.lugar_id
        left join public.lugares la on la.id = h.lugar_anterior_id
       where h.usuario_id = v_id), '[]'::jsonb),
    'resenas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'recomienda', r.recomienda, 'estrellas', r.estrellas, 'texto', r.texto,
               'aspectos', to_jsonb(r.aspectos), 'estado', r.estado, 'motivo_rechazo', r.motivo_rechazo,
               'creado_en', r.creado_en, 'actualizado_en', r.actualizado_en)
             order by r.creado_en)
        from public.resenas r
        left join public.lugares l on l.id = r.lugar_id
       where r.usuario_id = v_id), '[]'::jsonb),
    'lugares_propuestos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', l.nombre, 'direccion', l.direccion, 'barrio', l.barrio, 'descripcion', l.descripcion,
               'estado', l.estado, 'motivo_rechazo', l.motivo_rechazo, 'creado_en', l.creado_en)
             order by l.creado_en)
        from public.lugares l
       where l.propuesto_por = v_id), '[]'::jsonb),
    'categorias_propuestas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'categoria', c.nombre, 'estado', lc.estado, 'creado_en', lc.creado_en)
             order by lc.creado_en)
        from public.lugar_categorias lc
        left join public.lugares l on l.id = lc.lugar_id
        left join public.categorias c on c.id = lc.categoria_id
       where lc.propuesto_por = v_id), '[]'::jsonb),
    'fotos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'estado', f.estado, 'archivo', f.ruta, 'autor', f.autor,
               'texto_alt', f.texto_alt, 'motivo_rechazo', f.motivo_rechazo, 'creado_en', f.creado_en)
             order by f.creado_en)
        from public.fotos f
        left join public.lugares l on l.id = f.lugar_id
       where f.subida_por = v_id), '[]'::jsonb),
    'reportes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tipo', r.tipo, 'motivo', r.motivo, 'detalle', r.detalle, 'estado', r.estado, 'creado_en', r.creado_en)
             order by r.creado_en)
        from public.reportes r
       where r.usuario_id = v_id), '[]'::jsonb),
    'solicitudes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'tipo', s.tipo, 'relacion', s.relacion, 'estado', s.estado,
               'mensaje', s.mensaje, 'prueba', s.prueba, 'contacto', s.contacto, 'cambios', s.cambios,
               'nota_admin', s.nota_admin, 'creado_en', s.creado_en, 'resuelto_en', s.resuelto_en)
             order by s.creado_en)
        from public.solicitudes_lugar s
        left join public.lugares l on l.id = s.lugar_id
       where s.usuario_id = v_id), '[]'::jsonb),
    'responsable_de', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', l.nombre, 'rol', lr.rol, 'desde', lr.creado_en)
             order by lr.creado_en)
        from public.lugar_responsables lr
        left join public.lugares l on l.id = lr.lugar_id
       where lr.usuario_id = v_id), '[]'::jsonb),
    'nota', 'No incluye la huella cifrada de tu IP (no permite identificarte sola y se borra a los 90 días), '
         || 'los contadores de límite de uso (se borran al día) ni los registros internos de moderación. '
         || 'Los contadores de clics de contacto y los reportes de errores no están asociados a ninguna cuenta.'
  );
end;
$$;

revoke execute on function public.exportar_mis_datos() from public, anon, authenticated;
grant  execute on function public.exportar_mis_datos() to authenticated;

-- -----------------------------------------------------------------------------
-- 3) eliminar_datos_usuario(): solo servidor. Idempotente: correrla de nuevo no
--    encuentra nada más para borrar. Rechaza admins y cuentas suspendidas.
--    p_conservar_fotos: las fotos aprobadas quedan publicadas sin autor.
-- -----------------------------------------------------------------------------
create or replace function public.eliminar_datos_usuario(p_usuario uuid, p_conservar_fotos boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil            public.perfiles%rowtype;
  v_lugar             uuid;
  v_conservadas       uuid[];
  v_insignias         integer := 0;
  v_votos             integer;
  v_historial         integer;
  v_resenas           integer;
  v_fotos             integer;
  v_fotos_anonimas    integer;
  v_propuestas        integer;
  v_solicitudes       integer;
  v_reportes          integer;
  v_conteos           jsonb;
begin
  if p_usuario is null then
    raise exception 'Falta la cuenta.' using errcode = '22023';
  end if;

  select * into v_perfil from public.perfiles where id = p_usuario for update;
  if found then
    if v_perfil.rol = 'admin' then
      raise exception 'es_admin' using errcode = 'P0001';
    end if;
    if v_perfil.baneado_en is not null then
      raise exception 'cuenta_suspendida' using errcode = 'P0001';
    end if;
  end if;

  -- Insignias: misma lógica que quitar_responsable() (si era la última persona, el lugar la pierde).
  for v_lugar in select lugar_id from public.lugar_responsables where usuario_id = p_usuario loop
    perform public.quitar_responsable(v_lugar, p_usuario, 'Cuenta eliminada');
    v_insignias := v_insignias + 1;
  end loop;

  -- Fotos que quedan publicadas: las oficiales (cargadas como admin / licencia libre) y, si la
  -- persona lo pidió, sus aprobadas. Nunca las de una propuesta propia pendiente (se borra el lugar).
  select coalesce(array_agg(f.id), '{}'::uuid[]) into v_conservadas
    from public.fotos f
    join public.lugares l on l.id = f.lugar_id
   where f.subida_por = p_usuario
     and not (l.estado = 'pendiente' and l.propuesto_por is not distinct from p_usuario)
     and (f.origen in ('admin', 'licencia_libre') or (coalesce(p_conservar_fotos, false) and f.estado = 'aprobado'));

  -- Denuncias de terceros sobre contenido que se va: se cierran.
  update public.reportes
     set estado = 'resuelto',
         nota_admin = 'El contenido se eliminó junto con la cuenta de quien lo publicó.',
         revisado_en = now()
   where estado = 'abierto'
     and (
       (tipo = 'resena' and objetivo_id in (select id from public.resenas where usuario_id = p_usuario))
       or (tipo = 'foto' and objetivo_id in (
             select id from public.fotos where subida_por = p_usuario and not (id = any (v_conservadas))))
     );

  -- Denuncias que envió: quedan sin autor y sin su texto libre.
  update public.reportes set usuario_id = null, detalle = null where usuario_id = p_usuario;
  get diagnostics v_reportes = row_count;

  delete from public.solicitudes_lugar where usuario_id = p_usuario;
  get diagnostics v_solicitudes = row_count;

  -- El trigger resenas_recalcular actualiza valoraciones_lugar; resenas_internas cae en cascada.
  delete from public.resenas where usuario_id = p_usuario;
  get diagnostics v_resenas = row_count;

  -- El historial no tiene FK a perfiles: hay que borrarlo a mano.
  delete from public.votos_historial where usuario_id = p_usuario;
  get diagnostics v_historial = row_count;

  -- El trigger de conteo descuenta cada voto: los rankings quedan recalculados.
  delete from public.votos where usuario_id = p_usuario;
  get diagnostics v_votos = row_count;

  delete from public.fotos where subida_por = p_usuario and not (id = any (v_conservadas));
  get diagnostics v_fotos = row_count;

  update public.fotos
     set subida_por = null,
         autor = case when origen in ('admin', 'licencia_libre') then autor else null end
   where subida_por = p_usuario;
  get diagnostics v_fotos_anonimas = row_count;

  -- Propuestas: las pendientes se borran; las ya revisadas son datos de un comercio y quedan sin autor.
  delete from public.lugar_categorias where propuesto_por = p_usuario and estado = 'pendiente';
  update public.lugar_categorias set propuesto_por = null where propuesto_por = p_usuario;
  delete from public.lugares where propuesto_por = p_usuario and estado = 'pendiente';
  get diagnostics v_propuestas = row_count;
  update public.lugares set propuesto_por = null where propuesto_por = p_usuario;

  delete from public.limites_tasa where clave like '%:usuario:' || p_usuario::text;

  -- Auditoría: se conserva con el id interno, sin el texto libre que pudiera describir a la persona.
  update public.auditoria
     set detalle = detalle - 'motivo' - 'nota'
   where (entidad = 'perfiles' and entidad_id = p_usuario)
      or detalle ->> 'usuario_id' = p_usuario::text;

  update public.perfiles
     set nombre = null,
         avatar_url = null,
         eliminacion_en = coalesce(eliminacion_en, now())
   where id = p_usuario;

  v_conteos := jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'fotos_borradas', v_fotos,
    'fotos_sin_autor', v_fotos_anonimas,
    'propuestas_borradas', v_propuestas,
    'solicitudes', v_solicitudes,
    'reportes_anonimizados', v_reportes,
    'insignias', v_insignias
  );

  -- Constancia en la misma transacción: el script de restauración la usa para no revivir la cuenta,
  -- aunque después falle el borrado del acceso.
  if not exists (select 1 from public.auditoria where accion = 'cuenta.eliminar_datos' and entidad_id = p_usuario) then
    perform public.auditar('cuenta.eliminar_datos', 'perfiles', p_usuario, v_conteos, p_usuario);
  end if;

  return v_conteos;
end;
$$;

revoke execute on function public.eliminar_datos_usuario(uuid, boolean) from public, anon, authenticated;
grant  execute on function public.eliminar_datos_usuario(uuid, boolean) to service_role;
