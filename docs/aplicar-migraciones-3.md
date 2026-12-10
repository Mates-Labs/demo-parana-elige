# Aplicar las migraciones de la fase 2 (13 en adelante)

Se pegan en el SQL Editor de Supabase, una por vez y en orden, esperando "Success". Se pueden volver a correr sin duplicar nada. Requieren las migraciones 1 a 12 (ver `docs/aplicar-migraciones.md` y `docs/aplicar-migraciones-2.md`). Cada tanda agrega su sección al final de este archivo.

| # | Archivo (en `supabase/migrations/`) | Tanda | Qué hace |
|---|---|---|---|
| 13 | `20261210000100_errores_app.sql` | T1 | Tabla `errores_app` (dedupe por huella y día, tope de 1.000 filas, retención de 14 días), `sanear_texto_error()`, `registrar_error()`, `purgar_errores()`, reemplaza `aplicar_retencion()` sumando la purga de errores y crea `resumen_admin_fase2()`. |
| 14 | `20261210000200_busqueda.sql` | T2 | Extensiones `pg_trgm` y `unaccent`, `normalizar_busqueda()`, columna `lugares.busqueda` (trigger + backfill), índice GIN trigram parcial y RPC `buscar()`. |

## T1 · Migración 13 (errores de la app)

Orden: aplicarla **antes** de desplegar el código de la T1 (el código tolera su ausencia: el contador queda en 0 y el cron sigue funcionando con la retención vieja, pero no se guardan errores).

No hay variables de entorno nuevas. El cron diario necesita `CRON_SECRET` y `SUPABASE_SECRET_KEY` (ya existentes).

### Verificación (SQL Editor)

```sql
-- 1. La tabla existe, con RLS activa y sin acceso para anon:
select relrowsecurity from pg_class where oid = 'public.errores_app'::regclass;            -- true
select has_table_privilege('anon', 'public.errores_app', 'select');                         -- false
select has_table_privilege('authenticated', 'public.errores_app', 'insert');                -- false

-- 2. Las funciones solo las ejecuta la clave secreta (registrar/purgar) o admins (resumen):
select has_function_privilege('anon', 'public.registrar_error(text,text,text,text,text)', 'execute');          -- false
select has_function_privilege('authenticated', 'public.registrar_error(text,text,text,text,text)', 'execute'); -- false
select has_function_privilege('service_role', 'public.registrar_error(text,text,text,text,text)', 'execute');  -- true
select has_function_privilege('authenticated', 'public.purgar_errores()', 'execute');                          -- false

-- 3. Saneo (sin datos personales):
select public.sanear_texto_error('Fallo para ana@mail.com id 123456789 token abcdefghijklmnopqrstuvwxyz012345');
-- esperado: Fallo para <email> id <n> token <token>

-- 4. Alta y dedupe (el editor SQL corre como postgres, sin JWT: pasa). Debe quedar 1 fila con veces = 2:
select public.registrar_error(repeat('a', 64), 'cliente', 'Prueba', '/lugar/x?q=1', 'abc');
select public.registrar_error(repeat('a', 64), 'cliente', 'Prueba', '/lugar/x?q=1', 'abc');
select huella, origen, mensaje, ruta, digest, veces from public.errores_app where huella = repeat('a', 64);
--   ruta esperada: /lugar/x (sin query)

-- 5. Retención y resumen (resumen_admin_fase2 sin JWT también corre desde el editor):
select public.aplicar_retencion();            -- el jsonb ahora trae la clave "errores"
select public.resumen_admin_fase2();          -- { "errores_nuevos": N }

-- 6. Limpiar la prueba:
delete from public.errores_app where huella = repeat('a', 64);
```

### Probar el cron y /api/errores en producción

```bash
# Retención diaria (devuelve los conteos de cada regla, incluida "errores"):
curl -H "Authorization: Bearer $CRON_SECRET" https://parana-elige.vercel.app/api/cron/diario
# -> { "ok": true, "db": "up", "retencion": { "votos": 0, ..., "errores": 0 } }

# Reporte de error de navegador (204 sin cuerpo; repetirlo suma "veces" en /admin/errores):
curl -i -X POST https://parana-elige.vercel.app/api/errores \
  -H "Content-Type: application/json" \
  -d '{"origen":"cliente","mensaje":"Prueba de alerta","ruta":"/prueba"}'
```

## T2 · Migración 14 (búsqueda global)

Orden: aplicarla **antes** de desplegar el código de la T2. Sin ella `GET /api/buscar` responde `503 { error: { code: "busqueda_no_disponible" } }` (sin detalle interno, sin caché) y las imágenes OG funcionan igual (no dependen de la migración).

No hay variables de entorno nuevas. El límite por IP (60/min) usa `IP_HASH_SALT` y `SUPABASE_SECRET_KEY` (ya existentes); si falta alguna o la base no responde, la búsqueda sigue funcionando (falla abierta).

Qué hace: `create extension if not exists pg_trgm / unaccent with schema extensions` (ya vienen en Supabase), `normalizar_busqueda()` (minúsculas, sin tildes ni signos), `lugares.busqueda` recalculada por trigger en cada insert/update (nombre, dirección, barrio, rubro, etiquetas; nadie puede escribirla a mano) con backfill, índice `lugares_busqueda_trgm` (GIN, parcial `estado = 'aprobado'`) y `buscar(p_q, p_limite)` (`stable`, `security invoker`: la RLS limita a lugares aprobados y categorías activas; `execute` solo para `anon` y `authenticated`). El backfill toca `actualizado_en` de los lugares una vez (el trigger existente). A la escala actual (cientos de lugares) Postgres puede preferir un recorrido secuencial al índice; no afecta el tiempo de respuesta.

### Verificación (SQL Editor)

```sql
-- 1. Extensiones, columna, trigger e índice:
select extname, extnamespace::regnamespace from pg_extension where extname in ('pg_trgm', 'unaccent');  -- 2 filas, esquema extensions
select count(*) filter (where busqueda = '') as vacias, count(*) as total from public.lugares;          -- vacias = 0
select tgname from pg_trigger where tgrelid = 'public.lugares'::regclass and tgname = 'lugares_busqueda'; -- 1 fila
select indexname from pg_indexes where indexname = 'lugares_busqueda_trgm';                              -- 1 fila

-- 2. Normalización (tildes, mayúsculas, ñ, signos):
select public.normalizar_busqueda('  PIZZERÍA Ñandú, "Don Pepe''s"  ');  -- pizzeria nandu don pepe s

-- 3. Permisos: anon y authenticated pueden buscar:
select has_function_privilege('anon', 'public.buscar(text,integer)', 'execute');           -- true
select has_function_privilege('authenticated', 'public.buscar(text,integer)', 'execute');  -- true

-- 4. Búsqueda (como postgres no hay RLS: probar también desde la API, ver abajo):
select jsonb_pretty(public.buscar('pizza'));          -- categoría Pizzerías + lugares de rubro Pizzería
select jsonb_pretty(public.buscar('pizzeriaa'));      -- tolera un error de tipeo
select jsonb_pretty(public.buscar('costanera'));      -- por barrio/nombre
select jsonb_pretty(public.buscar('pareja'));         -- por etiqueta "Ideal en pareja"
select public.buscar('x');                            -- {"lugares": [], "categorias": []}
```

### Verificación desde la API (después de aplicar la migración y desplegar)

```bash
BASE=https://parana-elige.vercel.app   # o http://localhost:3000
curl -s -i "$BASE/api/buscar"                       # 400 { error: { code: "consulta_invalida" } }
curl -s -i "$BASE/api/buscar?q=a"                   # 400
curl -s -i "$BASE/api/buscar?q=pizza"               # 200 { lugares: [...], categorias: [...] } + Cache-Control: public, s-maxage=60, stale-while-revalidate=300
curl -s "$BASE/api/buscar?q=pizzeriaa"              # 200, tolera el error de tipeo
curl -s "$BASE/api/buscar?q=costanera"              # 200
# Imágenes OG (no dependen de la migración): PNG 1200x630 de ~30-40 KB con la plantilla provisoria
curl -s -o /tmp/r.png -w "%{http_code} %{content_type} %{size_download}\n" "$BASE/api/og/ranking/pizzerias"
curl -s -o /tmp/l.png -w "%{http_code} %{content_type} %{size_download}\n" "$BASE/api/og/lugar/costanera-alta"
curl -s -i "$BASE/api/og/lugar/no-existe"           # 404 JSON
```
