-- =============================================================================
-- Paraná Elige · Migración 12: bucket privado de respaldos
-- -----------------------------------------------------------------------------
-- "respaldos" guarda, como máximo, dos archivos (respaldo-actual.json.gz y
-- respaldo-previo.json.gz) que escribe /api/cron/respaldo con la clave secreta.
-- Sin policies a propósito: con RLS activa en storage.objects, nadie con clave
-- pública ni sesión puede listar, leer ni escribir. Solo service_role (que se
-- saltea la RLS) accede.
--
-- Se puede correr más de una vez (idempotente).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('respaldos', 'respaldos', false, 52428800, array['application/gzip'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
