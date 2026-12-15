# Aplicar las migraciones de la fase 3 (19 en adelante)

Se pegan en el SQL Editor de Supabase, una por vez y en orden, esperando "Success". Se pueden volver a correr sin duplicar nada. Requieren las migraciones 1 a 18 (ver `docs/aplicar-migraciones.md`, `-2.md` y `-3.md`). Cada tanda agrega su sección al final de este archivo.

| # | Archivo (en `supabase/migrations/`) | Tanda | Qué hace |
|---|---|---|---|
| 19 | `20261220000100_guardados.sql` | T5 | Tabla `guardados` ("Quiero ir": privada, solo lugares publicados, máximo 200) y reemplazo de `exportar_mis_datos()` y `eliminar_datos_usuario()` para incluirla. |
| 20 | `20261220000200_avisos_correo.sql` | T5 | `perfiles.avisos_correo`, cola `avisos_correo`, triggers de moderación, `tomar_avisos()`, `purgar_avisos()`, y reemplazo de `aplicar_retencion()` y `resumen_admin_fase2()`. |

Las dos se aplican **antes** de mergear el código de la T5. El código tolera que falten (guardados y avisos quedan apagados), pero así no hay ventana sin datos.

## T5 · Verificación (SQL Editor)

### Estructura y permisos

```sql
-- RLS activa en las dos tablas nuevas:
select relname, relrowsecurity from pg_class
 where oid in ('public.guardados'::regclass, 'public.avisos_correo'::regclass);   -- true, true

-- guardados: solo personas con sesión, sin UPDATE
select has_table_privilege('anon', 'public.guardados', 'select');                 -- false
select has_table_privilege('authenticated', 'public.guardados', 'select');        -- true
select has_table_privilege('authenticated', 'public.guardados', 'update');        -- false
select has_column_privilege('authenticated', 'public.guardados', 'creado_en', 'insert');  -- false

-- avisos_correo: sin acceso desde el cliente
select has_table_privilege('anon', 'public.avisos_correo', 'select');             -- false
select has_table_privilege('authenticated', 'public.avisos_correo', 'select');    -- false

-- Funciones de la cola: solo la clave secreta
select has_function_privilege('authenticated', 'public.tomar_avisos(integer)', 'execute');  -- false
select has_function_privilege('authenticated', 'public.purgar_avisos()', 'execute');        -- false
select has_function_privilege('service_role', 'public.tomar_avisos(integer)', 'execute');   -- true
select has_function_privilege('authenticated', 'public.eliminar_datos_usuario(uuid,boolean)', 'execute');  -- false
select has_function_privilege('authenticated', 'public.exportar_mis_datos()', 'execute');   -- true

-- Triggers (4 filas)
select tgname from pg_trigger
 where tgname in ('guardados_limitar', 'lugares_encolar_aviso', 'fotos_encolar_aviso', 'solicitudes_encolar_aviso');

-- Todos quedan con los avisos activados
select count(*) filter (where avisos_correo) as activos, count(*) as total from public.perfiles;
```

### La moderación encola un aviso (no deja nada escrito)

Necesita un lugar pendiente propuesto por alguna persona. Todo se deshace con `rollback`.

```sql
begin;
update public.lugares set estado = 'aprobado'
 where id = (select id from public.lugares where estado = 'pendiente' and propuesto_por is not null limit 1);
select tipo, datos, estado from public.avisos_correo order by id desc limit 1;   -- lugar_aprobado · pendiente
select * from public.tomar_avisos(1);                                            -- estado 'enviando', intentos 1
rollback;
```

Si no hay ningún lugar pendiente, proponé uno desde la web con una cuenta que no sea admin.

### Retención y resumen

```sql
select public.aplicar_retencion();      -- el jsonb ahora trae la clave "avisos"
select public.resumen_admin_fase2();    -- ahora trae "avisos_fallidos"
```

### Guardados (con la web, sesión iniciada)

Guardar y quitar un lugar; después `select * from public.guardados;`. Descargar "mis datos" tiene que traer `guardados` y `avisos_por_correo`.

## Encender el correo

Sin estas variables no se envía nada y los avisos quedan en la cola (caducan a los 7 días). Van en Vercel → Settings → Environment Variables, solo en **Production**, marcadas como sensibles. Después hay que volver a desplegar.

- **Gmail (ahora):** en la cuenta del proyecto, activar la verificación en dos pasos, crear una contraseña de aplicación y cargar `SMTP_USUARIO` y `SMTP_CLAVE_APP`.
- **Resend (con dominio propio):** verificar el dominio y cargar `RESEND_API_KEY` y `CORREO_REMITENTE`. Tiene prioridad sobre Gmail.

Antes de encenderlo, conviene vaciar lo que se haya acumulado si no querés que salga:

```sql
delete from public.avisos_correo where estado = 'pendiente';
```

Topes propios: 100 correos por día; 5 después de cada moderación y 30 en el cron diario. Un aviso se reintenta hasta 4 veces; los reintentos los hace el cron, así que en la práctica es uno por día.

El envío es "al menos una vez": si la función se corta justo después de enviar, el aviso puede salir repetido (Resend lo evita con la clave de idempotencia; Gmail no).

Para probar: proponer un lugar con una cuenta común, aprobarlo desde otra cuenta admin y revisar:

```sql
select id, tipo, estado, intentos, error, enviado_en from public.avisos_correo order by id desc limit 5;
```

`error` guarda solo un código (`smtp_EAUTH` = contraseña de aplicación mal cargada, `resend_403` = dominio o clave).

## Comprobaciones con curl (producción)

```bash
# Enlace de baja sin firma válida: 400 y no modifica nada
curl -i "https://parana-elige.vercel.app/api/avisos/baja?u=00000000-0000-0000-0000-000000000000&t=x"

# Cron: ahora devuelve también "avisos"
curl -H "Authorization: Bearer $CRON_SECRET" https://parana-elige.vercel.app/api/cron/diario
# -> { "ok": true, "db": "up", "retencion": {...}, "avisos": { "enviados": 0, "fallidos": 0, "omitidos": 0 } }
```

## Restaurar un respaldo

`guardados` y `perfiles.avisos_correo` entran en el respaldo semanal; la cola de avisos no. Restaurar puede disparar los triggers y encolar avisos viejos: apenas termine, correr el `delete` de la sección anterior.

## Volver atrás

El código anterior funciona con estas migraciones aplicadas. Para dejar de encolar sin borrar nada:

```sql
drop trigger if exists lugares_encolar_aviso on public.lugares;
drop trigger if exists fotos_encolar_aviso on public.fotos;
drop trigger if exists solicitudes_encolar_aviso on public.solicitudes_lugar;
```
