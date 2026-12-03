-- =============================================================================
-- Lo Mejor de Paraná · Migración 3: Row Level Security
-- -----------------------------------------------------------------------------
-- Regla general:
--   • Cualquiera (incluso sin sesión) lee lo APROBADO y lo ACTIVO.
--   • Cada persona crea, ve y edita SOLO lo suyo (propuestas, fotos, votos).
--   • Los admins pueden todo.
--   • Los votos NO se escriben desde el navegador: solo vía emitir_voto() desde
--     el servidor, para que nadie se saltee el rate limit ni el hash de IP.
-- `(select auth.uid())` va entre paréntesis para que Postgres lo evalúe una vez
-- por consulta y no por fila (recomendación de Supabase).
-- =============================================================================

alter table public.perfiles            enable row level security;
alter table public.secciones           enable row level security;
alter table public.categorias          enable row level security;
alter table public.temporadas          enable row level security;
alter table public.lugares             enable row level security;
alter table public.lugar_categorias    enable row level security;
alter table public.fotos               enable row level security;
alter table public.votos               enable row level security;
alter table public.votos_historial     enable row level security;
alter table public.conteo_votos        enable row level security;
alter table public.alertas_votos       enable row level security;
alter table public.ajustes_antifraude  enable row level security;
alter table public.limites_tasa        enable row level security;  -- sin políticas: nadie la toca desde afuera

-- -----------------------------------------------------------------------------
-- perfiles
-- -----------------------------------------------------------------------------
create policy "perfiles: cada uno ve el suyo, el admin ve todos"
  on public.perfiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));

create policy "perfiles: cada uno edita el suyo"
  on public.perfiles for update
  to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()))
  with check (id = (select auth.uid()) or (select public.es_admin()));
-- (el trigger perfiles_proteger_rol impide auto-ascenderse a admin)

-- -----------------------------------------------------------------------------
-- secciones
-- -----------------------------------------------------------------------------
create policy "secciones: lectura pública"
  on public.secciones for select
  to anon, authenticated
  using (true);

create policy "secciones: admin gestiona"
  on public.secciones for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- categorias
-- -----------------------------------------------------------------------------
create policy "categorias: lectura pública de las activas"
  on public.categorias for select
  to anon, authenticated
  using (activa or (select public.es_admin()));

create policy "categorias: admin gestiona"
  on public.categorias for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- temporadas
-- -----------------------------------------------------------------------------
create policy "temporadas: lectura pública"
  on public.temporadas for select
  to anon, authenticated
  using (true);

create policy "temporadas: admin gestiona"
  on public.temporadas for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- lugares
-- -----------------------------------------------------------------------------
create policy "lugares: lectura pública de los aprobados"
  on public.lugares for select
  to anon, authenticated
  using (
    estado = 'aprobado'
    or propuesto_por = (select auth.uid())
    or (select public.es_admin())
  );

create policy "lugares: cualquier persona logueada propone"
  on public.lugares for insert
  to authenticated
  with check (propuesto_por = (select auth.uid()) or (select public.es_admin()));

create policy "lugares: edita su propuesta mientras está pendiente"
  on public.lugares for update
  to authenticated
  using (
    (propuesto_por = (select auth.uid()) and estado = 'pendiente')
    or (select public.es_admin())
  )
  with check (
    (propuesto_por = (select auth.uid()) and estado = 'pendiente')
    or (select public.es_admin())
  );

create policy "lugares: borra su propuesta pendiente"
  on public.lugares for delete
  to authenticated
  using (
    (propuesto_por = (select auth.uid()) and estado = 'pendiente')
    or (select public.es_admin())
  );

-- -----------------------------------------------------------------------------
-- lugar_categorias
-- -----------------------------------------------------------------------------
create policy "lugar_categorias: lectura pública de los aprobados"
  on public.lugar_categorias for select
  to anon, authenticated
  using (
    estado = 'aprobado'
    or propuesto_por = (select auth.uid())
    or (select public.es_admin())
  );

-- Se puede proponer un lugar (aprobado o propio) para una categoría activa.
create policy "lugar_categorias: cualquier persona logueada propone"
  on public.lugar_categorias for insert
  to authenticated
  with check (
    (select public.es_admin())
    or (
      propuesto_por = (select auth.uid())
      and exists (
        select 1 from public.categorias c
        where c.id = categoria_id and c.activa
      )
      and exists (
        select 1 from public.lugares l
        where l.id = lugar_id
          and (l.estado = 'aprobado' or l.propuesto_por = (select auth.uid()))
      )
    )
  );

create policy "lugar_categorias: borra su propuesta pendiente"
  on public.lugar_categorias for delete
  to authenticated
  using (
    (propuesto_por = (select auth.uid()) and estado = 'pendiente')
    or (select public.es_admin())
  );

create policy "lugar_categorias: admin modera"
  on public.lugar_categorias for update
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- fotos
-- -----------------------------------------------------------------------------
create policy "fotos: lectura pública de las aprobadas"
  on public.fotos for select
  to anon, authenticated
  using (
    estado = 'aprobado'
    or subida_por = (select auth.uid())
    or (select public.es_admin())
  );

-- Se suben fotos a lugares aprobados (o a una propuesta propia).
create policy "fotos: cualquier persona logueada sube"
  on public.fotos for insert
  to authenticated
  with check (
    (select public.es_admin())
    or (
      subida_por = (select auth.uid())
      -- La ruta tiene que empezar con su propio id (igual que en Storage).
      and split_part(ruta, '/', 1) = (select auth.uid())::text
      and exists (
        select 1 from public.lugares l
        where l.id = lugar_id
          and (l.estado = 'aprobado' or l.propuesto_por = (select auth.uid()))
      )
    )
  );

create policy "fotos: borra su foto pendiente"
  on public.fotos for delete
  to authenticated
  using (
    (subida_por = (select auth.uid()) and estado = 'pendiente')
    or (select public.es_admin())
  );

create policy "fotos: admin modera"
  on public.fotos for update
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- votos: solo lectura de los propios. Sin políticas de insert/update/delete
-- para clientes: se escribe únicamente con emitir_voto() desde el servidor.
-- -----------------------------------------------------------------------------
create policy "votos: cada uno ve los suyos, el admin ve todos"
  on public.votos for select
  to authenticated
  using (usuario_id = (select auth.uid()) or (select public.es_admin()));

-- -----------------------------------------------------------------------------
-- votos_historial: solo admin
-- -----------------------------------------------------------------------------
create policy "votos_historial: solo admin"
  on public.votos_historial for select
  to authenticated
  using ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- conteo_votos: lectura pública (de lugares aprobados), sin escritura directa
-- -----------------------------------------------------------------------------
create policy "conteo_votos: lectura pública"
  on public.conteo_votos for select
  to anon, authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- alertas_votos y ajustes_antifraude: solo admin
-- -----------------------------------------------------------------------------
create policy "alertas_votos: admin gestiona"
  on public.alertas_votos for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

create policy "ajustes_antifraude: admin lee"
  on public.ajustes_antifraude for select
  to authenticated
  using ((select public.es_admin()));

create policy "ajustes_antifraude: admin edita"
  on public.ajustes_antifraude for update
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- -----------------------------------------------------------------------------
-- Defensa extra: aunque no haya políticas, sacamos los permisos de escritura
-- directa sobre tablas que solo maneja el servidor.
-- -----------------------------------------------------------------------------
revoke insert, update, delete on public.votos            from anon, authenticated;
revoke insert, update, delete on public.votos_historial  from anon, authenticated;
revoke insert, update, delete on public.conteo_votos     from anon, authenticated;
revoke all                    on public.limites_tasa     from anon, authenticated;
