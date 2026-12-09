-- =============================================================================
-- Paraná Elige · Migración 11: contador de uso de almacenamiento (solo admin)
-- -----------------------------------------------------------------------------
-- uso_almacenamiento(): suma el peso de los archivos de Storage (metadata->size
-- de storage.objects, por bucket) y el tamaño de la base. El panel admin lo
-- muestra con un aviso al pasar 700 MB de Storage (el plan gratis da 1 GB y
-- 500 MB de base). SECURITY DEFINER porque storage.objects no se puede leer
-- con los permisos de una persona común; adentro se exige ser admin.
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

create or replace function public.uso_almacenamiento()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_buckets jsonb;
  v_total   bigint;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede ver el uso de almacenamiento.' using errcode = '42501';
  end if;

  select coalesce(sum(bytes), 0),
         coalesce(jsonb_object_agg(bucket_id, jsonb_build_object('bytes', bytes, 'archivos', archivos)), '{}'::jsonb)
    into v_total, v_buckets
    from (
      select bucket_id,
             coalesce(sum((metadata ->> 'size')::bigint), 0) as bytes,
             count(*) filter (where metadata ->> 'size' is not null) as archivos
        from storage.objects
       group by bucket_id
    ) t;

  return jsonb_build_object(
    'storage_bytes',         v_total,
    'por_bucket',            v_buckets,
    'db_bytes',              pg_database_size(current_database()),
    'storage_limite_bytes',  1073741824,   -- 1 GB (plan gratis)
    'db_limite_bytes',       536870912,    -- 500 MB (plan gratis)
    'aviso_storage_bytes',   734003200     -- 700 MB
  );
end;
$$;

revoke execute on function public.uso_almacenamiento() from public, anon;
grant  execute on function public.uso_almacenamiento() to authenticated, service_role;
