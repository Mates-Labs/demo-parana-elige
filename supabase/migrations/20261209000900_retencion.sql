-- =============================================================================
-- Paraná Elige · Migración 9: retención de datos y actividad semanal
-- -----------------------------------------------------------------------------
-- • votos_semana: votos vigentes de los últimos 7 días por lugar y categoría
--   (solo conteos; votos_historial sigue siendo de acceso restringido).
-- • aplicar_retencion(): la llama /api/cron/diario con la clave secreta.
--   Anula hashes de IP viejos y purga datos vencidos (sin pg_cron).
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Actividad semanal pública.
-- Cuenta solo votos que siguen vigentes (no anulados y no cambiados a otro lugar),
-- de la temporada activa y de lugares aprobados. Corre con los permisos de su
-- dueño A PROPÓSITO: expone solo agregados, nunca usuarios ni IPs.
-- -----------------------------------------------------------------------------
create or replace view public.votos_semana as
select
  h.categoria_id,
  h.lugar_id,
  count(*)::integer as votos
from public.votos_historial h
join public.votos v
  on v.id = h.voto_id
 and v.lugar_id = h.lugar_id
 and not v.anulado
join public.lugares l
  on l.id = h.lugar_id
 and l.estado = 'aprobado'
join public.temporadas t
  on t.id = h.temporada_id
 and t.activa
where h.creado_en > now() - interval '7 days'
group by h.categoria_id, h.lugar_id;

revoke all on public.votos_semana from anon, authenticated;
grant select on public.votos_semana to anon, authenticated;
grant all on public.votos_semana to service_role;

-- -----------------------------------------------------------------------------
-- Retención
--   hash de IP (votos, historial, reseñas) ... 90 días
--   limites_tasa ................................ 1 día
--   auditoría ................................... 24 meses
--   reportes resueltos o descartados ............ 12 meses
--   reseñas rechazadas .......................... 12 meses
-- Devuelve cuántas filas tocó cada regla.
-- -----------------------------------------------------------------------------
create or replace function public.aplicar_retencion()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_votos      integer;
  v_historial  integer;
  v_resenas    integer;
  v_limites    integer;
  v_auditoria  integer;
  v_reportes   integer;
  v_rechazadas integer;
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

  return jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'limites', v_limites,
    'auditoria', v_auditoria,
    'reportes', v_reportes,
    'resenas_rechazadas', v_rechazadas
  );
end;
$$;

revoke execute on function public.aplicar_retencion() from public, anon, authenticated;
grant  execute on function public.aplicar_retencion() to service_role;
