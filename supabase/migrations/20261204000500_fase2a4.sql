-- =============================================================================
-- Lo Mejor de Paraná · Migración 5: fases 2 a 4
-- -----------------------------------------------------------------------------
-- • Imágenes de portada (secciones y categorías) con crédito de la foto.
-- • Créditos en "fotos" (autor, licencia, fuente) para fotos de licencia libre.
-- • Descripción de las secciones.
-- • Cada persona puede leer SU historial de votos (pestaña Actividad).
-- • resumen_admin(): números del panel admin en una sola llamada.
-- • Realtime: asegura que conteo_votos esté en la publicación supabase_realtime.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Secciones: descripción + imagen de portada con crédito
-- -----------------------------------------------------------------------------
alter table public.secciones
  add column if not exists descripcion        text check (char_length(descripcion) <= 200),
  add column if not exists imagen_url         text check (imagen_url ~ '^(/|https://)'),
  add column if not exists imagen_autor       text check (char_length(imagen_autor) <= 120),
  add column if not exists imagen_licencia    text check (char_length(imagen_licencia) <= 60),
  add column if not exists imagen_fuente_url  text check (imagen_fuente_url ~ '^https://');

-- -----------------------------------------------------------------------------
-- Categorías: imagen de portada con crédito (la usa el inicio y el ranking
-- mientras el ganador no tenga foto propia).
-- -----------------------------------------------------------------------------
alter table public.categorias
  add column if not exists imagen_url         text check (imagen_url ~ '^(/|https://)'),
  add column if not exists imagen_autor       text check (char_length(imagen_autor) <= 120),
  add column if not exists imagen_licencia    text check (char_length(imagen_licencia) <= 60),
  add column if not exists imagen_fuente_url  text check (imagen_fuente_url ~ '^https://');

-- -----------------------------------------------------------------------------
-- Fotos: crédito. Las fotos de la gente quedan con autor = su nombre (o null);
-- las de licencia libre (Wikimedia Commons) llevan autor, licencia y fuente.
-- -----------------------------------------------------------------------------
alter table public.fotos
  add column if not exists autor       text check (char_length(autor) <= 120),
  add column if not exists licencia    text check (char_length(licencia) <= 60),
  add column if not exists fuente_url  text check (fuente_url ~ '^https://');

-- -----------------------------------------------------------------------------
-- votos_historial: cada persona ve el suyo (pestaña "Actividad" de Mi cuenta).
-- No incluye ip_hash en la lectura de la app (se seleccionan columnas puntuales).
-- -----------------------------------------------------------------------------
drop policy if exists "votos_historial: cada uno ve el suyo" on public.votos_historial;
create policy "votos_historial: cada uno ve el suyo"
  on public.votos_historial for select
  to authenticated
  using (usuario_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- resumen_admin(): totales del panel. Solo admins.
-- -----------------------------------------------------------------------------
create or replace function public.resumen_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_temporada uuid;
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede ver el resumen.' using errcode = '42501';
  end if;

  select id into v_temporada from public.temporadas where activa limit 1;

  return jsonb_build_object(
    'temporada_id',          v_temporada,
    'votos_temporada',       (select count(*) from public.votos where temporada_id = v_temporada and not anulado),
    'votos_anulados',        (select count(*) from public.votos where temporada_id = v_temporada and anulado),
    'votos_ultimas_24h',     (select count(*) from public.votos_historial where creado_en > now() - interval '24 hours'),
    'personas_votaron',      (select count(distinct usuario_id) from public.votos where temporada_id = v_temporada and not anulado),
    'personas_registradas',  (select count(*) from public.perfiles),
    'lugares_aprobados',     (select count(*) from public.lugares where estado = 'aprobado'),
    'lugares_pendientes',    (select count(*) from public.lugares where estado = 'pendiente'),
    'categorias_pendientes', (select count(*) from public.lugar_categorias where estado = 'pendiente'),
    'fotos_pendientes',      (select count(*) from public.fotos where estado = 'pendiente'),
    'alertas_abiertas',      (select count(*) from public.alertas_votos where estado = 'abierta')
  );
end;
$$;

revoke execute on function public.resumen_admin() from public, anon;
grant  execute on function public.resumen_admin() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Realtime: conteo_votos tiene que estar en la publicación (idempotente).
-- REPLICA IDENTITY FULL para que los eventos UPDATE traigan la fila completa.
-- -----------------------------------------------------------------------------
alter table public.conteo_votos replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conteo_votos'
  ) then
    alter publication supabase_realtime add table public.conteo_votos;
  end if;
end;
$$;
