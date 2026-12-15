# Aplicar las migraciones de la fase 3 · T6 (21 y 22)

Se pegan en el SQL Editor de Supabase, una por vez y en orden, esperando "Success". Se pueden volver a correr sin duplicar nada. Requieren las migraciones 1 a 20 (ver `aplicar-migraciones.md`, `-2.md`, `-3.md` y `-4.md`).

| # | Archivo (en `supabase/migrations/`) | Qué hace |
|---|---|---|
| 21 | `20261220000300_antifraude_votos.sql` | Anulación **reversible** de votos (lotes `anulaciones_votos`, `anular_votos()`, `restaurar_anulacion()`), cola de revisión con señales (`obtener_votos_alerta()`), alertas nuevas `cambios_repetidos` y `ritmo_imposible`, cierre del agujero de `perfiles.creado_en`, retención del hash de IP en las alertas, `resumen_admin_fase3()`. |
| 22 | `20261220000400_cupones.sql` | Cupones por votar: `ajustes_cupones`, `cupones`, `cupon_codigos`, vista pública `cupones_publicos`, `otorgar_cupones()`, `canjear_cupon()`, `deshacer_canje()`, `mis_cupones()`, suspensión de códigos al anular un voto, `purgar_cupones()`, y reemplazo de `exportar_mis_datos()` y `eliminar_datos_usuario()`. |

Se aplican **antes** de mergear el código de la T6.

## Los cupones quedan APAGADOS

`ajustes_cupones.cupones_activos` nace en `false` y esta migración **no lo enciende** (si la fila ya existe, no la toca). Mientras esté apagado:

- `otorgar_cupones()` devuelve `apagado` y no entrega nada;
- la vista `cupones_publicos` no devuelve filas (la web no muestra ninguna etiqueta "Beneficio por votar");
- el admin puede cargar y activar cupones (se ven en `/admin/cupones`), pero nadie los recibe.

No hay botón en la web para encenderlo (ni un admin puede: la tabla no tiene `update` para `authenticated`). Se enciende **a mano** desde el SQL Editor, solo cuando se cumpla todo esto:

1. El proyecto pasó a Vercel Pro (Hobby es solo para uso no comercial).
2. Un abogado revisó Términos, Bases del ranking, Privacidad y el acuerdo con cada local (Ley 24.240, arts. 7, 8 y 10 bis).
3. El primer local tiene su acuerdo firmado y su cupón cargado y activado.
4. `IP_HASH_SALT` está cargada en Vercel (sin ella la huella no se calcula y no se entrega nada).

```sql
-- Encender
update public.ajustes_cupones set cupones_activos = true where id = 1;
-- Apagar (los códigos ya entregados siguen valiendo y se pueden canjear)
update public.ajustes_cupones set cupones_activos = false where id = 1;
```

La lista de beneficios se cachea unos minutos en la web: después de encender o apagar, la etiqueta aparece o desaparece en hasta 5 minutos (o en el próximo deploy).

## Checklist para ENCENDER los cupones

Hacer todo esto **antes** de ejecutar el SQL de encendido, en este orden:

- [ ] Cambiar la frase "Hoy los beneficios por votar están apagados" en `/terminos` (sección 5, `src/app/terminos/page.tsx`) para que describa las reglas vigentes.
- [ ] Cambiar la frase "Hoy esos beneficios están apagados" en `/privacidad` (sección 13, `src/app/privacidad/page.tsx`).
- [ ] Subir `VERSION_TERMINOS` en `src/lib/terminos.ts` para que cada persona vuelva a aceptar los Términos actualizados.
- [ ] Vercel Pro contratado (Hobby es solo para uso no comercial).
- [ ] Revisión legal hecha de Términos, Bases del ranking y Privacidad.
- [ ] Acuerdo escrito firmado con cada local que ofrezca un beneficio.
- [ ] `IP_HASH_SALT` cargada en Vercel.
- [ ] Deploy de los textos nuevos en producción y verificado.
- [ ] Recién entonces, el SQL:

```sql
-- Encender
update public.ajustes_cupones set cupones_activos = true where id = 1;
-- Apagar (los códigos ya entregados siguen valiendo y se pueden canjear)
update public.ajustes_cupones set cupones_activos = false where id = 1;
```

## Verificación (SQL Editor)

### Estructura y permisos

```sql
-- RLS activa en todas las tablas nuevas (todas true)
select relname, relrowsecurity from pg_class
 where oid in ('public.anulaciones_votos'::regclass, 'public.ajustes_cupones'::regclass,
               'public.cupones'::regclass, 'public.cupon_codigos'::regclass);

-- El interruptor está apagado
select cupones_activos from public.ajustes_cupones;                                    -- false

-- Cupones: nadie anónimo; el cliente no escribe el interruptor ni la huella
select has_table_privilege('anon', 'public.cupones', 'select');                        -- false
select has_table_privilege('anon', 'public.cupon_codigos', 'select');                  -- false
select has_table_privilege('authenticated', 'public.ajustes_cupones', 'update');       -- false
select has_column_privilege('authenticated', 'public.cupon_codigos', 'huella', 'select');   -- false
select has_column_privilege('authenticated', 'public.cupon_codigos', 'codigo', 'select');   -- true (RLS: solo los suyos)
select has_table_privilege('authenticated', 'public.cupon_codigos', 'insert');         -- false
select has_table_privilege('authenticated', 'public.cupon_codigos', 'update');         -- false

-- Vista pública: la ve cualquiera, pero no trae pedido_por ni códigos
select has_table_privilege('anon', 'public.cupones_publicos', 'select');               -- true
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'cupones_publicos' order by ordinal_position;
-- lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, restantes, disponible

-- Anulaciones: solo admin
select has_table_privilege('anon', 'public.anulaciones_votos', 'select');              -- false
select has_table_privilege('authenticated', 'public.anulaciones_votos', 'insert');     -- false

-- Funciones del servidor: solo la clave secreta (todas false para anon y authenticated, true para service_role)
select f,
       has_function_privilege('anon', f, 'execute')          as anon,
       has_function_privilege('authenticated', f, 'execute') as authenticated,
       has_function_privilege('service_role', f, 'execute')  as service_role
  from unnest(array[
    'public.otorgar_cupones(uuid,uuid,text)',
    'public.canjear_cupon(text,uuid,uuid)',
    'public.cupon_codigo_nuevo()',
    'public.purgar_cupones()',
    'public.votos_de_alerta(uuid)',
    'public.cuenta_creada_en(uuid)',
    'public.detectar_conducta_cuenta(uuid,uuid)',
    'public.emitir_voto(uuid,uuid,uuid,text)'
  ]) as f;

-- Funciones del admin: las ve authenticated (verifican es_admin() adentro), nunca anon
select f,
       has_function_privilege('anon', f, 'execute')          as anon,
       has_function_privilege('authenticated', f, 'execute') as authenticated
  from unnest(array[
    'public.anular_votos(uuid,uuid[],text)',
    'public.restaurar_anulacion(uuid,uuid[])',
    'public.obtener_votos_alerta(uuid)',
    'public.deshacer_canje(uuid)',
    'public.mis_cupones()',
    'public.resumen_admin_fase3()'
  ]) as f;
-- anon = false, authenticated = true en las seis
```

### Cierre del agujero de `perfiles`

```sql
-- Ya no se puede editar creado_en ni id desde el cliente (false, false); el nombre y los avisos siguen editables (true, true)
select has_column_privilege('authenticated', 'public.perfiles', 'creado_en', 'update') as creado_en,
       has_column_privilege('authenticated', 'public.perfiles', 'id', 'update')         as id,
       has_column_privilege('authenticated', 'public.perfiles', 'nombre', 'update')     as nombre,
       has_column_privilege('authenticated', 'public.perfiles', 'avisos_correo', 'update') as avisos;

-- Triggers
select tgname from pg_trigger
 where tgname in ('perfiles_proteger_rol', 'votos_actualizado_en', 'votos_suspender_codigos', 'cupones_validar', 'cupones_auditar');
-- 5 filas
```

### Backfill de los votos ya anulados (no cambia ningún conteo)

```sql
-- Cada alerta con votos anulados quedó con un lote; los votos anulados apuntan a él
select (select count(*) from public.anulaciones_votos) as lotes,
       (select count(*) from public.votos where anulado and anulacion_id is null) as anulados_sin_lote,
       (select count(*) from public.votos where anulado) as anulados;
-- anulados_sin_lote debe ser 0 (salvo votos cuya alerta ya se había borrado)
```

### Entrega de un cupón, probada y deshecha

Esta prueba **no deja nada escrito**: termina en un error a propósito y Postgres revierte todo. Enciende el interruptor, crea un cupón de prueba para el lugar de un voto real, entrega un código dos veces y devuelve el resultado en el mensaje de error (`RESULTADO: ...`). Necesita al menos un voto vigente de una cuenta con más de 24 h.

```sql
do $$
declare
  v record;
  v_cupon uuid;
  r1 jsonb; r2 jsonb; r3 jsonb;
  v_activo boolean;
begin
  update public.ajustes_cupones set cupones_activos = true where id = 1;

  select vt.usuario_id, vt.lugar_id into v
    from public.votos vt
    join public.perfiles p on p.id = vt.usuario_id
   where not vt.anulado and p.rol = 'usuario'
     and public.cuenta_creada_en(vt.usuario_id) < now() - interval '2 days'
     and not exists (select 1 from public.lugar_responsables r where r.lugar_id = vt.lugar_id and r.usuario_id = vt.usuario_id)
   order by vt.creado_en limit 1;
  if v.usuario_id is null then raise exception 'RESULTADO: no hay un voto de prueba adecuado'; end if;

  insert into public.cupones (lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, pedido_por, estado)
  values (v.lugar_id, 'Prueba de cupón', 'Condiciones de prueba que no se publican jamás.',
          now() - interval '1 year', now() + interval '1 day', now() + interval '2 days', 3, 'prueba interna', 'activo')
  returning id into v_cupon;

  r1 := public.otorgar_cupones(v.usuario_id, v.lugar_id, repeat('a', 64));   -- otorgado (con código de 8 caracteres)
  r2 := public.otorgar_cupones(v.usuario_id, v.lugar_id, repeat('a', 64));   -- ya_tenia (el mismo código)
  select public.canjear_cupon(r1 ->> 'codigo', v.lugar_id, (select id from public.perfiles where rol = 'admin' limit 1)) into r3;  -- ok

  select cupones_activos into v_activo from public.ajustes_cupones where id = 1;
  raise exception 'RESULTADO: entrega=% | repetida=% | canje=% | interruptor_dentro_de_la_prueba=% | entregados=%',
    r1 ->> 'resultado', r2 ->> 'resultado', r3 ->> 'resultado', v_activo,
    (select entregados from public.cupones where id = v_cupon);
end;
$$;
-- Esperado: RESULTADO: entrega=otorgado | repetida=ya_tenia | canje=ok | interruptor_dentro_de_la_prueba=t | entregados=1

-- Y después de la prueba, todo sigue como estaba:
select cupones_activos from public.ajustes_cupones;                 -- false
select count(*) from public.cupones where titulo = 'Prueba de cupón';   -- 0
```

Si algo da distinto, no sigas: avisame con el mensaje exacto.

### Retención y resumen

```sql
select public.aplicar_retencion();      -- ahora trae "alertas_sin_ip", "alertas_borradas" y "cupones"
select public.resumen_admin_fase3();    -- alertas_abiertas, lotes_vigentes, cupones_activos, cupones_apagados (true)
```

## Qué cambia para el resto del sistema

- **Votos anulados**: ya no son definitivos. En `/admin/alertas` el admin elige qué votos anular (con motivo), ve el historial de lotes y puede restaurarlos. La persona sigue viendo `anulado = true` en su voto, pero el motivo que ve es siempre "Revisión de actividad sospechosa": el motivo real queda solo para el admin.
- **Nada se anula solo.** Las señales ordenan la revisión (lo que alcanza el umbral `revision_puntos`, 4 por defecto, viene preseleccionado, pero lo confirma una persona).
- **`votos.actualizado_en`** ahora cambia solo si se cambia de lugar o categoría. Antes también cambiaba al anular/restaurar y cuando el cron borraba el hash de IP a los 90 días; eso habría vuelto "nuevos" a votos viejos.
- **Hash de IP**: se sigue borrando a los 90 días en `votos`, `votos_historial` y reseñas; ahora también en `alertas_votos` (y la cuenta señalada). Las alertas ya resueltas se borran a los 12 meses de su creación (no de su resolución). La huella del correo de los cupones se borra 30 días después de que vence el canje. Hay que mantener `/privacidad` al día con estos plazos.
- **`perfiles`**: `creado_en` e `id` no se pueden cambiar desde el navegador (ni siquiera un admin con su sesión). `terminos_aceptados_en` y `mayor_18_confirmado_en` solo se pueden fijar "a ahora" (la acción `aceptarTerminos` sigue funcionando). El `update` quedó limitado por columna: nombre, avatar, avisos, términos, rol y suspensión.
- **Exportar y eliminar la cuenta** incluyen cupones y alertas. Respaldo semanal: se suman `anulaciones_votos`, `cupones`, `cupon_codigos` (sin huella) y las columnas nuevas de `votos`; el interruptor (`ajustes_cupones`) **no** se respalda, para que restaurar nunca encienda los cupones.
- **Si las migraciones no están aplicadas**: votar, ranking y cuentas siguen igual (cupones y vistas devuelven vacío). `/admin/alertas` con selección de votos, lotes y `/admin/cupones` necesitan la 21 y la 22.

## Volver atrás

Apagar los cupones (instrucción de arriba) alcanza para detener cualquier entrega. Para frenar la detección nueva sin borrar nada:

```sql
update public.ajustes_antifraude set ritmo_votos = 1000000, cambios_umbral = 1000000;
```

Los umbrales de revisión (puntos, minutos, cantidades) se ajustan en `ajustes_antifraude`: `revision_puntos` (4), `voto_inmediato_min` (10), `ip_cuentas_lugar` (3), `ip_lugar_horas` (24), `cambios_umbral` (5), `cambios_horas` (24), `ritmo_votos` (12), `ritmo_segundos` (60). Los límites de cupones en `ajustes_cupones`: `max_codigos_semana` (3), `semana_dias` (7), `cuenta_min_horas` (24).
