-- =============================================================================
-- Paraná Elige · Migración 13: errores de la app (alertas sin servicios externos)
-- -----------------------------------------------------------------------------
-- • errores_app: un renglón por (huella, día) con un contador de repeticiones.
--   Guarda solo: huella, origen, mensaje saneado (<= 300), ruta sin query (<= 200),
--   digest de Next (<= 40). NUNCA usuario, IP, cookies ni user-agent.
-- • registrar_error(): la llama el servidor con la clave secreta (/api/errores y
--   onRequestError). Sanea otra vez (defensa en profundidad), pone tope de 1.000
--   filas y descarta en silencio lo que no entra.
-- • purgar_errores(): borra lo de más de 14 días. La llama aplicar_retencion().
-- • aplicar_retencion(): se redefine a partir de la migración 9 sumando 'errores'.
-- • resumen_admin_fase2(): contadores nuevos del panel (no se toca resumen_admin()).
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

create table if not exists public.errores_app (
  id         bigint generated always as identity primary key,
  huella     text        not null check (huella ~ '^[0-9a-f]{64}$'),
  dia        date        not null default ((now() at time zone 'America/Argentina/Buenos_Aires')::date),
  origen     text        not null check (origen in ('cliente', 'servidor')),
  mensaje    text        not null check (char_length(mensaje) <= 300),
  ruta       text        not null check (char_length(ruta) <= 200),
  digest     text        check (digest is null or char_length(digest) <= 40),
  veces      integer     not null default 1 check (veces >= 1),
  primera_en timestamptz not null default now(),
  ultima_en  timestamptz not null default now(),
  visto_en   timestamptz,
  constraint errores_app_huella_dia_key unique (huella, dia)
);

create index if not exists errores_app_ultima_idx on public.errores_app (ultima_en desc);
create index if not exists errores_app_nuevos_idx on public.errores_app (ultima_en) where visto_en is null;

-- -----------------------------------------------------------------------------
-- RLS: solo admin lee, marca vistos y borra. Nadie inserta desde afuera:
-- el alta es solo por registrar_error() (clave secreta).
-- -----------------------------------------------------------------------------
alter table public.errores_app enable row level security;

drop policy if exists "errores_app: admin lee" on public.errores_app;
create policy "errores_app: admin lee"
  on public.errores_app for select
  to authenticated
  using ((select public.es_admin()));

drop policy if exists "errores_app: admin marca" on public.errores_app;
create policy "errores_app: admin marca"
  on public.errores_app for update
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

drop policy if exists "errores_app: admin borra" on public.errores_app;
create policy "errores_app: admin borra"
  on public.errores_app for delete
  to authenticated
  using ((select public.es_admin()));

revoke all on public.errores_app from anon, authenticated;
grant select, delete on public.errores_app to authenticated;
-- Solo puede cambiar visto_en: nadie edita mensajes ni contadores.
grant update (visto_en) on public.errores_app to authenticated;
grant all on public.errores_app to service_role;

-- -----------------------------------------------------------------------------
-- Saneo de texto: emails, UUID, tokens largos y números largos fuera.
-- Se usa para el mensaje (y la ruta). Inmutable y sin acceso a tablas.
-- -----------------------------------------------------------------------------
create or replace function public.sanear_texto_error(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
           regexp_replace(
             regexp_replace(
               regexp_replace(coalesce(p_texto, ''),
                 '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<email>', 'g'),
               '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '<id>', 'g'),
             '[A-Za-z0-9_\-]{32,}', '<token>', 'g'),
           '[0-9]{5,}', '<n>', 'g');
$$;

revoke execute on function public.sanear_texto_error(text) from public, anon, authenticated;
grant  execute on function public.sanear_texto_error(text) to service_role;

-- -----------------------------------------------------------------------------
-- registrar_error(): upsert por (huella, día). Devuelve true si guardó o sumó,
-- false si lo descartó (entrada inválida o tope de 1.000 filas). Nunca lanza por
-- datos del cliente: un error al reportar errores no puede romper nada.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_error(
  p_huella  text,
  p_origen  text,
  p_mensaje text,
  p_ruta    text,
  p_digest  text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dia     date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_mensaje text;
  v_ruta    text;
  v_digest  text;
begin
  if p_huella is null or p_huella !~ '^[0-9a-f]{64}$' then return false; end if;
  if p_origen is null or p_origen not in ('cliente', 'servidor') then return false; end if;

  v_mensaje := left(btrim(public.sanear_texto_error(p_mensaje)), 300);
  if v_mensaje = '' then v_mensaje := '(sin mensaje)'; end if;

  -- Ruta: sin query ni fragmento, siempre empieza con "/", saneada.
  v_ruta := split_part(split_part(coalesce(p_ruta, '/'), '#', 1), '?', 1);
  v_ruta := left(btrim(public.sanear_texto_error(v_ruta)), 200);
  if v_ruta = '' or left(v_ruta, 1) <> '/' then v_ruta := '/'; end if;

  v_digest := nullif(left(regexp_replace(coalesce(p_digest, ''), '[^A-Za-z0-9_-]', '', 'g'), 40), '');

  -- Tope: con 1.000 filas, solo se acepta sumar a una huella que ya existe hoy.
  if (select count(*) from public.errores_app) >= 1000
     and not exists (select 1 from public.errores_app where huella = p_huella and dia = v_dia) then
    return false;
  end if;

  insert into public.errores_app (huella, dia, origen, mensaje, ruta, digest)
  values (p_huella, v_dia, p_origen, v_mensaje, v_ruta, v_digest)
  on conflict (huella, dia) do update
    set veces     = public.errores_app.veces + 1,
        ultima_en = now(),
        visto_en  = null,  -- si vuelve a ocurrir, reaparece como nuevo
        digest    = coalesce(excluded.digest, public.errores_app.digest);

  return true;
end;
$$;

revoke execute on function public.registrar_error(text, text, text, text, text) from public, anon, authenticated;
grant  execute on function public.registrar_error(text, text, text, text, text) to service_role;

-- -----------------------------------------------------------------------------
-- purgar_errores(): retención de 14 días. Devuelve cuántas filas borró.
-- -----------------------------------------------------------------------------
create or replace function public.purgar_errores()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrados integer;
begin
  delete from public.errores_app where ultima_en < now() - interval '14 days';
  get diagnostics v_borrados = row_count;
  return v_borrados;
end;
$$;

revoke execute on function public.purgar_errores() from public, anon, authenticated;
grant  execute on function public.purgar_errores() to service_role;

-- -----------------------------------------------------------------------------
-- aplicar_retencion(): cuerpo de la migración 9 + purga de errores_app.
-- Mismo nombre y firma: la reemplaza sin tocar el resto.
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
  v_errores    integer;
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

  v_errores := public.purgar_errores();

  return jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'limites', v_limites,
    'auditoria', v_auditoria,
    'reportes', v_reportes,
    'resenas_rechazadas', v_rechazadas,
    'errores', v_errores
  );
end;
$$;

revoke execute on function public.aplicar_retencion() from public, anon, authenticated;
grant  execute on function public.aplicar_retencion() to service_role;

-- -----------------------------------------------------------------------------
-- resumen_admin_fase2(): contadores nuevos del panel. Solo admin (o servidor).
-- Las tandas siguientes lo reemplazan sumando claves; resumen_admin() no se toca.
-- -----------------------------------------------------------------------------
create or replace function public.resumen_admin_fase2()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.es_rol_cliente() and not public.es_admin() then
    raise exception 'Solo un admin puede ver el resumen.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'errores_nuevos', (
      select count(*) from public.errores_app
       where visto_en is null and ultima_en > now() - interval '24 hours'
    )
  );
end;
$$;

revoke execute on function public.resumen_admin_fase2() from public, anon;
grant  execute on function public.resumen_admin_fase2() to authenticated, service_role;
