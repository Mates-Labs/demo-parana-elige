# Aplicar las migraciones de la fase 2 (13 en adelante)

Se pegan en el SQL Editor de Supabase, una por vez y en orden, esperando "Success". Se pueden volver a correr sin duplicar nada. Requieren las migraciones 1 a 12 (ver `docs/aplicar-migraciones.md` y `docs/aplicar-migraciones-2.md`). Cada tanda agrega su sección al final de este archivo.

| # | Archivo (en `supabase/migrations/`) | Tanda | Qué hace |
|---|---|---|---|
| 13 | `20261210000100_errores_app.sql` | T1 | Tabla `errores_app` (dedupe por huella y día, tope de 1.000 filas, retención de 14 días), `sanear_texto_error()`, `registrar_error()`, `purgar_errores()`, reemplaza `aplicar_retencion()` sumando la purga de errores y crea `resumen_admin_fase2()`. |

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
