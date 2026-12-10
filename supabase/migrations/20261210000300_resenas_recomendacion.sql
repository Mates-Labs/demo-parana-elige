-- =============================================================================
-- Paraná Elige · Migración 15: reseñas por recomendación (sin estrellas)
-- -----------------------------------------------------------------------------
-- Fase 2 · T3. Requiere las migraciones 1 a 14.
--
-- • Una reseña ahora es "Lo recomiendo / No lo recomiendo" + texto obligatorio
--   (10 a 500 caracteres) + hasta 3 aspectos de una lista cerrada.
-- • resenas.estrellas se conserva (pasa a ser nullable): nada se borra y se puede
--   volver al sistema de estrellas sin perder datos. Las reseñas viejas se
--   convierten (4 o 5 estrellas = recomienda) y las que no tenían texto se ocultan.
-- • valoraciones_lugar suma "recomiendan"; el promedio pasa a ser nullable.
-- • proteger_resena() (migración 7) y recalcular_valoracion() reemplazadas.
--   Nuevo en proteger_resena: no se puede reseñar un lugar propio (responsable o
--   quien lo propuso) y el texto no puede traer enlaces, correos ni teléfonos
--   (respaldo de la validación del servidor: la RLS deja insertar directo).
-- • resenas_publicas ampliada (recomienda, aspectos) al final de sus columnas.
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Columnas nuevas (todavía sin "not null": se completan más abajo)
-- -----------------------------------------------------------------------------
alter table public.resenas
  add column if not exists recomienda boolean,
  add column if not exists aspectos   text[] not null default '{}';

-- Las estrellas ya no se piden: pasan a ser opcionales (se conservan las existentes).
alter table public.resenas alter column estrellas drop not null;

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.resenas'::regclass and conname = 'resenas_aspectos_validos') then
    alter table public.resenas
      add constraint resenas_aspectos_validos
      check (
        cardinality(aspectos) <= 3
        and aspectos <@ array['atencion', 'precio', 'ambiente', 'calidad', 'limpieza', 'rapidez']::text[]
      );
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2) Valoraciones: "recomiendan" y promedio opcional
-- -----------------------------------------------------------------------------
alter table public.valoraciones_lugar
  add column if not exists recomiendan integer not null default 0 check (recomiendan >= 0);

alter table public.valoraciones_lugar alter column promedio drop not null;

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.valoraciones_lugar'::regclass and conname = 'valoraciones_recomiendan_rango') then
    alter table public.valoraciones_lugar
      add constraint valoraciones_recomiendan_rango check (recomiendan <= cantidad);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3) recalcular_valoracion(): mismo cuerpo que la migración 7, más "recomiendan".
--    El promedio queda en null si ninguna reseña publicada tiene estrellas.
-- -----------------------------------------------------------------------------
create or replace function public.recalcular_valoracion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lugar       uuid;
  v_promedio    numeric;
  v_cantidad    integer;
  v_recomiendan integer;
begin
  v_lugar := case when tg_op = 'DELETE' then old.lugar_id else new.lugar_id end;

  select round(avg(estrellas)::numeric, 1),
         count(*),
         count(*) filter (where recomienda)
    into v_promedio, v_cantidad, v_recomiendan
    from public.resenas
   where lugar_id = v_lugar and estado = 'publicada';

  if v_cantidad = 0 then
    delete from public.valoraciones_lugar where lugar_id = v_lugar;
  elsif exists (select 1 from public.lugares where id = v_lugar) then
    -- (el exists evita un error al borrar un lugar: sus reseñas se borran en cascada)
    insert into public.valoraciones_lugar (lugar_id, promedio, cantidad, recomiendan)
    values (v_lugar, v_promedio, v_cantidad, v_recomiendan)
    on conflict (lugar_id) do update
      set promedio = excluded.promedio,
          cantidad = excluded.cantidad,
          recomiendan = excluded.recomiendan;
  end if;
  return null;
end;
$$;

revoke execute on function public.recalcular_valoracion() from public, anon, authenticated;
grant  execute on function public.recalcular_valoracion() to service_role;

-- -----------------------------------------------------------------------------
-- 4) proteger_resena(): cuerpo de la migración 7 con estos cambios
--    a) la edición también se detecta por cambios en recomienda / aspectos;
--    b) no se puede reseñar un lugar propio (responsable o quien lo propuso);
--    c) el texto no puede traer enlaces, correos ni teléfonos (clientes comunes);
--    d) los aspectos se ordenan y se quitan los repetidos.
--    Se mantiene: cuenta con antigüedad mínima, Términos + 18, cuenta suspendida,
--    tope diario por persona (ajustes_resenas.resenas_por_dia_usuario),
--    pendiente/publicada según ajustes y bloqueo de campos de moderación.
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
    -- Enlaces, correos y teléfonos (8 o más dígitos, con un separador común entre dígitos).
    if new.texto ~* '(https?://|www\.)'
       or new.texto ~ '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+'
       or new.texto ~ '([0-9][ .()-]?){8,}' then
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

-- -----------------------------------------------------------------------------
-- 5) Reseñas existentes: conversión a recomendación (las filas de la migración 7).
--    4 o 5 estrellas = lo recomienda. Las que no tenían texto no cumplen el
--    formato nuevo (texto obligatorio): quedan ocultas con una nota para el admin.
--    Corre desde el editor SQL / servidor: el trigger no las filtra.
-- -----------------------------------------------------------------------------
update public.resenas
   set recomienda = (estrellas >= 4)
 where recomienda is null and estrellas is not null;

-- Sin estrellas ni recomendación no hay nada que convertir: se toma como "recomienda".
update public.resenas
   set recomienda = true
 where recomienda is null;

update public.resenas
   set estado = 'oculta',
       motivo_rechazo = 'Reseña anterior sin comentario: el formato nuevo pide una recomendación y un texto.'
 where texto is null and estado <> 'oculta';

alter table public.resenas alter column recomienda set not null;

do $$
begin
  -- El texto es obligatorio para toda reseña que no esté oculta (las viejas solo-estrellas quedan ocultas).
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.resenas'::regclass and conname = 'resenas_texto_obligatorio') then
    alter table public.resenas
      add constraint resenas_texto_obligatorio check (texto is not null or estado = 'oculta');
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6) Vista pública: mismas columnas de la migración 7 + recomienda y aspectos al final.
--    Sigue sin exponer usuario_id, email, avatar ni ip_hash. El autor nunca es un
--    correo: si el nombre del perfil trae una "@", se muestra "Anónimo".
--    Corre con los permisos de su dueño A PROPÓSITO (sin security_invoker), igual
--    que antes: el linter de Supabase la marca y es lo esperado.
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
  case
    when p.nombre is null or position('@' in p.nombre) > 0 then 'Anónimo'
    else coalesce(nullif(split_part(trim(p.nombre), ' ', 1), ''), 'Anónimo')
         || case
              when position(' ' in trim(p.nombre)) > 0
                then ' ' || upper(left(regexp_replace(trim(p.nombre), '^.*\s', ''), 1)) || '.'
              else ''
            end
  end as autor,
  r.recomienda,
  r.aspectos
from public.resenas r
join public.perfiles p on p.id = r.usuario_id
join public.lugares l on l.id = r.lugar_id and l.estado = 'aprobado'
where r.estado = 'publicada'
  and p.baneado_en is null;

revoke all on public.resenas_publicas from anon, authenticated;
grant select on public.resenas_publicas to anon, authenticated;
grant all on public.resenas_publicas to service_role;
