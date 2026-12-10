-- =============================================================================
-- Paraná Elige · Migración 14: búsqueda global
-- -----------------------------------------------------------------------------
-- • Extensiones pg_trgm y unaccent (esquema "extensions", ya vienen en Supabase).
-- • normalizar_busqueda(text): minúsculas, sin tildes ni signos (solo a-z, 0-9 y
--   espacios). Es el mismo criterio para lo guardado y para lo que escribe la persona.
-- • lugares.busqueda: texto normalizado (nombre, dirección, barrio, rubro, etiquetas),
--   siempre recalculado por trigger (nadie puede escribirlo a mano) + backfill.
-- • Índice GIN trigram parcial (solo lugares aprobados).
-- • buscar(p_q, p_limite): RPC estable, "security invoker" (la RLS ya deja ver solo lo
--   aprobado y las categorías activas). Devuelve
--   { lugares: [...], categorias: [...] }. No registra qué se busca.
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

create extension if not exists pg_trgm  with schema extensions;
create extension if not exists unaccent with schema extensions;

-- -----------------------------------------------------------------------------
-- Normalización (la envoltura "immutable" es el patrón estándar para poder usar
-- unaccent en columnas/índices: el diccionario no cambia en la vida de la base).
-- -----------------------------------------------------------------------------
create or replace function public.normalizar_busqueda(p_texto text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_texto, ''))),
      '[^a-z0-9]+', ' ', 'g'
    )
  );
$$;

-- -----------------------------------------------------------------------------
-- lugares.busqueda + trigger (se recalcula en CADA insert/update: así tampoco se
-- puede alterar a mano desde la API aunque una persona edite su propuesta pendiente)
-- -----------------------------------------------------------------------------
alter table public.lugares add column if not exists busqueda text not null default '';

create or replace function public.lugares_actualizar_busqueda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.busqueda := public.normalizar_busqueda(
    concat_ws(' ', new.nombre, new.barrio, new.direccion, new.rubro, array_to_string(new.etiquetas, ' '))
  );
  return new;
end;
$$;

drop trigger if exists lugares_busqueda on public.lugares;
create trigger lugares_busqueda
  before insert or update on public.lugares
  for each row execute function public.lugares_actualizar_busqueda();

-- Backfill (el trigger calcula el valor; solo se tocan las filas todavía vacías).
update public.lugares set busqueda = '' where busqueda = '';

create index if not exists lugares_busqueda_trgm
  on public.lugares using gin (busqueda extensions.gin_trgm_ops)
  where estado = 'aprobado';

-- -----------------------------------------------------------------------------
-- buscar(): lugares (hasta p_limite, máx. 8) y categorías activas (hasta 4).
--  * Todas las palabras tienen que aparecer, en el texto del lugar o en el nombre de
--    una de sus categorías activas ("pizzería" encuentra a Las Vegas por su rubro).
--  * Con UNA sola palabra se tolera un error de tipeo (word_similarity >= 0,45):
--    "pizzeriaa" y "pizza" encuentran "Pizzerías".
--  * Orden: empieza con lo escrito, similitud, votos totales (popularidad), nombre.
--  * Largo de la consulta fuera de 2..60 => listas vacías (la API ya responde 400).
--  * La consulta se normaliza a [a-z0-9 ]: no hay comodines (% _ \) que escapar.
-- -----------------------------------------------------------------------------
create or replace function public.buscar(p_q text, p_limite integer default 8)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_crudo      text := btrim(coalesce(p_q, ''));
  v_q          text;
  v_terminos   text[];
  v_uno        boolean;
  v_limite     integer := least(greatest(coalesce(p_limite, 8), 1), 8);
  v_lugares    jsonb;
  v_categorias jsonb;
begin
  if char_length(v_crudo) < 2 or char_length(v_crudo) > 60 then
    return jsonb_build_object('lugares', '[]'::jsonb, 'categorias', '[]'::jsonb);
  end if;

  v_q := public.normalizar_busqueda(v_crudo);
  if char_length(v_q) < 2 then
    return jsonb_build_object('lugares', '[]'::jsonb, 'categorias', '[]'::jsonb);
  end if;

  -- Hasta 5 palabras (más no aportan y encarecen la consulta).
  v_terminos := (string_to_array(v_q, ' '))[1:5];
  v_uno := cardinality(v_terminos) = 1;

  -- Categorías activas con su nombre normalizado (tabla chica, sin índice).
  with cats as (
    select c.id, c.slug, c.nombre, c.orden, s.nombre as seccion, s.slug as seccion_slug,
           public.normalizar_busqueda(c.nombre) as n
    from public.categorias c
    join public.secciones s on s.id = c.seccion_id
    where c.activa
  ),
  hallados as (
    select l.id, l.slug, l.nombre, l.barrio, l.rubro, l.busqueda
    from public.lugares l
    where l.estado = 'aprobado'
      and not exists (
        select 1
        from unnest(v_terminos) as t(palabra)
        where not (
          l.busqueda like '%' || t.palabra || '%'
          or exists (
            select 1
            from public.lugar_categorias lc
            join cats on cats.id = lc.categoria_id
            where lc.lugar_id = l.id and lc.estado = 'aprobado' and cats.n like '%' || t.palabra || '%'
          )
          or (v_uno and extensions.word_similarity(t.palabra, l.busqueda) >= 0.45)
        )
      )
  ),
  ordenados as (
    select h.*,
           (h.busqueda like v_terminos[1] || '%')                                  as prefijo,
           extensions.word_similarity(v_q, h.busqueda)                             as similitud,
           (select coalesce(sum(cv.votos), 0) from public.conteo_votos cv where cv.lugar_id = h.id) as votos
    from hallados h
    order by prefijo desc, similitud desc, votos desc, h.nombre
    limit v_limite
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'tipo', 'lugar',
        'slug', o.slug,
        'nombre', o.nombre,
        'barrio', o.barrio,
        'rubro', o.rubro,
        'detalle', nullif(concat_ws(' · ', o.barrio, o.rubro), ''),
        'categoria', (
          select jsonb_build_object('slug', c.slug, 'nombre', c.nombre)
          from public.lugar_categorias lc
          join public.categorias c on c.id = lc.categoria_id and c.activa
          where lc.lugar_id = o.id and lc.estado = 'aprobado'
          order by (select coalesce(sum(cv.votos), 0) from public.conteo_votos cv
                    where cv.lugar_id = o.id and cv.categoria_id = c.id) desc,
                   c.orden, c.nombre
          limit 1
        )
      )
      order by o.prefijo desc, o.similitud desc, o.votos desc, o.nombre
    ),
    '[]'::jsonb
  )
  into v_lugares
  from ordenados o;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('tipo', 'categoria', 'slug', r.slug, 'nombre', r.nombre, 'seccion', r.seccion, 'detalle', r.seccion)
      order by r.prefijo desc, r.similitud desc, r.orden, r.nombre
    ),
    '[]'::jsonb
  )
  into v_categorias
  from (
    select c.slug, c.nombre, c.orden, s.nombre as seccion,
           (public.normalizar_busqueda(c.nombre) like v_terminos[1] || '%') as prefijo,
           extensions.word_similarity(v_q, public.normalizar_busqueda(c.nombre)) as similitud
    from public.categorias c
    join public.secciones s on s.id = c.seccion_id
    where c.activa
      and not exists (
        select 1
        from unnest(v_terminos) as t(palabra)
        where not (
          public.normalizar_busqueda(c.nombre) like '%' || t.palabra || '%'
          or (v_uno and extensions.word_similarity(t.palabra, public.normalizar_busqueda(c.nombre)) >= 0.45)
        )
      )
    order by prefijo desc, similitud desc, c.orden, c.nombre
    limit least(v_limite, 4)
  ) r;

  return jsonb_build_object('lugares', v_lugares, 'categorias', v_categorias);
end;
$$;

revoke execute on function public.buscar(text, integer) from public;
grant  execute on function public.buscar(text, integer) to anon, authenticated;
