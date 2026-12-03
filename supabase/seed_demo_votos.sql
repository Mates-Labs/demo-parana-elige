-- =============================================================================
-- Lo Mejor de Paraná · Conteos de votos de DEMO (OPCIONAL)
-- -----------------------------------------------------------------------------
-- Sirve solo para ver los rankings "con vida" mientras desarrollan o graban
-- videos de prueba. Carga conteos inventados ÚNICAMENTE para los lugares de
-- EJEMPLO (es_ejemplo = true). No crea votos ni personas usuarias.
--
-- ⚠️ No lo corran en producción con lugares reales. Al ejecutar
--    select public.borrar_datos_ejemplo();
-- estos conteos se borran junto con los lugares de ejemplo.
-- =============================================================================

insert into public.conteo_votos (temporada_id, categoria_id, lugar_id, votos)
select
  t.id,
  lc.categoria_id,
  lc.lugar_id,
  -- Números variados pero estables entre corridas (se basan en el id).
  20 + abs(hashtext(lc.lugar_id::text || lc.categoria_id::text)) % 280
from public.temporadas t
join public.lugar_categorias lc on lc.estado = 'aprobado'
join public.lugares l on l.id = lc.lugar_id and l.es_ejemplo
where t.activa
on conflict (temporada_id, categoria_id, lugar_id) do nothing;
