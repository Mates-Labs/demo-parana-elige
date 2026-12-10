-- =============================================================================
-- Paraná Elige · Migración 10: límites duros de propuestas y fotos de usuarios
-- -----------------------------------------------------------------------------
-- El plan gratis de Supabase da 1 GB de Storage: lo que suben las personas se
-- limita en la base misma, además de en el servidor y en el navegador.
--   • fotos-pendientes: máx. 300 KB por archivo, solo WebP o JPEG. El navegador
--     comprime a ~150 KB; el tope del bucket frena a quien se saltee la app.
--   • Una sola foto pendiente por persona y por lugar.
--   • Máx. 3 fotos por persona cada 24 h y 5 propuestas de lugar cada 24 h
--     (la cuenta cuenta lo enviado aunque se haya rechazado o retirado después).
--   El límite de 20 fotos pendientes por persona ya existe (migración 1).
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Bucket de fotos pendientes: tope de peso y tipos
-- (las policies de la migración 4 no cambian)
-- -----------------------------------------------------------------------------
update storage.buckets
   set file_size_limit = 307200,
       allowed_mime_types = array['image/webp', 'image/jpeg']
 where id = 'fotos-pendientes';

-- -----------------------------------------------------------------------------
-- Una foto pendiente por persona y por lugar
-- -----------------------------------------------------------------------------
create unique index if not exists fotos_una_pendiente_por_usuario_y_lugar
  on public.fotos (lugar_id, subida_por)
  where estado = 'pendiente' and subida_por is not null;

-- -----------------------------------------------------------------------------
-- Tope diario de aportes por persona (solo para personas comunes; admins y el
-- servidor no tienen tope). El texto del error lo muestra la app tal cual.
-- -----------------------------------------------------------------------------
create or replace function public.limitar_aportes_diarios()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_enviados integer;
  v_maximo   integer;
begin
  if not public.es_rol_cliente() or public.es_admin() then
    return new;
  end if;

  if tg_table_name = 'fotos' then
    v_maximo := 3;
    select count(*) into v_enviados from public.fotos
     where subida_por = auth.uid() and creado_en > now() - interval '24 hours';
  else
    v_maximo := 5;
    select count(*) into v_enviados from public.lugares
     where propuesto_por = auth.uid() and creado_en > now() - interval '24 hours';
  end if;

  if v_enviados >= v_maximo then
    raise exception 'Llegaste al límite de % envíos por día. Probá de nuevo mañana.', v_maximo
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists fotos_limitar_diarias on public.fotos;
create trigger fotos_limitar_diarias
  before insert on public.fotos
  for each row execute function public.limitar_aportes_diarios();

drop trigger if exists lugares_limitar_diarias on public.lugares;
create trigger lugares_limitar_diarias
  before insert on public.lugares
  for each row execute function public.limitar_aportes_diarios();

revoke execute on function public.limitar_aportes_diarios() from public, anon, authenticated;
grant  execute on function public.limitar_aportes_diarios() to service_role;
