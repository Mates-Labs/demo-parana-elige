-- =============================================================================
-- Paraná Elige · Migración 19: guardados "Quiero ir"
-- -----------------------------------------------------------------------------
-- Fase 3 · T5. Requiere las migraciones 1 a 18.
--
-- • guardados: lista privada de cada persona. Solo lugares publicados, máximo 200.
--   Nadie más la lee (tampoco un admin). Sin UPDATE.
-- • exportar_mis_datos() y eliminar_datos_usuario(): cuerpo de la migración 18
--   + los guardados (y los avisos por correo, si la migración 20 ya está).
--
-- Se puede correr más de una vez (idempotente). No borra datos al aplicarse.
-- =============================================================================

create table if not exists public.guardados (
  usuario_id  uuid not null references public.perfiles (id) on delete cascade,
  lugar_id    uuid not null references public.lugares (id) on delete cascade,
  creado_en   timestamptz not null default now(),
  primary key (usuario_id, lugar_id)
);

create index if not exists guardados_usuario_fecha_idx on public.guardados (usuario_id, creado_en desc);
create index if not exists guardados_lugar_idx on public.guardados (lugar_id);

alter table public.guardados enable row level security;

drop policy if exists "guardados: cada uno lee los suyos" on public.guardados;
create policy "guardados: cada uno lee los suyos"
  on public.guardados for select
  to authenticated
  using (usuario_id = (select auth.uid()));

drop policy if exists "guardados: cada uno guarda lugares publicados" on public.guardados;
create policy "guardados: cada uno guarda lugares publicados"
  on public.guardados for insert
  to authenticated
  with check (
    usuario_id = (select auth.uid())
    and exists (select 1 from public.lugares l where l.id = lugar_id and l.estado = 'aprobado')
  );

drop policy if exists "guardados: cada uno quita los suyos" on public.guardados;
create policy "guardados: cada uno quita los suyos"
  on public.guardados for delete
  to authenticated
  using (usuario_id = (select auth.uid()));

revoke all on public.guardados from anon, authenticated;
grant select, delete on public.guardados to authenticated;
-- Sin "creado_en": la fecha la pone la base.
grant insert (usuario_id, lugar_id) on public.guardados to authenticated;
grant all on public.guardados to service_role;

-- -----------------------------------------------------------------------------
-- Tope de 200 por persona (el servidor y la restauración de respaldos no aplican).
-- -----------------------------------------------------------------------------
create or replace function public.limitar_guardados()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_rol_cliente() then
    return new;
  end if;
  -- Serializa los altas de una misma persona: dos pedidos a la vez no pasan el tope.
  perform pg_advisory_xact_lock(hashtextextended('guardados:' || new.usuario_id::text, 0));
  -- Repetir uno ya guardado no cuenta (la clave primaria lo frena después).
  if exists (select 1 from public.guardados g where g.usuario_id = new.usuario_id and g.lugar_id = new.lugar_id) then
    return new;
  end if;
  if (select count(*) from public.guardados g where g.usuario_id = new.usuario_id) >= 200 then
    raise exception 'limite_guardados' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.limitar_guardados() from public, anon, authenticated;
grant  execute on function public.limitar_guardados() to service_role;

drop trigger if exists guardados_limitar on public.guardados;
create trigger guardados_limitar
  before insert on public.guardados
  for each row execute function public.limitar_guardados();

-- -----------------------------------------------------------------------------
-- exportar_mis_datos(): cuerpo de la migración 18 + guardados y avisos.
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
  v_avisos jsonb := '[]'::jsonb;
begin
  if v_id is null then
    raise exception 'Iniciá sesión para continuar.' using errcode = '42501';
  end if;

  -- avisos_correo llega con la migración 20 (20261220000200): consulta dinámica para que esta
  -- función sirva antes y después, sin importar el orden en que se vuelvan a correr las dos.
  if to_regclass('public.avisos_correo') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
               'tipo', a.tipo, 'lugar', a.datos ->> 'nombre', 'estado', a.estado,
               'creado_en', a.creado_en, 'enviado_en', a.enviado_en)
             order by a.creado_en), '[]'::jsonb)
        from public.avisos_correo a
       where a.usuario_id = $1
    $q$ into v_avisos using v_id;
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
        'avisos_correo', to_jsonb(p) -> 'avisos_correo',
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
    'guardados', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', l.nombre, 'guardado_en', g.creado_en)
             order by g.creado_en)
        from public.guardados g
        left join public.lugares l on l.id = g.lugar_id
       where g.usuario_id = v_id), '[]'::jsonb),
    'avisos_por_correo', v_avisos,
    'nota', 'No incluye la huella cifrada de tu IP (no permite identificarte sola y se borra a los 90 días), '
         || 'los contadores de límite de uso (se borran al día) ni los registros internos de moderación. '
         || 'Los contadores de clics de contacto y los reportes de errores no están asociados a ninguna cuenta.'
  );
end;
$$;

revoke execute on function public.exportar_mis_datos() from public, anon, authenticated;
grant  execute on function public.exportar_mis_datos() to authenticated;

-- -----------------------------------------------------------------------------
-- eliminar_datos_usuario(): cuerpo de la migración 18 + guardados y avisos.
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
  v_guardados         integer;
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

  delete from public.guardados where usuario_id = p_usuario;
  get diagnostics v_guardados = row_count;

  -- Avisos pendientes: que no salga ningún correo mientras la baja termina (tabla de la migración 20).
  if to_regclass('public.avisos_correo') is not null then
    execute 'delete from public.avisos_correo where usuario_id = $1' using p_usuario;
  end if;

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
    'insignias', v_insignias,
    'guardados', v_guardados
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
