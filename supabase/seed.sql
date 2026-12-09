-- =============================================================================
-- Paraná Elige · Datos iniciales: secciones, categorías y temporada
-- -----------------------------------------------------------------------------
-- Los slugs y los títulos son los de la interfaz (src/lib/simulacion/datos.ts,
-- DEF_SECCIONES). Los ~300 lugares van aparte, en seed_lugares_*.sql (lo genera
-- scripts/generar-seed-lugares.mjs).
--
-- Categorías activas al lanzamiento: pizzerias, hamburgueserias, cafeterias y
-- atardeceres. El resto queda inactiva (activa = false) y se abre de a una desde
-- el panel admin. Para activar todas de una vez (por ejemplo, en desarrollo):
--   update public.categorias set activa = true;
--
-- Se puede correr más de una vez: no duplica ni pisa lo que ya editó un admin.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Secciones
-- -----------------------------------------------------------------------------
insert into public.secciones (slug, nombre, descripcion, orden) values
  ('comidas',  'Comidas',  'Parrillas, pizzas, cafés y todo lo rico de la ciudad.',        1),
  ('paisajes', 'Paisajes', 'Atardeceres, playas y miradores sobre el río.',                2),
  ('lugares',  'Lugares',  'Plazas, parques y rincones con historia para pasar la tarde.', 3),
  ('salidas',  'Salidas',  'Bares, teatros, cines y planes para salir.',                   4)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Categorías (cada una es un ranking)
-- -----------------------------------------------------------------------------
insert into public.categorias (seccion_id, slug, nombre, titulo, activa, destacada, es_portada, orden)
select s.id, c.slug, c.nombre, c.titulo, c.activa, c.destacada, c.es_portada, c.orden
from (values
  ('comidas',  'restaurantes',    'Restaurantes',                  'El mejor lugar para comer en Paraná',                 false, true,  false, 1),
  ('comidas',  'parrillas',       'Parrillas',                     'La mejor parrilla de Paraná',                         false, false, false, 2),
  ('comidas',  'pizzerias',       'Pizzerías',                     'La mejor pizzería de Paraná',                         true,  false, false, 3),
  ('comidas',  'hamburgueserias', 'Hamburgueserías y lomiterías',  'La mejor hamburguesa o lomito de Paraná',             true,  false, false, 4),
  ('comidas',  'rotiserias',      'Rotiserías y para llevar',      'La mejor rotisería de Paraná',                        false, false, false, 5),
  ('comidas',  'cafeterias',      'Cafeterías',                    'La mejor cafetería de Paraná',                        true,  false, false, 6),
  ('comidas',  'panaderias',      'Panaderías y confiterías',      'La mejor panadería o confitería de Paraná',           false, false, false, 7),
  ('comidas',  'heladerias',      'Heladerías',                    'La mejor heladería de Paraná',                        false, false, false, 8),
  ('paisajes', 'atardeceres',     'Atardeceres',                   'El mejor lugar para ver el atardecer',                true,  true,  true,  1),
  ('paisajes', 'rio-y-playas',    'Río y playas',                  'El mejor lugar para estar en el río',                 false, false, false, 2),
  ('paisajes', 'miradores',       'Miradores',                     'El mejor mirador de Paraná',                          false, false, false, 3),
  ('lugares',  'plazas-y-parques','Plazas y parques',             'La mejor plaza o parque de Paraná',                   false, true,  false, 1),
  ('lugares',  'para-las-visitas','Para llevar visitas',           'Adónde llevar a alguien que viene de afuera',         false, false, false, 2),
  ('lugares',  'patrimonio',      'Historia y museos',             'El lugar con más historia de Paraná',                 false, false, false, 3),
  ('salidas',  'bares',           'Bares y cervecerías',           'El mejor bar de Paraná',                              false, true,  false, 1),
  ('salidas',  'teatro-y-cine',   'Teatro y cine',                 'El mejor lugar para ir a ver un espectáculo',         false, false, false, 2),
  ('salidas',  'para-una-cita',   'Para una cita',                 'El mejor lugar para una primera cita',                false, false, false, 3)
) as c(seccion, slug, nombre, titulo, activa, destacada, es_portada, orden)
join public.secciones s on s.slug = c.seccion
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Temporada 2026: abierta desde ya y sin fecha de cierre.
-- Ajustar termina_en desde el panel admin cuando se decida el cierre.
-- -----------------------------------------------------------------------------
insert into public.temporadas (slug, nombre, inicia_en, termina_en, activa)
values ('2026', 'Temporada 2026', null, null, true)
on conflict (slug) do nothing;
