-- =============================================================================
-- Paraná Elige · Migración 22: cupones por votar (APAGADOS por defecto)
-- -----------------------------------------------------------------------------
-- Fase 3 · T6 (segunda mitad). Requiere las migraciones 1 a 21.
--
-- • ajustes_cupones.cupones_activos = false: mientras esté apagado NO se entrega ni se muestra ningún
--   beneficio. Solo se enciende a mano, desde el SQL Editor (ver docs/aplicar-migraciones-5.md), tras
--   pasar a Vercel Pro y la revisión de un abogado (uso comercial). Aplicar esta migración no lo enciende.
-- • cupones: lo carga un admin a pedido del local. Un cupón activo por lugar, tope de 500 entregas.
-- • cupon_codigos: un código único (40 bits, sin caracteres ambiguos) por persona y por cupón.
--   La persona se identifica por una "huella" (HMAC del correo, calculada en el servidor): borrar la
--   cuenta o desvotar y revotar no da otro código.
-- • otorgar_cupones(): la llama el servidor al votar. Si falla, el voto queda igual.
-- • canjear_cupon(): lo marca usado el responsable verificado del lugar o un admin (una sola vez).
-- • Un voto anulado suspende sus códigos; restaurarlo los reactiva.
-- • exportar_mis_datos() y eliminar_datos_usuario(): cuerpo de la migración 19 + cupones.
-- • purgar_cupones(): la huella se borra 30 días después del vencimiento del canje.
--
-- Se puede correr más de una vez (idempotente). No cambia ningún dato existente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Ajustes (una sola fila). Solo se cambian desde el SQL Editor o con la clave secreta.
-- -----------------------------------------------------------------------------
create table if not exists public.ajustes_cupones (
  id                  smallint primary key default 1 check (id = 1),
  cupones_activos     boolean  not null default false,
  max_codigos_semana  integer  not null default 3  check (max_codigos_semana >= 1),   -- por persona
  semana_dias         integer  not null default 7  check (semana_dias >= 1),
  cuenta_min_horas    integer  not null default 24 check (cuenta_min_horas >= 1),     -- antigüedad mínima de la cuenta
  actualizado_en      timestamptz not null default now()
);

comment on table public.ajustes_cupones is
  'Una sola fila. cupones_activos=false: no se entrega ni se muestra ningún beneficio. Se enciende solo desde el SQL Editor.';

-- Idempotente y sin pisar: si la fila ya existe (y está encendida) no se toca.
insert into public.ajustes_cupones (id) values (1) on conflict (id) do nothing;

drop trigger if exists ajustes_cupones_actualizado_en on public.ajustes_cupones;
create trigger ajustes_cupones_actualizado_en
  before update on public.ajustes_cupones
  for each row execute function public.tocar_actualizado_en();

alter table public.ajustes_cupones enable row level security;

drop policy if exists "ajustes_cupones: admin lee" on public.ajustes_cupones;
create policy "ajustes_cupones: admin lee"
  on public.ajustes_cupones for select
  to authenticated
  using ((select public.es_admin()));

revoke all on public.ajustes_cupones from anon, authenticated;
grant select on public.ajustes_cupones to authenticated;   -- sin update: ni un admin lo enciende desde la web
grant all on public.ajustes_cupones to service_role;

-- -----------------------------------------------------------------------------
-- 2) cupones
-- -----------------------------------------------------------------------------
create table if not exists public.cupones (
  id              uuid primary key default gen_random_uuid(),
  lugar_id        uuid not null references public.lugares (id) on delete restrict,
  titulo          text not null check (char_length(titulo) between 5 and 80),
  condiciones     text not null check (char_length(condiciones) between 20 and 1000),
  desde           timestamptz not null,   -- desde cuándo se entrega
  hasta           timestamptz not null,   -- hasta cuándo se entrega
  canje_hasta     timestamptz not null,   -- hasta cuándo se puede canjear
  tope            integer not null check (tope between 1 and 500),
  entregados      integer not null default 0 check (entregados >= 0),
  estado          text not null default 'borrador' check (estado in ('borrador', 'activo', 'pausado', 'finalizado')),
  pedido_por      text not null check (char_length(pedido_por) between 3 and 200),   -- interno: quién lo pidió. Nunca público.
  creado_por      uuid references public.perfiles (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint cupones_fechas check (desde < hasta and hasta <= canje_hasta),
  constraint cupones_entregados_tope check (entregados <= tope)
);

comment on column public.cupones.pedido_por is 'Interno (quién del local lo pidió y cuándo). No está en la vista pública.';

-- Un solo cupón activo por lugar.
create unique index if not exists cupones_un_activo_por_lugar_idx on public.cupones (lugar_id) where estado = 'activo';
create index if not exists cupones_lugar_idx on public.cupones (lugar_id, creado_en desc);

drop trigger if exists cupones_actualizado_en on public.cupones;
create trigger cupones_actualizado_en
  before update on public.cupones
  for each row execute function public.tocar_actualizado_en();

-- Reglas del cupón (valen también para el SQL Editor, salvo "entregados", que solo mueve otorgar_cupones()).
create or replace function public.validar_cupon()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_lugar_estado text;
  v_previo       text := null;
begin
  if tg_op = 'INSERT' then
    -- Desde la web nace sin entregas. El servidor y el SQL Editor (restaurar un respaldo) pueden traerlas.
    if new.entregados <> 0 and public.es_rol_cliente() then
      raise exception 'Un cupón nuevo no puede tener entregas.' using errcode = '22023';
    end if;
  else
    if new.entregados is distinct from old.entregados and public.es_rol_cliente() then
      raise exception 'Las entregas las cuenta el sistema.' using errcode = '42501';
    end if;
    -- Con códigos entregados el texto, las fechas y el lugar son inmutables: la oferta obliga (Ley 24.240).
    if old.entregados > 0 and (
         new.lugar_id is distinct from old.lugar_id or new.titulo is distinct from old.titulo
         or new.condiciones is distinct from old.condiciones or new.desde is distinct from old.desde
         or new.hasta is distinct from old.hasta or new.canje_hasta is distinct from old.canje_hasta) then
      raise exception 'Con códigos entregados solo se puede pausar, finalizar o subir el tope.' using errcode = '22023';
    end if;
    if new.tope < old.tope and old.entregados > 0 then
      raise exception 'Con códigos entregados el tope solo se puede subir.' using errcode = '22023';
    end if;
    if new.lugar_id is distinct from old.lugar_id and exists (select 1 from public.cupon_codigos where cupon_id = old.id) then
      raise exception 'El cupón ya tiene códigos: no se puede cambiar de lugar.' using errcode = '22023';
    end if;
    if old.estado = 'finalizado' and new.estado is distinct from 'finalizado' then
      raise exception 'Un cupón finalizado no se reactiva: creá uno nuevo.' using errcode = '22023';
    end if;
  end if;

  if new.canje_hasta > new.hasta + interval '1 year' then
    raise exception 'El canje no puede extenderse más de un año después de la entrega.' using errcode = '22023';
  end if;

  -- Las comprobaciones de activación valen para el panel; restaurar un respaldo no las aplica.
  if new.estado = 'activo' and public.es_rol_cliente() then
    if tg_op = 'UPDATE' then
      v_previo := old.estado;
    end if;
    -- Solo al pasar a activo (no en cada edición de un cupón que ya lo estaba).
    if v_previo is distinct from 'activo' then
      select estado into v_lugar_estado from public.lugares where id = new.lugar_id;
      if v_lugar_estado is distinct from 'aprobado' then
        raise exception 'Solo un lugar aprobado puede tener un cupón activo.' using errcode = '22023';
      end if;
      if new.hasta <= now() then
        raise exception 'La vigencia de entrega ya terminó.' using errcode = '22023';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists cupones_validar on public.cupones;
create trigger cupones_validar
  before insert or update on public.cupones
  for each row execute function public.validar_cupon();

-- Altas, cambios de estado y de tope quedan en la auditoría (con la sesión de quien los hizo).
create or replace function public.auditar_cupon()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.auditar('cupon.crear', 'cupones', new.id,
      jsonb_build_object('lugar_id', new.lugar_id, 'tope', new.tope, 'estado', new.estado));
  else
    if new.estado is distinct from old.estado then
      perform public.auditar('cupon.estado', 'cupones', new.id,
        jsonb_build_object('lugar_id', new.lugar_id, 'de', old.estado, 'a', new.estado, 'entregados', new.entregados));
    end if;
    if new.tope is distinct from old.tope then
      perform public.auditar('cupon.tope', 'cupones', new.id,
        jsonb_build_object('de', old.tope, 'a', new.tope));
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists cupones_auditar on public.cupones;
create trigger cupones_auditar
  after insert or update on public.cupones
  for each row execute function public.auditar_cupon();

alter table public.cupones enable row level security;

drop policy if exists "cupones: admin lee" on public.cupones;
create policy "cupones: admin lee"
  on public.cupones for select to authenticated
  using ((select public.es_admin()));

drop policy if exists "cupones: admin crea" on public.cupones;
create policy "cupones: admin crea"
  on public.cupones for insert to authenticated
  with check ((select public.es_admin()));

drop policy if exists "cupones: admin edita" on public.cupones;
create policy "cupones: admin edita"
  on public.cupones for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- Un borrador sin entregas se puede descartar; el resto se finaliza.
drop policy if exists "cupones: admin borra borradores" on public.cupones;
create policy "cupones: admin borra borradores"
  on public.cupones for delete to authenticated
  using ((select public.es_admin()) and estado = 'borrador' and entregados = 0);

revoke all on public.cupones from anon, authenticated;
grant select, insert, delete on public.cupones to authenticated;
grant update (titulo, condiciones, desde, hasta, canje_hasta, tope, estado, pedido_por, lugar_id) on public.cupones to authenticated;
grant all on public.cupones to service_role;

-- -----------------------------------------------------------------------------
-- 3) cupon_codigos
-- -----------------------------------------------------------------------------
create table if not exists public.cupon_codigos (
  id          uuid primary key default gen_random_uuid(),
  cupon_id    uuid not null references public.cupones (id) on delete restrict,
  usuario_id  uuid references public.perfiles (id) on delete set null,
  huella      text check (huella ~ '^[0-9a-f]{64}$'),   -- HMAC-SHA256 del correo normalizado. Se borra con purgar_cupones().
  voto_id     uuid,                                      -- el voto que lo originó (sin FK: la baja puede borrarlo)
  codigo      text not null unique check (codigo ~ '^[A-Z2-9]{8}$'),
  estado      text not null default 'vigente' check (estado in ('vigente', 'usado', 'suspendido', 'anulado')),
  creado_en   timestamptz not null default now(),
  usado_en    timestamptz,
  usado_por   uuid references public.perfiles (id) on delete set null,
  constraint cupon_codigos_una_por_persona unique (cupon_id, huella)
);

comment on column public.cupon_codigos.huella is 'Hash del correo. No se exporta en el respaldo ni se expone al cliente.';

create index if not exists cupon_codigos_usuario_idx on public.cupon_codigos (usuario_id, creado_en desc);
create index if not exists cupon_codigos_huella_idx on public.cupon_codigos (huella, creado_en) where huella is not null;
create index if not exists cupon_codigos_voto_idx on public.cupon_codigos (voto_id) where voto_id is not null;
create index if not exists cupon_codigos_cupon_idx on public.cupon_codigos (cupon_id, estado);

alter table public.cupon_codigos enable row level security;

-- Cada persona ve solo los suyos; un admin ve todos. El responsable del lugar NO puede listarlos:
-- solo canjea el que le muestran, con canjear_cupon().
drop policy if exists "cupon_codigos: cada uno ve los suyos, el admin todos" on public.cupon_codigos;
create policy "cupon_codigos: cada uno ve los suyos, el admin todos"
  on public.cupon_codigos for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

revoke all on public.cupon_codigos from anon, authenticated;
-- Sin la huella ni el id de quien canjeó. Sin escritura desde el cliente.
grant select (id, cupon_id, usuario_id, voto_id, codigo, estado, creado_en, usado_en) on public.cupon_codigos to authenticated;
grant all on public.cupon_codigos to service_role;

-- -----------------------------------------------------------------------------
-- 4) Vista pública: solo los cupones que HOY se están entregando (y solo con el interruptor encendido).
--    Corre con los permisos de su dueño A PROPÓSITO (la tabla no es pública): expone título, condiciones,
--    fechas y cantidad restante. Nunca códigos, ni quién lo pidió, ni el stock exacto entregado.
-- -----------------------------------------------------------------------------
create or replace view public.cupones_publicos as
select
  q.lugar_id,
  q.titulo,
  q.condiciones,
  q.desde,
  q.hasta,
  q.canje_hasta,
  q.tope,
  greatest(q.tope - q.entregados, 0) as restantes,
  true as disponible
from public.cupones q
join public.lugares l on l.id = q.lugar_id and l.estado = 'aprobado'
where q.estado = 'activo'
  and now() >= q.desde
  and now() < q.hasta
  and q.entregados < q.tope
  and exists (select 1 from public.ajustes_cupones a where a.id = 1 and a.cupones_activos);

revoke all on public.cupones_publicos from anon, authenticated;
grant select on public.cupones_publicos to anon, authenticated;
grant all on public.cupones_publicos to service_role;

-- -----------------------------------------------------------------------------
-- 5) Código aleatorio: 8 caracteres de un alfabeto de 32 (sin 0, O, 1, I) = 40 bits, del generador
--    criptográfico de Postgres (gen_random_uuid).
-- -----------------------------------------------------------------------------
create or replace function public.cupon_codigo_nuevo()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   -- 32 símbolos
  v_hex      text := replace(gen_random_uuid()::text, '-', '');
  v_n        bigint;
  v_codigo   text := '';
  i          integer;
begin
  -- 10 caracteres hexadecimales = 40 bits (las posiciones 13 y 17 del uuid son fijas; no se usan).
  v_n := ('x' || substr(v_hex, 1, 10))::bit(40)::bigint;
  for i in 0..7 loop
    v_codigo := v_codigo || substr(c_alfabeto, ((v_n >> (5 * i)) & 31)::integer + 1, 1);
  end loop;
  return v_codigo;
end;
$$;

revoke execute on function public.cupon_codigo_nuevo() from public, anon, authenticated;
grant  execute on function public.cupon_codigo_nuevo() to service_role;

-- -----------------------------------------------------------------------------
-- 6) otorgar_cupones(): entrega el código de un lugar a quien votó. La llama el servidor después de
--    emitir_voto(); nunca el cliente. No lanza error por reglas de negocio: devuelve "resultado".
--    Resultados: otorgado | ya_tenia | ya_otorgado | apagado | datos_invalidos | sin_cupon |
--                fuera_de_vigencia | agotado | no_elegible | cuenta_nueva | responsable | sin_voto | limite_semanal
-- -----------------------------------------------------------------------------
create or replace function public.otorgar_cupones(p_usuario uuid, p_lugar uuid, p_huella text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aj        public.ajustes_cupones%rowtype;
  v_cupon     public.cupones%rowtype;
  v_perfil    public.perfiles%rowtype;
  v_existente public.cupon_codigos%rowtype;
  v_voto      uuid;
  v_creada    timestamptz;
  v_semana    integer;
  v_codigo    text;
  v_id        uuid;
  v_lugar     record;
  i           integer;
begin
  select * into v_aj from public.ajustes_cupones where id = 1;
  if not found or not v_aj.cupones_activos then
    return jsonb_build_object('resultado', 'apagado');
  end if;
  if p_usuario is null or p_lugar is null or p_huella is null or p_huella !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('resultado', 'datos_invalidos');
  end if;

  -- Una persona a la vez (misma huella), después el cupón del lugar: orden fijo, sin bloqueos cruzados.
  perform pg_advisory_xact_lock(hashtextextended('cupon:' || p_huella, 0));

  select * into v_cupon from public.cupones where lugar_id = p_lugar and estado = 'activo' for update;
  if not found then
    return jsonb_build_object('resultado', 'sin_cupon');
  end if;
  if now() < v_cupon.desde or now() >= v_cupon.hasta then
    return jsonb_build_object('resultado', 'fuera_de_vigencia');
  end if;

  select l.slug, l.nombre into v_lugar from public.lugares l where l.id = p_lugar;

  -- ¿Ya recibió el de este cupón? (aunque haya cambiado el voto, o borrado la cuenta y vuelto a entrar)
  select * into v_existente
    from public.cupon_codigos
   where cupon_id = v_cupon.id and (huella = p_huella or usuario_id = p_usuario)
   order by creado_en
   limit 1;
  if found then
    if v_existente.usuario_id = p_usuario then
      return jsonb_build_object('resultado', 'ya_tenia', 'codigo', v_existente.codigo, 'estado', v_existente.estado,
        'titulo', v_cupon.titulo, 'condiciones', v_cupon.condiciones, 'canje_hasta', v_cupon.canje_hasta,
        'lugar_slug', v_lugar.slug, 'lugar_nombre', v_lugar.nombre);
    end if;
    return jsonb_build_object('resultado', 'ya_otorgado');
  end if;

  if v_cupon.entregados >= v_cupon.tope then
    return jsonb_build_object('resultado', 'agotado');
  end if;

  select * into v_perfil from public.perfiles where id = p_usuario;
  if not found or v_perfil.baneado_en is not null or v_perfil.eliminacion_en is not null then
    return jsonb_build_object('resultado', 'no_elegible');
  end if;

  v_creada := public.cuenta_creada_en(p_usuario);
  if v_creada is null or now() - v_creada < make_interval(hours => v_aj.cuenta_min_horas) then
    return jsonb_build_object('resultado', 'cuenta_nueva');
  end if;

  -- El responsable del lugar no recibe el suyo.
  if exists (select 1 from public.lugar_responsables where lugar_id = p_lugar and usuario_id = p_usuario) then
    return jsonb_build_object('resultado', 'responsable');
  end if;

  -- Tiene que haber votado a este lugar (voto vigente, de la temporada activa) después de que arrancara el cupón.
  select v.id into v_voto
    from public.votos v
    join public.temporadas t on t.id = v.temporada_id and t.activa
   where v.usuario_id = p_usuario
     and v.lugar_id = p_lugar
     and not v.anulado
     and v.actualizado_en >= v_cupon.desde
   order by v.actualizado_en desc
   limit 1;
  if v_voto is null then
    return jsonb_build_object('resultado', 'sin_voto');
  end if;

  -- Tope por persona en la ventana (por huella: borrar la cuenta y volver no lo reinicia).
  select count(*) into v_semana
    from public.cupon_codigos
   where (huella = p_huella or usuario_id = p_usuario)
     and creado_en > now() - make_interval(days => v_aj.semana_dias);
  if v_semana >= v_aj.max_codigos_semana then
    return jsonb_build_object('resultado', 'limite_semanal');
  end if;

  for i in 1..6 loop
    v_codigo := public.cupon_codigo_nuevo();
    begin
      insert into public.cupon_codigos (cupon_id, usuario_id, huella, voto_id, codigo)
      values (v_cupon.id, p_usuario, p_huella, v_voto, v_codigo)
      returning id into v_id;
      exit;
    exception when unique_violation then
      -- Código repetido (1 en un billón) o carrera con la misma persona: se revisa y se reintenta.
      select * into v_existente from public.cupon_codigos where cupon_id = v_cupon.id and huella = p_huella;
      if found then
        return jsonb_build_object('resultado', 'ya_tenia', 'codigo', v_existente.codigo, 'estado', v_existente.estado,
          'titulo', v_cupon.titulo, 'condiciones', v_cupon.condiciones, 'canje_hasta', v_cupon.canje_hasta,
          'lugar_slug', v_lugar.slug, 'lugar_nombre', v_lugar.nombre);
      end if;
      v_id := null;
    end;
  end loop;
  if v_id is null then
    raise exception 'No se pudo generar un código único.' using errcode = 'P0001';
  end if;

  update public.cupones set entregados = entregados + 1 where id = v_cupon.id;

  return jsonb_build_object('resultado', 'otorgado', 'codigo', v_codigo, 'estado', 'vigente',
    'titulo', v_cupon.titulo, 'condiciones', v_cupon.condiciones, 'canje_hasta', v_cupon.canje_hasta,
    'lugar_slug', v_lugar.slug, 'lugar_nombre', v_lugar.nombre);
end;
$$;

revoke execute on function public.otorgar_cupones(uuid, uuid, text) from public, anon, authenticated;
grant  execute on function public.otorgar_cupones(uuid, uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- 7) Mis cupones (la persona ve solo los suyos)
-- -----------------------------------------------------------------------------
create or replace function public.mis_cupones()
returns table (
  codigo        text,
  estado        text,
  lugar_slug    text,
  lugar_nombre  text,
  titulo        text,
  condiciones   text,
  canje_hasta   timestamptz,
  entregado_en  timestamptz,
  usado_en      timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception 'Iniciá sesión para continuar.' using errcode = '42501';
  end if;
  return query
  select c.codigo,
         case when c.estado = 'vigente' and now() > q.canje_hasta then 'vencido' else c.estado end,
         l.slug, l.nombre, q.titulo, q.condiciones, q.canje_hasta, c.creado_en, c.usado_en
    from public.cupon_codigos c
    join public.cupones q on q.id = c.cupon_id
    left join public.lugares l on l.id = q.lugar_id
   where c.usuario_id = auth.uid()
   order by c.creado_en desc
   limit 50;
end;
$$;

revoke execute on function public.mis_cupones() from public, anon;
grant  execute on function public.mis_cupones() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 8) Canje. Lo llama el servidor con la clave secreta, indicando quién canjea (p_actor); la función
--    vuelve a comprobar que sea un admin o un responsable verificado de ESE lugar.
--    Resultados: ok | no_existe (también si el código es de otro lugar) | ya_usado | vencido | suspendido |
--                no_responsable | limite. Un código se canjea una sola vez, aunque lleguen dos pedidos juntos.
-- -----------------------------------------------------------------------------
create or replace function public.canjear_cupon(p_codigo text, p_lugar uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_es_admin boolean;
  v_norm     text;
  v_codigo   public.cupon_codigos%rowtype;
  v_cupon    public.cupones%rowtype;
  v_usado    timestamptz;
begin
  if p_actor is null or p_lugar is null then
    return jsonb_build_object('resultado', 'no_responsable');
  end if;

  select (rol = 'admin') into v_es_admin from public.perfiles where id = p_actor and baneado_en is null;
  if v_es_admin is null then
    return jsonb_build_object('resultado', 'no_responsable');
  end if;
  if not v_es_admin and not exists (
    select 1 from public.lugar_responsables where lugar_id = p_lugar and usuario_id = p_actor
  ) then
    return jsonb_build_object('resultado', 'no_responsable');
  end if;

  -- Cada intento cuenta (30 por día y por persona): frena el barrido de códigos.
  if not public.consumir_limite('canje:usuario:' || p_actor, 30, interval '1 day') then
    return jsonb_build_object('resultado', 'limite');
  end if;

  v_norm := regexp_replace(upper(coalesce(p_codigo, '')), '[^A-Z0-9]', '', 'g');
  if length(v_norm) = 10 and left(v_norm, 2) = 'PE' then
    v_norm := substr(v_norm, 3);
  end if;
  if v_norm !~ '^[A-Z2-9]{8}$' then
    return jsonb_build_object('resultado', 'no_existe');
  end if;

  select c.* into v_codigo
    from public.cupon_codigos c
    join public.cupones q on q.id = c.cupon_id
   where c.codigo = v_norm and q.lugar_id = p_lugar
     for update of c;
  if not found then
    return jsonb_build_object('resultado', 'no_existe');
  end if;

  select * into v_cupon from public.cupones where id = v_codigo.cupon_id;

  if v_codigo.estado = 'usado' then
    return jsonb_build_object('resultado', 'ya_usado', 'usado_en', v_codigo.usado_en);
  end if;
  if v_codigo.estado in ('suspendido', 'anulado') then
    return jsonb_build_object('resultado', 'suspendido');
  end if;
  if now() > v_cupon.canje_hasta then
    return jsonb_build_object('resultado', 'vencido');
  end if;

  update public.cupon_codigos
     set estado = 'usado', usado_en = now(), usado_por = p_actor
   where id = v_codigo.id and estado = 'vigente'
  returning usado_en into v_usado;
  if v_usado is null then
    return jsonb_build_object('resultado', 'ya_usado');
  end if;

  perform public.auditar('cupon.canjear', 'cupon_codigos', v_codigo.id,
    jsonb_build_object('cupon_id', v_cupon.id, 'lugar_id', p_lugar, 'como', case when v_es_admin then 'admin' else 'responsable' end),
    p_actor);

  return jsonb_build_object('resultado', 'ok', 'titulo', v_cupon.titulo, 'usado_en', v_usado);
end;
$$;

revoke execute on function public.canjear_cupon(text, uuid, uuid) from public, anon, authenticated;
grant  execute on function public.canjear_cupon(text, uuid, uuid) to service_role;

-- Solo un admin deshace un canje (error de tipeo del local).
create or replace function public.deshacer_canje(p_codigo_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo public.cupon_codigos%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede deshacer un canje.' using errcode = '42501';
  end if;
  select * into v_codigo from public.cupon_codigos where id = p_codigo_id for update;
  if not found then
    raise exception 'El código no existe.' using errcode = 'P0002';
  end if;
  if v_codigo.estado <> 'usado' then
    return jsonb_build_object('resultado', 'no_usado');
  end if;

  update public.cupon_codigos set estado = 'vigente', usado_en = null, usado_por = null where id = p_codigo_id;
  perform public.auditar('cupon.deshacer_canje', 'cupon_codigos', p_codigo_id, jsonb_build_object('cupon_id', v_codigo.cupon_id));
  return jsonb_build_object('resultado', 'ok');
end;
$$;

revoke execute on function public.deshacer_canje(uuid) from public, anon;
grant  execute on function public.deshacer_canje(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 9) Voto anulado = código suspendido; voto restaurado = código vigente de nuevo.
--    Un código usado no cambia. No cuenta como entrega nueva ni devuelve stock.
-- -----------------------------------------------------------------------------
create or replace function public.suspender_codigos_por_voto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anulado then
    update public.cupon_codigos set estado = 'suspendido' where voto_id = new.id and estado = 'vigente';
  else
    update public.cupon_codigos set estado = 'vigente' where voto_id = new.id and estado = 'suspendido';
  end if;
  return null;
end;
$$;

drop trigger if exists votos_suspender_codigos on public.votos;
create trigger votos_suspender_codigos
  after update of anulado on public.votos
  for each row
  when (old.anulado is distinct from new.anulado)
  execute function public.suspender_codigos_por_voto();

revoke execute on function public.suspender_codigos_por_voto() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 10) Retención: la huella se borra 30 días después del vencimiento del canje; los códigos, a los 12 meses.
-- -----------------------------------------------------------------------------
create or replace function public.purgar_cupones()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_huellas  integer;
  v_codigos  integer;
begin
  update public.cupon_codigos c
     set huella = null
    from public.cupones q
   where q.id = c.cupon_id
     and c.huella is not null
     and q.canje_hasta < now() - interval '30 days';
  get diagnostics v_huellas = row_count;

  delete from public.cupon_codigos c
   using public.cupones q
   where q.id = c.cupon_id
     and q.canje_hasta < now() - interval '12 months';
  get diagnostics v_codigos = row_count;

  return v_huellas + v_codigos;
end;
$$;

revoke execute on function public.purgar_cupones() from public, anon, authenticated;
grant  execute on function public.purgar_cupones() to service_role;

-- -----------------------------------------------------------------------------
-- 11) exportar_mis_datos(): cuerpo de la migración 19 + cupones (y la fecha de anulación del voto)
-- -----------------------------------------------------------------------------
create or replace function public.exportar_mis_datos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  v_avisos jsonb := '[]'::jsonb;
begin
  if v_id is null then
    raise exception 'Iniciá sesión para continuar.' using errcode = '42501';
  end if;

  -- avisos_correo llega con la migración 20 (20261220000200): consulta dinámica para que esta
  -- función sirva antes y después, sin importar el orden en que se vuelvan a correr las dos.
  if to_regclass('public.avisos_correo') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
               'tipo', a.tipo, 'lugar', a.datos ->> 'nombre', 'estado', a.estado,
               'creado_en', a.creado_en, 'enviado_en', a.enviado_en)
             order by a.creado_en), '[]'::jsonb)
        from public.avisos_correo a
       where a.usuario_id = $1
    $q$ into v_avisos using v_id;
  end if;

  return jsonb_build_object(
    'version', 1,
    'generado_en', now(),
    'cuenta', (
      select jsonb_build_object(
        'id', u.id,
        'email', u.email,
        'nombre', p.nombre,
        'avatar_url', p.avatar_url,
        'creada_en', coalesce(p.creado_en, u.created_at),
        'ultimo_ingreso_en', u.last_sign_in_at,
        'terminos_aceptados_en', p.terminos_aceptados_en,
        'terminos_version', p.terminos_version,
        'mayor_18_confirmado_en', p.mayor_18_confirmado_en,
        'avisos_correo', to_jsonb(p) -> 'avisos_correo',
        'suspension', case when p.baneado_en is null then null
                           else jsonb_build_object('desde', p.baneado_en, 'motivo', p.baneado_motivo) end
      )
      from auth.users u
      left join public.perfiles p on p.id = u.id
      where u.id = v_id
    ),
    'votos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'categoria', c.nombre, 'lugar', l.nombre, 'temporada', t.nombre,
               'creado_en', v.creado_en, 'actualizado_en', v.actualizado_en, 'anulado', v.anulado,
               'anulado_en', v.anulado_en)
             order by v.creado_en)
        from public.votos v
        left join public.categorias c on c.id = v.categoria_id
        left join public.lugares l on l.id = v.lugar_id
        left join public.temporadas t on t.id = v.temporada_id
       where v.usuario_id = v_id), '[]'::jsonb),
    'historial_votos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'categoria', c.nombre, 'lugar', l.nombre, 'lugar_anterior', la.nombre,
               'accion', h.accion, 'creado_en', h.creado_en)
             order by h.creado_en)
        from public.votos_historial h
        left join public.categorias c on c.id = h.categoria_id
        left join public.lugares l on l.id = h.lugar_id
        left join public.lugares la on la.id = h.lugar_anterior_id
       where h.usuario_id = v_id), '[]'::jsonb),
    'resenas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'recomienda', r.recomienda, 'estrellas', r.estrellas, 'texto', r.texto,
               'aspectos', to_jsonb(r.aspectos), 'estado', r.estado, 'motivo_rechazo', r.motivo_rechazo,
               'creado_en', r.creado_en, 'actualizado_en', r.actualizado_en)
             order by r.creado_en)
        from public.resenas r
        left join public.lugares l on l.id = r.lugar_id
       where r.usuario_id = v_id), '[]'::jsonb),
    'lugares_propuestos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', l.nombre, 'direccion', l.direccion, 'barrio', l.barrio, 'descripcion', l.descripcion,
               'estado', l.estado, 'motivo_rechazo', l.motivo_rechazo, 'creado_en', l.creado_en)
             order by l.creado_en)
        from public.lugares l
       where l.propuesto_por = v_id), '[]'::jsonb),
    'categorias_propuestas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'categoria', c.nombre, 'estado', lc.estado, 'creado_en', lc.creado_en)
             order by lc.creado_en)
        from public.lugar_categorias lc
        left join public.lugares l on l.id = lc.lugar_id
        left join public.categorias c on c.id = lc.categoria_id
       where lc.propuesto_por = v_id), '[]'::jsonb),
    'fotos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'estado', f.estado, 'archivo', f.ruta, 'autor', f.autor,
               'texto_alt', f.texto_alt, 'motivo_rechazo', f.motivo_rechazo, 'creado_en', f.creado_en)
             order by f.creado_en)
        from public.fotos f
        left join public.lugares l on l.id = f.lugar_id
       where f.subida_por = v_id), '[]'::jsonb),
    'reportes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tipo', r.tipo, 'motivo', r.motivo, 'detalle', r.detalle, 'estado', r.estado, 'creado_en', r.creado_en)
             order by r.creado_en)
        from public.reportes r
       where r.usuario_id = v_id), '[]'::jsonb),
    'solicitudes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'tipo', s.tipo, 'relacion', s.relacion, 'estado', s.estado,
               'mensaje', s.mensaje, 'prueba', s.prueba, 'contacto', s.contacto, 'cambios', s.cambios,
               'nota_admin', s.nota_admin, 'creado_en', s.creado_en, 'resuelto_en', s.resuelto_en)
             order by s.creado_en)
        from public.solicitudes_lugar s
        left join public.lugares l on l.id = s.lugar_id
       where s.usuario_id = v_id), '[]'::jsonb),
    'responsable_de', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', l.nombre, 'rol', lr.rol, 'desde', lr.creado_en)
             order by lr.creado_en)
        from public.lugar_responsables lr
        left join public.lugares l on l.id = lr.lugar_id
       where lr.usuario_id = v_id), '[]'::jsonb),
    'guardados', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', l.nombre, 'guardado_en', g.creado_en)
             order by g.creado_en)
        from public.guardados g
        left join public.lugares l on l.id = g.lugar_id
       where g.usuario_id = v_id), '[]'::jsonb),
    'avisos_por_correo', v_avisos,
    'cupones', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lugar', l.nombre, 'titulo', q.titulo, 'codigo', c.codigo, 'estado', c.estado,
               'entregado_en', c.creado_en, 'usado_en', c.usado_en)
             order by c.creado_en)
        from public.cupon_codigos c
        join public.cupones q on q.id = c.cupon_id
        left join public.lugares l on l.id = q.lugar_id
       where c.usuario_id = v_id), '[]'::jsonb),
    'nota', 'No incluye la huella cifrada de tu IP (no permite identificarte sola y se borra a los 90 días), '
         || 'la huella cifrada de tu correo con la que garantizamos un solo beneficio por persona (se borra 30 días después de que vence el beneficio), '
         || 'los contadores de límite de uso (se borran al día) ni los registros internos de moderación. '
         || 'Los contadores de clics de contacto y los reportes de errores no están asociados a ninguna cuenta.'
  );
end;
$$;

revoke execute on function public.exportar_mis_datos() from public, anon, authenticated;
grant  execute on function public.exportar_mis_datos() to authenticated;

-- -----------------------------------------------------------------------------
-- 12) eliminar_datos_usuario(): cuerpo de la migración 19 + cupones y alertas
-- -----------------------------------------------------------------------------
create or replace function public.eliminar_datos_usuario(p_usuario uuid, p_conservar_fotos boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil            public.perfiles%rowtype;
  v_lugar             uuid;
  v_conservadas       uuid[];
  v_insignias         integer := 0;
  v_votos             integer;
  v_historial         integer;
  v_resenas           integer;
  v_fotos             integer;
  v_fotos_anonimas    integer;
  v_propuestas        integer;
  v_solicitudes       integer;
  v_reportes          integer;
  v_guardados         integer;
  v_cupones           integer;
  v_conteos           jsonb;
begin
  if p_usuario is null then
    raise exception 'Falta la cuenta.' using errcode = '22023';
  end if;

  select * into v_perfil from public.perfiles where id = p_usuario for update;
  if found then
    if v_perfil.rol = 'admin' then
      raise exception 'es_admin' using errcode = 'P0001';
    end if;
    if v_perfil.baneado_en is not null then
      raise exception 'cuenta_suspendida' using errcode = 'P0001';
    end if;
  end if;

  -- Insignias: misma lógica que quitar_responsable() (si era la última persona, el lugar la pierde).
  for v_lugar in select lugar_id from public.lugar_responsables where usuario_id = p_usuario loop
    perform public.quitar_responsable(v_lugar, p_usuario, 'Cuenta eliminada');
    v_insignias := v_insignias + 1;
  end loop;

  -- Fotos que quedan publicadas: las oficiales (cargadas como admin / licencia libre) y, si la
  -- persona lo pidió, sus aprobadas. Nunca las de una propuesta propia pendiente (se borra el lugar).
  select coalesce(array_agg(f.id), '{}'::uuid[]) into v_conservadas
    from public.fotos f
    join public.lugares l on l.id = f.lugar_id
   where f.subida_por = p_usuario
     and not (l.estado = 'pendiente' and l.propuesto_por is not distinct from p_usuario)
     and (f.origen in ('admin', 'licencia_libre') or (coalesce(p_conservar_fotos, false) and f.estado = 'aprobado'));

  -- Denuncias de terceros sobre contenido que se va: se cierran.
  update public.reportes
     set estado = 'resuelto',
         nota_admin = 'El contenido se eliminó junto con la cuenta de quien lo publicó.',
         revisado_en = now()
   where estado = 'abierto'
     and (
       (tipo = 'resena' and objetivo_id in (select id from public.resenas where usuario_id = p_usuario))
       or (tipo = 'foto' and objetivo_id in (
             select id from public.fotos where subida_por = p_usuario and not (id = any (v_conservadas))))
     );

  -- Denuncias que envió: quedan sin autor y sin su texto libre.
  update public.reportes set usuario_id = null, detalle = null where usuario_id = p_usuario;
  get diagnostics v_reportes = row_count;

  delete from public.solicitudes_lugar where usuario_id = p_usuario;
  get diagnostics v_solicitudes = row_count;

  -- El trigger resenas_recalcular actualiza valoraciones_lugar; resenas_internas cae en cascada.
  delete from public.resenas where usuario_id = p_usuario;
  get diagnostics v_resenas = row_count;

  -- El historial no tiene FK a perfiles: hay que borrarlo a mano.
  delete from public.votos_historial where usuario_id = p_usuario;
  get diagnostics v_historial = row_count;

  -- El trigger de conteo descuenta cada voto: los rankings quedan recalculados.
  delete from public.votos where usuario_id = p_usuario;
  get diagnostics v_votos = row_count;

  delete from public.fotos where subida_por = p_usuario and not (id = any (v_conservadas));
  get diagnostics v_fotos = row_count;

  update public.fotos
     set subida_por = null,
         autor = case when origen in ('admin', 'licencia_libre') then autor else null end
   where subida_por = p_usuario;
  get diagnostics v_fotos_anonimas = row_count;

  -- Propuestas: las pendientes se borran; las ya revisadas son datos de un comercio y quedan sin autor.
  delete from public.lugar_categorias where propuesto_por = p_usuario and estado = 'pendiente';
  update public.lugar_categorias set propuesto_por = null where propuesto_por = p_usuario;
  delete from public.lugares where propuesto_por = p_usuario and estado = 'pendiente';
  get diagnostics v_propuestas = row_count;
  update public.lugares set propuesto_por = null where propuesto_por = p_usuario;

  delete from public.guardados where usuario_id = p_usuario;
  get diagnostics v_guardados = row_count;

  -- Avisos pendientes: que no salga ningún correo mientras la baja termina (tabla de la migración 20).
  if to_regclass('public.avisos_correo') is not null then
    execute 'delete from public.avisos_correo where usuario_id = $1' using p_usuario;
  end if;

  -- Cupones: los códigos sin usar quedan anulados y todos pierden la referencia a la cuenta. La huella
  -- (hash del correo) se conserva hasta 30 días después del vencimiento para que dar de baja la cuenta
  -- no sirva para volver a recibir el mismo beneficio; la borra purgar_cupones().
  update public.cupon_codigos
     set estado = 'anulado'
   where usuario_id = p_usuario and estado in ('vigente', 'suspendido');
  get diagnostics v_cupones = row_count;
  update public.cupon_codigos
     set usuario_id = null, voto_id = null, usado_por = case when usado_por = p_usuario then null else usado_por end
   where usuario_id = p_usuario or usado_por = p_usuario;

  -- Alertas de antifraude: se corta el vínculo con la cuenta.
  update public.alertas_votos set usuario_id = null where usuario_id = p_usuario;

  delete from public.limites_tasa where clave like '%:usuario:' || p_usuario::text;

  -- Auditoría: se conserva con el id interno, sin el texto libre que pudiera describir a la persona.
  update public.auditoria
     set detalle = detalle - 'motivo' - 'nota'
   where (entidad = 'perfiles' and entidad_id = p_usuario)
      or detalle ->> 'usuario_id' = p_usuario::text;

  update public.perfiles
     set nombre = null,
         avatar_url = null,
         eliminacion_en = coalesce(eliminacion_en, now())
   where id = p_usuario;

  v_conteos := jsonb_build_object(
    'votos', v_votos,
    'historial', v_historial,
    'resenas', v_resenas,
    'fotos_borradas', v_fotos,
    'fotos_sin_autor', v_fotos_anonimas,
    'propuestas_borradas', v_propuestas,
    'solicitudes', v_solicitudes,
    'reportes_anonimizados', v_reportes,
    'insignias', v_insignias,
    'guardados', v_guardados,
    'cupones_anulados', v_cupones
  );

  -- Constancia en la misma transacción: el script de restauración la usa para no revivir la cuenta,
  -- aunque después falle el borrado del acceso.
  if not exists (select 1 from public.auditoria where accion = 'cuenta.eliminar_datos' and entidad_id = p_usuario) then
    perform public.auditar('cuenta.eliminar_datos', 'perfiles', p_usuario, v_conteos, p_usuario);
  end if;

  return v_conteos;
end;
$$;

revoke execute on function public.eliminar_datos_usuario(uuid, boolean) from public, anon, authenticated;
grant  execute on function public.eliminar_datos_usuario(uuid, boolean) to service_role;
