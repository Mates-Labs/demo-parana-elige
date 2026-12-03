-- =============================================================================
-- Lo Mejor de Paraná · Migración 4: almacenamiento de fotos (Supabase Storage)
-- -----------------------------------------------------------------------------
-- • "fotos-pendientes" (privado): las personas suben acá, a su propia carpeta
--   "{usuario_id}/...". Nadie más las ve salvo los admins.
-- • "fotos" (público): solo fotos aprobadas. Al aprobar, el servidor mueve el
--   archivo de un bucket al otro manteniendo la misma ruta.
-- Las imágenes llegan ya comprimidas desde el celular (WebP, máx. ~1600 px).
-- El límite de 2 MB y los tipos permitidos se validan también acá.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('fotos',            'fotos',            true,  2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('fotos-pendientes', 'fotos-pendientes', false, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- fotos-pendientes
-- -----------------------------------------------------------------------------
create policy "fotos-pendientes: sube a su carpeta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'fotos-pendientes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "fotos-pendientes: ve las suyas, el admin todas"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'fotos-pendientes'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.es_admin())
    )
  );

create policy "fotos-pendientes: borra las suyas, el admin todas"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'fotos-pendientes'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.es_admin())
    )
  );

-- -----------------------------------------------------------------------------
-- fotos (público): la lectura es libre por URL pública. Solo admins escriben
-- (por ejemplo, para subir fotos de lugares reales desde el panel).
-- -----------------------------------------------------------------------------
create policy "fotos: admin sube"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'fotos' and (select public.es_admin()));

create policy "fotos: admin edita"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'fotos' and (select public.es_admin()))
  with check (bucket_id = 'fotos' and (select public.es_admin()));

create policy "fotos: admin borra"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'fotos' and (select public.es_admin()));
