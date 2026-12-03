-- =============================================================================
-- Lo Mejor de Paraná · Datos de EJEMPLO
-- -----------------------------------------------------------------------------
-- ⚠️ TODOS los lugares de este archivo son FICTICIOS ("Bar Ejemplo 1", etc.),
-- están marcados con es_ejemplo = true y la web los muestra con un cartel
-- "EJEMPLO". No tienen Instagram ni WhatsApp para no apuntar a cuentas reales.
--
-- Las secciones, categorías y la temporada sí son las reales del proyecto.
-- Para borrar todos los lugares de ejemplo antes del lanzamiento:
--   select public.borrar_datos_ejemplo();
--
-- Se puede correr más de una vez: no duplica nada.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Secciones
-- -----------------------------------------------------------------------------
insert into public.secciones (slug, nombre, emoji, orden) values
  ('comida',   'Comida',   '🍽️', 1),
  ('paisajes', 'Paisajes', '🌅', 2),
  ('lugares',  'Lugares',  '🌳', 3),
  ('salidas',  'Salidas',  '🍻', 4)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Categorías
-- -----------------------------------------------------------------------------
insert into public.categorias
  (seccion_id, slug, nombre, titulo, descripcion, emoji, activa, destacada, es_portada, orden)
select s.id, c.slug, c.nombre, c.titulo, c.descripcion, c.emoji, true, c.destacada, c.es_portada, c.orden
from (values
  ('comida',   'milanesa',              'Milanesa',              'la mejor milanesa',              'La que te pedirías todos los domingos.',          '🥩', true,  false, 1),
  ('comida',   'hamburguesa',           'Hamburguesa',           'la mejor hamburguesa',           'Doble, triple o simple: la que más te gusta.',    '🍔', true,  false, 2),
  ('comida',   'pizza',                 'Pizza',                 'la mejor pizza',                 'De molde, a la piedra o al corte.',               '🍕', true,  false, 3),
  ('comida',   'helado',                'Helado',                'el mejor helado',                'Para la tarde de calor en la costanera.',         '🍦', true,  false, 4),
  ('comida',   'lomito',                'Lomito',                'el mejor lomito',                'Completo, con todo.',                             '🥪', false, false, 5),
  ('comida',   'cafe',                  'Café',                  'el mejor café',                  'Para la mañana, la merienda o para charlar.',     '☕', false, false, 6),
  ('paisajes', 'mejor-atardecer',       'Mejor atardecer',       'el mejor atardecer',             'Donde el sol se esconde más lindo sobre el río.', '🌅', true,  true,  1),
  ('paisajes', 'vista-al-rio',          'Vista al río',          'la mejor vista al río',          'El balcón perfecto para mirar el Paraná.',        '🌊', false, false, 2),
  ('lugares',  'plazas-y-parques',      'Plazas y parques',      'la mejor plaza o parque',        'Para el mate, el picnic o salir a correr.',       '🌳', true,  false, 1),
  ('lugares',  'rincones-escondidos',   'Rincones escondidos',   'el mejor rincón escondido',      'Esos lugares que pocos conocen.',                 '🗺️', false, false, 2),
  ('salidas',  'bares',                 'Bares',                 'el mejor bar',                   'Para la previa, el after o la juntada.',          '🍻', true,  false, 1),
  ('salidas',  'lugares-para-una-cita', 'Lugares para una cita', 'el mejor lugar para una cita',   'Para quedar bien en la primera salida.',          '💘', false, false, 2)
) as c(seccion, slug, nombre, titulo, descripcion, emoji, destacada, es_portada, orden)
join public.secciones s on s.slug = c.seccion
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Temporada inicial (abierta desde ya y hasta fin de 2027)
-- -----------------------------------------------------------------------------
insert into public.temporadas (slug, nombre, inicia_en, termina_en, activa)
values ('2027', 'Temporada 2027', null, '2028-01-01 00:00:00-03', true)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Lugares de EJEMPLO (5 por tipo). Coordenadas repartidas dentro de Paraná:
-- los paisajes cerca de la costa y el resto en la zona urbana.
-- -----------------------------------------------------------------------------
do $$
declare
  r          record;
  i          integer;
  v_tipo     integer := 0;
  v_cat      uuid;
  v_lugar    uuid;
  v_lat      double precision;
  v_lng      double precision;
  v_barrios  text[] := array['Centro', 'Parque Urquiza', 'Bajada Grande', 'Puerto Sánchez', 'San Agustín'];
begin
  for r in
    select * from (values
      ('milanesa',              'Milanesería Ejemplo',   'milaneseria-ejemplo',   false),
      ('hamburguesa',           'Hamburguesería Ejemplo','hamburgueseria-ejemplo',false),
      ('pizza',                 'Pizzería Ejemplo',      'pizzeria-ejemplo',      false),
      ('helado',                'Heladería Ejemplo',     'heladeria-ejemplo',     false),
      ('lomito',                'Lomitería Ejemplo',     'lomiteria-ejemplo',     false),
      ('cafe',                  'Café Ejemplo',          'cafe-ejemplo',          false),
      ('mejor-atardecer',       'Mirador Ejemplo',       'mirador-ejemplo',       true),
      ('vista-al-rio',          'Balcón Ejemplo',        'balcon-ejemplo',        true),
      ('plazas-y-parques',      'Plaza Ejemplo',         'plaza-ejemplo',         false),
      ('rincones-escondidos',   'Rincón Ejemplo',        'rincon-ejemplo',        false),
      ('bares',                 'Bar Ejemplo',           'bar-ejemplo',           false),
      ('lugares-para-una-cita', 'Resto Ejemplo',         'resto-ejemplo',         false)
    ) as t(categoria, nombre, slug, costa)
  loop
    v_tipo := v_tipo + 1;
    select id into v_cat from public.categorias where slug = r.categoria;

    for i in 1..5 loop
      if r.costa then
        -- Franja cercana a la costa del río (zona norte de la ciudad).
        v_lat := -31.7265 - (i % 2) * 0.002;
        v_lng := -60.512 - ((i * 3 + v_tipo) % 8) * 0.0045;
      else
        v_lat := -31.735 - ((i + v_tipo) % 5) * 0.0055;
        v_lng := -60.505 - ((i * 7 + v_tipo * 3) % 10) * 0.0042;
      end if;

      insert into public.lugares
        (slug, nombre, descripcion, direccion, barrio, lat, lng, estado, es_ejemplo)
      values (
        r.slug || '-' || i,
        r.nombre || ' ' || i,
        'Lugar de EJEMPLO para probar la web. No es un comercio ni un lugar real.',
        'Calle Ejemplo ' || (100 * i + v_tipo * 7),
        v_barrios[1 + ((i + v_tipo) % 5)],
        v_lat,
        v_lng,
        'aprobado',
        true
      )
      on conflict (slug) do nothing
      returning id into v_lugar;

      if v_lugar is not null then
        insert into public.lugar_categorias (lugar_id, categoria_id, estado)
        values (v_lugar, v_cat, 'aprobado')
        on conflict do nothing;
      end if;
    end loop;
  end loop;
end;
$$;

-- Un mismo lugar en varios rankings (como pasaría en la vida real):
-- algunos bares y cafés también compiten en "Lugares para una cita",
-- y algunos miradores también en "Vista al río".
insert into public.lugar_categorias (lugar_id, categoria_id, estado)
select l.id, c.id, 'aprobado'
from public.lugares l
join public.categorias c on c.slug = 'lugares-para-una-cita'
where l.slug in ('bar-ejemplo-1', 'bar-ejemplo-2', 'cafe-ejemplo-1', 'cafe-ejemplo-2')
on conflict do nothing;

insert into public.lugar_categorias (lugar_id, categoria_id, estado)
select l.id, c.id, 'aprobado'
from public.lugares l
join public.categorias c on c.slug = 'vista-al-rio'
where l.slug in ('mirador-ejemplo-1', 'mirador-ejemplo-2', 'mirador-ejemplo-3')
on conflict do nothing;
