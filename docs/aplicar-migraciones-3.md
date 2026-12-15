# Aplicar las migraciones de la fase 2 (13 en adelante)

Se pegan en el SQL Editor de Supabase, una por vez y en orden, esperando "Success". Se pueden volver a correr sin duplicar nada. Requieren las migraciones 1 a 12 (ver `docs/aplicar-migraciones.md` y `docs/aplicar-migraciones-2.md`). Cada tanda agrega su sección al final de este archivo.

| # | Archivo (en `supabase/migrations/`) | Tanda | Qué hace |
|---|---|---|---|
| 13 | `20261210000100_errores_app.sql` | T1 | Tabla `errores_app` (dedupe por huella y día, tope de 1.000 filas, retención de 14 días), `sanear_texto_error()`, `registrar_error()`, `purgar_errores()`, reemplaza `aplicar_retencion()` sumando la purga de errores y crea `resumen_admin_fase2()`. |
| 14 | `20261210000200_busqueda.sql` | T2 | Extensiones `pg_trgm` y `unaccent`, `normalizar_busqueda()`, columna `lugares.busqueda` (trigger + backfill), índice GIN trigram parcial y RPC `buscar()`. |
| 15 | `20261210000300_resenas_recomendacion.sql` | T3 | Reseñas por recomendación: `resenas.recomienda` y `aspectos`, `valoraciones_lugar.recomiendan`, reemplaza `proteger_resena()` y `recalcular_valoracion()`, amplía la vista `resenas_publicas`. |
| 16 | `20261210000400_reclamos_ediciones.sql` | T3 | Reclamos y ediciones del dueño: `solicitudes_lugar.contacto`, `lugares.verificado_por_rol`, reemplaza `validar_solicitud()`, `resolver_solicitud()`, `proteger_campos_sistema_lugar()`, `aplicar_retencion()` y `resumen_admin_fase2()`; crea `quitar_responsable()` y `purgar_solicitudes()`. |
| 17 | `20261210000450_lugares_reclamables.sql` | T3 | Solo se reclaman comercios: `lugar_es_reclamable()` y `validar_solicitud()`; `proteger_resena()` frena `(343) 456-7890` y `wa.me/`. |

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

## T3 · Migraciones 15 y 16 (reseñas por recomendación, reclamos y ediciones)

Orden: pegar la **15** y después la **16**, las dos **antes** de desplegar el código de la T3 (necesitan haber aplicado la 13 y la 14). Sin la 15, `GET /api/resenas` responde `503 { error: { code: "resenas_no_disponibles" } }` y las lecturas de reseñas devuelven vacío; sin la 16, las acciones de reclamo y edición fallan con un error genérico y `/admin/solicitudes` no carga (pide la columna `contacto`). La ficha pública sigue funcionando sin ninguna de las dos.

No hay variables de entorno nuevas. Los cupos usan `IP_HASH_SALT` y `SUPABASE_SECRET_KEY` (ya existentes).

Qué cambia para las personas: una reseña es "Lo recomiendo / No lo recomiendo" + texto de 10 a 500 caracteres + hasta 3 aspectos (atención, precio, ambiente, calidad, limpieza, rapidez). Las estrellas ya no se piden: la columna `estrellas` se conserva (nullable). Las reseñas viejas se convierten (4 o 5 estrellas = recomienda) y las que no tenían texto quedan **ocultas** con una nota. El porcentaje "X % lo recomienda" aparece solo con 5 o más reseñas publicadas. Quien reclama un lugar deja un teléfono o correo; ese contacto se borra 30 días después de resolver (lo hace el cron diario, `aplicar_retencion`). Toda edición del dueño pasa por moderación y se aplica recién al aprobar.

### Verificación (SQL Editor)

```sql
-- 1. Reseñas: columnas, restricciones y vista
select column_name, is_nullable from information_schema.columns
 where table_schema = 'public' and table_name = 'resenas' and column_name in ('estrellas', 'recomienda', 'aspectos');
--   estrellas YES · recomienda NO · aspectos NO
select conname from pg_constraint where conrelid = 'public.resenas'::regclass
   and conname in ('resenas_aspectos_validos', 'resenas_texto_obligatorio');                  -- 2 filas
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'resenas_publicas' order by ordinal_position;
--   termina en: ..., autor, recomienda, aspectos   (sin usuario_id, email ni ip_hash)
select count(*) filter (where texto is null and estado <> 'oculta') as sin_texto_visibles from public.resenas;  -- 0

-- 2. Valoraciones: recomiendan <= cantidad
select count(*) from public.valoraciones_lugar where recomiendan > cantidad;                  -- 0
select has_table_privilege('anon', 'public.resenas', 'select');                               -- false
select has_table_privilege('anon', 'public.resenas_publicas', 'select');                      -- true

-- 3. Triggers y funciones (las de trigger no las ejecuta ningún cliente)
select has_function_privilege('authenticated', 'public.proteger_resena()', 'execute');        -- false
select has_function_privilege('authenticated', 'public.validar_solicitud()', 'execute');      -- false
select has_function_privilege('anon', 'public.quitar_responsable(uuid,uuid,text)', 'execute');          -- false
select has_function_privilege('authenticated', 'public.quitar_responsable(uuid,uuid,text)', 'execute'); -- true (la función exige admin adentro)
select has_function_privilege('authenticated', 'public.purgar_solicitudes()', 'execute');     -- false
select has_function_privilege('service_role', 'public.purgar_solicitudes()', 'execute');      -- true

-- 4. Reclamos: columnas nuevas y lugares ya verificados con rol público
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'solicitudes_lugar' and column_name = 'contacto';   -- 1 fila
select count(*) from public.lugares where verificado_en is not null and verificado_por_rol is null; -- 0

-- 5. Resumen y retención (corren desde el editor, sin JWT)
select public.resumen_admin_fase2();          -- { errores_nuevos, ediciones_pendientes, reclamos_pendientes }
select public.aplicar_retencion();            -- ahora trae "solicitudes": { contactos, borradas }

-- 6. Pruebas de reglas (como admin del editor no aplican los filtros de personas comunes; se prueban desde la app):
--    * reseñar un lugar propio (responsable o propuesto por la persona) -> "No podés reseñar un lugar del que sos responsable."
--    * texto con "http://", un correo o 8+ dígitos -> "La reseña no puede incluir enlaces, correos ni teléfonos."
--    * 6.ª reseña del día -> "Llegaste al máximo de reseñas por día."
--    * 4.º reclamo pendiente -> "Tenés demasiadas solicitudes pendientes. ..."
```

### Probar desde la API (después de aplicar las migraciones y desplegar)

```bash
BASE=https://parana-elige.vercel.app   # o http://localhost:3000
curl -s -i "$BASE/api/resenas"                                          # 400 { error: { code: "lugar_invalido" } }
curl -s -i "$BASE/api/resenas?lugar=No%20Valido"                        # 400
curl -s -i "$BASE/api/resenas?lugar=no-existe-xyz"                      # 404 { error: { code: "lugar_no_encontrado" } }
curl -s -i "$BASE/api/resenas?lugar=costanera-alta&cursor=basura"       # 400 cursor_invalido
curl -s -i "$BASE/api/resenas?lugar=costanera-alta&limite=99"           # 400 limite_invalido
curl -s -i "$BASE/api/resenas?lugar=costanera-alta"                     # 200 { "items": [], "siguiente": null } + Cache-Control: public, s-maxage=60, stale-while-revalidate=300
# Con más de 10 reseñas publicadas, "siguiente" trae un cursor opaco:
curl -s "$BASE/api/resenas?lugar=<slug>&cursor=<siguiente>"
```

Respuesta de cada reseña: `{ id, recomienda, texto, aspectos, autor, creadoEn }` (autor abreviado, "Pedro R."; nunca ids de personas, correos ni IP).

### Flujo manual de comprobación (con la app desplegada)

1. Una cuenta de más de 24 h con Términos aceptados deja una reseña: queda **pendiente** (se ve solo en su ficha) y en `/admin/resenas` aparece con recomienda y aspectos.
2. Aprobarla la publica y la ficha muestra la reseña al instante; editarla la manda de nuevo a moderación.
3. Con 3 denuncias de personas distintas se oculta sola y aparece en `/admin/reportes`.
4. "¿Es tu lugar?" crea un reclamo `pendiente` con contacto y relación; `/admin/solicitudes` los muestra. Aprobarlo crea el responsable, marca `verificado_en` y `verificado_por_rol` y la ficha muestra "Verificado por el dueño" (o por el encargado).
5. El responsable propone horarios y datos de contacto: queda una solicitud `correccion` pendiente y recién al aprobarla se actualiza la ficha (`horario_nota` y `horarios_lugar`).
6. Para retirar a un responsable (y quitar la insignia si era el último): acción `quitarResponsable` del panel (llama a `quitar_responsable()`); también se puede desde SQL: `select public.quitar_responsable('<lugar_id>', '<usuario_id>', 'motivo');`.

## T3 · Migración 17 (solo comercios se reclaman, filtro de teléfonos)

Orden: después de la 16. No toca datos ni agrega variables de entorno. El código funciona sin ella (la app ya aplica la regla); la migración la repite en la base, que es la que frena un insert directo por la API.

Regla: alguna categoría aprobada entre restaurantes, parrillas, pizzerias, hamburgueserias, rotiserias, cafeterias, panaderias, heladerias, bares o teatro-y-cine; ninguna entre plazas-y-parques, rio-y-playas o miradores; y no es `teatro-3-de-febrero`. Para cambiarla hay que tocar `src/lib/datos/reclamable.ts` y `lugar_es_reclamable()`.

### Verificación (SQL Editor)

```sql
-- 1. La regla en dos espacios públicos:
select slug, public.lugar_es_reclamable(id) from public.lugares
 where slug in ('costanera-alta', 'teatro-3-de-febrero') order by slug;     -- ambos false
select count(*) filter (where public.lugar_es_reclamable(id)) as comercios, count(*) as aprobados
  from public.lugares where estado = 'aprobado';                            -- comercios > 0 y < aprobados

-- 2. Permisos y triggers vigentes:
select has_function_privilege('anon', 'public.lugar_es_reclamable(uuid)', 'execute');          -- false
select has_function_privilege('authenticated', 'public.lugar_es_reclamable(uuid)', 'execute'); -- false
select prosrc like '%lugar_es_reclamable%' from pg_proc where oid = 'public.validar_solicitud()'::regprocedure; -- true
select strpos(prosrc, '{0,2}){8,}') > 0 and strpos(prosrc, 'wa\.me/') > 0 from pg_proc where oid = 'public.proteger_resena()'::regprocedure; -- true

-- 3. Filtro de teléfonos (debe dar: true, true, false, false):
select t, t ~ '([0-9][ .()-]{0,2}){8,}' or t ~* '(https?://|www\.|\ywa\.me/)' as bloqueado
  from (values ('Llamá al (343) 456-7890'), ('wa.me/549343'),
               ('Pagamos $12.500 y $8.000 entre dos'), ('Abren de 20:00 a 00:30')) as v(t);

-- 4. Reclamos pendientes anteriores sobre lugares no reclamables (rechazarlos desde /admin/solicitudes):
select s.id, l.slug from public.solicitudes_lugar s join public.lugares l on l.id = s.lugar_id
 where s.tipo = 'reclamo' and s.estado = 'pendiente' and public.lugar_es_reclamable(l.id) is not true;
```

### Comprobación desde la app

`/lugar/costanera-alta` y `/lugar/teatro-3-de-febrero` no muestran "¿Es tu lugar?"; una pizzería sí.

## T4 · Migración 18 (`20261210000500_cuenta_datos.sql`): mis datos y baja de cuenta

Orden: después de la 17. Aplicarla no borra ni modifica datos. No agrega variables de entorno (usa `SUPABASE_SECRET_KEY`). Aplicala **antes** de desplegar: sin ella la descarga responde 503 y la baja contesta "todavía no está disponible" sin borrar nada.

Qué hace: suma `perfiles.eliminacion_en`, protege esa columna, crea `exportar_mis_datos()` (solo `authenticated`, lo propio) y `eliminar_datos_usuario()` (solo `service_role`). La baja quita la insignia con `quitar_responsable()` (migración 16).

### Verificación (SQL Editor)

```sql
-- 1. Columna y funciones
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'perfiles' and column_name = 'eliminacion_en';        -- 1 fila

-- 2. Permisos
select has_function_privilege('anon',          'public.exportar_mis_datos()', 'execute');              -- false
select has_function_privilege('authenticated', 'public.exportar_mis_datos()', 'execute');              -- true
select has_function_privilege('anon',          'public.eliminar_datos_usuario(uuid,boolean)', 'execute'); -- false
select has_function_privilege('authenticated', 'public.eliminar_datos_usuario(uuid,boolean)', 'execute'); -- false
select has_function_privilege('service_role',  'public.eliminar_datos_usuario(uuid,boolean)', 'execute'); -- true

-- 3. Sin sesión no exporta nada (desde el editor no hay auth.uid()): tiene que dar error 42501
select public.exportar_mis_datos();

-- 4. Exportación de una cuenta (simula su sesión; no escribe). No debe aparecer "ip_hash".
begin;
select set_config('request.jwt.claims', '{"sub":"<ID_DE_UNA_CUENTA>","role":"authenticated"}', true);
select public.exportar_mis_datos()::text not like '%ip_hash":%' as sin_hashes, public.exportar_mis_datos() -> 'cuenta';
rollback;

-- 5. Prueba del borrado SIN borrar nada: se revierte. Usar una cuenta de prueba que no sea admin.
begin;
select public.eliminar_datos_usuario('<ID_DE_PRUEBA>', false);   -- devuelve los conteos
select (select count(*) from public.votos where usuario_id = '<ID_DE_PRUEBA>')
     + (select count(*) from public.votos_historial where usuario_id = '<ID_DE_PRUEBA>')
     + (select count(*) from public.resenas where usuario_id = '<ID_DE_PRUEBA>')
     + (select count(*) from public.fotos where subida_por = '<ID_DE_PRUEBA>')
     + (select count(*) from public.solicitudes_lugar where usuario_id = '<ID_DE_PRUEBA>')
     + (select count(*) from public.lugar_responsables where usuario_id = '<ID_DE_PRUEBA>')
     + (select count(*) from public.reportes where usuario_id = '<ID_DE_PRUEBA>')
     + (select count(*) from public.lugares where propuesto_por = '<ID_DE_PRUEBA>') as filas_restantes;  -- 0
rollback;
```

### Después de una baja real (cuenta de prueba, desde la app)

```sql
select count(*) from auth.users where id = '<ID>';              -- 0
select count(*) from public.perfiles where id = '<ID>';         -- 0
select accion, detalle from public.auditoria where entidad_id = '<ID>' and accion like 'cuenta.%';  -- 2 filas, sin datos personales
select count(*) from storage.objects where name like '<ID>/%';  -- 0
-- Lugares verificados sin ninguna persona responsable (tiene que dar 0):
select count(*) from public.lugares l where l.verificado_en is not null
   and not exists (select 1 from public.lugar_responsables r where r.lugar_id = l.id);
```

Si `perfiles.eliminacion_en` quedó puesta y la cuenta sigue existiendo, la baja se cortó a mitad: la persona la termina volviendo a confirmar, o se pueden ver con `select id from public.perfiles where eliminacion_en is not null;`.
