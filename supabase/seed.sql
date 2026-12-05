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
  ('lugares',  'iconos-de-la-ciudad',   'Íconos de la ciudad',   'el mayor ícono de Paraná',       'Los lugares que todo el mundo asocia con Paraná.', '🏛️', false, false, 3),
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

-- -----------------------------------------------------------------------------
-- Descripción de cada sección
-- -----------------------------------------------------------------------------
update public.secciones set descripcion = d.descripcion
from (values
  ('comida',   'Milanesas, pizzas, helados y todo lo rico de la ciudad.'),
  ('paisajes', 'Atardeceres y vistas al río que no te podés perder.'),
  ('lugares',  'Plazas, parques, íconos y rincones para pasar la tarde.'),
  ('salidas',  'Bares y lugares para salir con amigos o en pareja.')
) as d(slug, descripcion)
where secciones.slug = d.slug and secciones.descripcion is null;

-- -----------------------------------------------------------------------------
-- Lugares REALES y públicos de Paraná (es_ejemplo = false).
-- Coordenadas verificadas con OpenStreetMap/Nominatim (diciembre 2026).
-- Son espacios públicos: no se inventan comercios. borrar_datos_ejemplo() NO
-- los borra.
-- -----------------------------------------------------------------------------
insert into public.lugares (slug, nombre, descripcion, direccion, barrio, lat, lng, estado, es_ejemplo)
values
  ('costanera-alta', 'Costanera Alta',
   'El paseo sobre la barranca del Parque Urquiza, con la vista más abierta al río Paraná y las islas.',
   'Parque Urquiza, Costanera Alta', 'Parque Urquiza', -31.7172393, -60.5374932, 'aprobado', false),
  ('costanera-baja', 'Costanera Baja',
   'La costanera al nivel del río: para caminar, andar en bici o tomar mate mirando pasar los barcos.',
   'Parque Urquiza, Costanera Baja', 'Parque Urquiza', -31.7205160, -60.5240824, 'aprobado', false),
  ('parque-urquiza', 'Parque Urquiza',
   'El gran parque de la ciudad, sobre las barrancas del río: senderos, escalinatas, miradores y sombra.',
   'Parque Urquiza', 'Parque Urquiza', -31.7192848, -60.5323456, 'aprobado', false),
  ('rosedal-parque-urquiza', 'Rosedal del Parque Urquiza',
   'Jardín de rosas dentro del Parque Urquiza, uno de los rincones más fotografiados de Paraná.',
   'Parque Urquiza', 'Parque Urquiza', -31.7184993, -60.5350991, 'aprobado', false),
  ('puerto-sanchez', 'Puerto Sánchez',
   'El barrio de pescadores junto al río, con sus botes, su costanera y atardeceres muy paranaenses.',
   'Puerto Sánchez', 'Puerto Sánchez', -31.7170748, -60.5122645, 'aprobado', false),
  ('mirador-bajada-grande', 'Mirador de Bajada Grande',
   'Mirador en la zona de Bajada Grande, al oeste de la ciudad, con vista al río y a las islas.',
   'Av. José Manuel de Estrada', 'Bajada Grande', -31.7088807, -60.5724593, 'aprobado', false),
  ('balneario-thompson', 'Balneario Thompson',
   'Playa sobre el río Paraná, paisaje protegido, ideal para las tardes de verano.',
   'Balneario Thompson', 'Puerto Sánchez', -31.7141385, -60.5087115, 'aprobado', false),
  ('playa-municipal', 'Playa Municipal',
   'La playa al pie del Parque Urquiza, a pasos de la Costanera.',
   'Playa Municipal', 'Parque Urquiza', -31.7162838, -60.5354502, 'aprobado', false),
  ('mirador-puerto-nuevo', 'Mirador de Puerto Nuevo',
   'Mirador sobre el río en el barrio Puerto Nuevo, junto a la Costanera Baja.',
   'Gregoria Matorras de San Martín', 'Puerto Nuevo', -31.7202733, -60.5233920, 'aprobado', false),
  ('tunel-subfluvial', 'Túnel Subfluvial',
   'El túnel Raúl Uranga – Carlos Sylvestre Begnis, que une Paraná con Santa Fe por debajo del río desde 1969.',
   'Túnel Subfluvial Raúl Uranga – Carlos Sylvestre Begnis', 'Puerto Sánchez', -31.7019358, -60.5037300, 'aprobado', false),
  ('catedral-de-parana', 'Catedral de Paraná',
   'La Catedral Metropolitana, frente a la Plaza 1° de Mayo, en el corazón del centro histórico.',
   'Monte Caseros y Urquiza, frente a Plaza 1° de Mayo', 'Centro', -31.7333209, -60.5286035, 'aprobado', false),
  ('plaza-1-de-mayo', 'Plaza 1° de Mayo',
   'La plaza principal de Paraná, con el monumento a San Martín, rodeada por la Catedral y el Palacio Municipal.',
   'Plaza 1° de Mayo', 'Centro', -31.7330143, -60.5297813, 'aprobado', false),
  ('plaza-alvear', 'Plaza Alvear',
   'Plaza arbolada del centro, rodeada de edificios históricos y museos.',
   'Plaza Alvear', 'Centro', -31.7278274, -60.5291208, 'aprobado', false),
  ('anfiteatro-hector-santangelo', 'Anfiteatro Héctor Santángelo',
   'El anfiteatro municipal del Parque Urquiza, escenario de recitales y festivales con el río de fondo.',
   'Parque Urquiza', 'Parque Urquiza', -31.7195010, -60.5323801, 'aprobado', false),
  ('parque-gazzano', 'Parque Gazzano',
   'Parque al sur de la ciudad, con espacios verdes para el picnic y la actividad al aire libre.',
   'Parque José Gazzano', 'Paraná Sur', -31.7676368, -60.5011804, 'aprobado', false)
on conflict (slug) do nothing;

insert into public.lugar_categorias (lugar_id, categoria_id, estado)
select l.id, c.id, 'aprobado'
from (values
  ('costanera-alta',               'mejor-atardecer'),
  ('costanera-alta',               'vista-al-rio'),
  ('costanera-baja',               'vista-al-rio'),
  ('costanera-baja',               'mejor-atardecer'),
  ('parque-urquiza',               'plazas-y-parques'),
  ('parque-urquiza',               'iconos-de-la-ciudad'),
  ('rosedal-parque-urquiza',       'plazas-y-parques'),
  ('rosedal-parque-urquiza',       'lugares-para-una-cita'),
  ('puerto-sanchez',               'mejor-atardecer'),
  ('puerto-sanchez',               'vista-al-rio'),
  ('mirador-bajada-grande',        'mejor-atardecer'),
  ('mirador-bajada-grande',        'rincones-escondidos'),
  ('balneario-thompson',           'vista-al-rio'),
  ('playa-municipal',              'vista-al-rio'),
  ('mirador-puerto-nuevo',         'mejor-atardecer'),
  ('mirador-puerto-nuevo',         'rincones-escondidos'),
  ('tunel-subfluvial',             'iconos-de-la-ciudad'),
  ('catedral-de-parana',           'iconos-de-la-ciudad'),
  ('plaza-1-de-mayo',              'plazas-y-parques'),
  ('plaza-1-de-mayo',              'iconos-de-la-ciudad'),
  ('plaza-alvear',                 'plazas-y-parques'),
  ('anfiteatro-hector-santangelo', 'iconos-de-la-ciudad'),
  ('parque-gazzano',               'plazas-y-parques')
) as x(lugar, categoria)
join public.lugares l on l.slug = x.lugar
join public.categorias c on c.slug = x.categoria
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Imágenes de licencia libre (Wikimedia Commons) para secciones y categorías.
-- Archivos optimizados en public/fotos/commons/. Siempre con crédito visible.
-- -----------------------------------------------------------------------------
update public.secciones set imagen_url = '/fotos/commons/milanesa-napolitana.webp', imagen_autor = 'Horacio Cambeiro', imagen_licencia = 'CC BY 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Milanesa_napolitana_argentina.jpg'
  where slug = 'comida' and imagen_url is null;
update public.secciones set imagen_url = '/fotos/commons/atardecer-rio.webp', imagen_autor = 'Argenz', imagen_licencia = 'CC BY-SA 4.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Parana_atardecer.JPG'
  where slug = 'paisajes' and imagen_url is null;
update public.secciones set imagen_url = '/fotos/commons/lapacho-rio-parque-urquiza.webp', imagen_autor = 'ANDY ABIR ALAN', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Parque_Urquiza_-_panoramio_(1).jpg'
  where slug = 'lugares' and imagen_url is null;
update public.secciones set imagen_url = '/fotos/commons/costanera-muelle-atardecer.webp', imagen_autor = 'Claudeo3000', imagen_licencia = 'CC BY-SA 4.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Costanera_de_Parana.jpg'
  where slug = 'salidas' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/milanesa-napolitana.webp', imagen_autor = 'Horacio Cambeiro', imagen_licencia = 'CC BY 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Milanesa_napolitana_argentina.jpg'
  where slug = 'milanesa' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/hamburguesa-casera.webp', imagen_autor = 'Horacio Cambeiro', imagen_licencia = 'CC BY-SA 4.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Hamburguesa_argentina_casera_con_papas_fritas.jpg'
  where slug = 'hamburguesa' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/pizza-muzzarella.webp', imagen_autor = 'Horacio Cambeiro', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Pizza_de_muzzarella_al_estilo_argentino_servida_sobre_tabla_de_madera.jpg'
  where slug = 'pizza' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/helados-cucurucho.webp', imagen_autor = 'AlphaLemur', imagen_licencia = 'CC BY-SA 4.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Ice_cream_in_cones.jpg'
  where slug = 'helado' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/sandwich-de-lomito.webp', imagen_autor = 'Gorivero', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Sandwich_de_lomito.jpg'
  where slug = 'lomito' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/cafe-con-medialunas.webp', imagen_autor = 'Ivanmartinez', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Caf%C3%A9_y_medialunas_en_Buenos_Aires.jpg'
  where slug = 'cafe' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/hero-atardecer-costanera.webp', imagen_autor = 'emiliokuffer', imagen_licencia = 'CC BY-SA 2.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Paran%C3%A1,_Entre_R%C3%ADos,_Argentina_(6252544599).jpg'
  where slug = 'mejor-atardecer' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/islas-desde-parque-urquiza.webp', imagen_autor = 'ANDY ABIR ALAN', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Panorama_islas_desde_Parque_Urquiza_-_panoramio.jpg'
  where slug = 'vista-al-rio' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/lapacho-parque-urquiza.webp', imagen_autor = 'ANDY ABIR ALAN', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(703).jpg'
  where slug = 'plazas-y-parques' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/puente-parque-urquiza.webp', imagen_autor = 'ANDY ABIR ALAN', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(968).jpg'
  where slug = 'rincones-escondidos' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/catedral-frente.webp', imagen_autor = 'Alcirita', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_R%C3%ADos,_Argentina..JPG'
  where slug = 'iconos-de-la-ciudad' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/costanera-noche.webp', imagen_autor = 'Jorge Suarez Verdier', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Ciudad_de_Paran%C3%A1,_Vista_Nocturna_de_la_Costanera,_Enero_2010.jpg'
  where slug = 'bares' and imagen_url is null;
update public.categorias set imagen_url = '/fotos/commons/perfil-de-parana.webp', imagen_autor = 'Gunnar Wolf', imagen_licencia = 'CC BY-SA 3.0', imagen_fuente_url = 'https://commons.wikimedia.org/wiki/File:Perfil_de_Paran%C3%A1.JPG'
  where slug = 'lugares-para-una-cita' and imagen_url is null;

-- -----------------------------------------------------------------------------
-- Fotos de licencia libre de los lugares REALES (espacios públicos). Quedan
-- aprobadas, con autor, licencia y fuente. La ruta empieza con "/" porque el
-- archivo vive en public/ (las fotos de la gente van al bucket "fotos").
-- -----------------------------------------------------------------------------
insert into public.fotos (lugar_id, ruta, ancho, alto, texto_alt, estado, es_portada, autor, licencia, fuente_url)
select l.id, x.ruta, x.ancho, x.alto, x.texto_alt, 'aprobado', x.es_portada, x.autor, x.licencia, x.fuente_url
from (values
  ('costanera-alta', '/fotos/commons/barranca-parque-urquiza.webp', 1600, 899, 'Baranda de la Costanera Alta con el río y las islas de fondo', true, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(90).jpg'),
  ('costanera-alta', '/fotos/commons/costanera-alta.webp', 1600, 1200, 'Calle de la costanera entre árboles, con edificios de la ciudad', false, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:COSTANERA_PARANA_-_panoramio.jpg'),
  ('costanera-baja', '/fotos/commons/costanera-baja.webp', 1600, 1200, 'Paseo de la Costanera Baja junto al río Paraná', true, 'Marcos Combet', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Costanera_de_Parana_(Entre_R%C3%ADos)_001.jpg'),
  ('parque-urquiza', '/fotos/commons/arboleda-parque-urquiza.webp', 1600, 911, 'Arboleda y césped del Parque Urquiza en primavera', true, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Parque_Urquiza_-_panoramio.jpg'),
  ('parque-urquiza', '/fotos/commons/lapacho-rio-parque-urquiza.webp', 1600, 1200, 'Lapacho en flor sobre la barranca, con el río de fondo', false, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Parque_Urquiza_-_panoramio_(1).jpg'),
  ('parque-urquiza', '/fotos/commons/paseo-parque-urquiza.webp', 1600, 899, 'Paseo arbolado dentro del Parque Urquiza', false, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Paseo,_Parque_Urquiza_-_panoramio.jpg'),
  ('parque-urquiza', '/fotos/commons/puente-parque-urquiza.webp', 1600, 1200, 'Puente de piedra almenado entre los árboles del parque', false, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(968).jpg'),
  ('mirador-bajada-grande', '/fotos/commons/bajada-grande.webp', 1600, 899, 'Árboles y arena frente al río en Bajada Grande', true, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Bajada_grande_-_panoramio.jpg'),
  ('tunel-subfluvial', '/fotos/commons/entrada-tunel-subfluvial.webp', 1600, 1067, 'Acceso al Túnel Subfluvial del lado de Paraná', true, 'Consejo General de Educación de Entre Ríos', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Aprender_(Entre_R%C3%ADos)_-_Tunel_subfluvial_(22).jpg'),
  ('tunel-subfluvial', '/fotos/commons/torre-tunel-subfluvial.webp', 1600, 1067, 'Torre de ventilación de hormigón del Túnel Subfluvial', false, 'Consejo General de Educación de Entre Ríos', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Aprender_(Entre_R%C3%ADos)_-_Tunel_subfluvial_(13).jpg'),
  ('catedral-de-parana', '/fotos/commons/catedral-frente.webp', 1600, 1060, 'Fachada blanca de la Catedral de Paraná con sus dos torres', true, 'Alcirita', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_R%C3%ADos,_Argentina..JPG'),
  ('catedral-de-parana', '/fotos/commons/catedral-plaza.webp', 1600, 1067, 'La Catedral vista desde la plaza al atardecer', false, 'Ariel Caudis', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Catedral_de_Parana.JPG'),
  ('plaza-1-de-mayo', '/fotos/commons/plaza-1-de-mayo.webp', 1600, 1199, 'Monumento a San Martín en la Plaza 1° de Mayo, con la Catedral detrás', true, 'Agustingagliardone', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_Rios.JPG'),
  ('anfiteatro-hector-santangelo', '/fotos/commons/anfiteatro-gradas.webp', 1600, 899, 'Gradas de piedra del anfiteatro del Parque Urquiza', true, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(376).jpg'),
  ('anfiteatro-hector-santangelo', '/fotos/commons/anfiteatro-parque-urquiza.webp', 1600, 696, 'Escalinata del anfiteatro rodeada de vegetación', false, 'ANDY ABIR ALAN', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Anfiteatro,_Parque_Urquiza,_Parana_-_panoramio.jpg')
) as x(lugar, ruta, ancho, alto, texto_alt, es_portada, autor, licencia, fuente_url)
join public.lugares l on l.slug = x.lugar
on conflict (ruta) do nothing;
