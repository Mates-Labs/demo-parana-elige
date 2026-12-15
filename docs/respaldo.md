# Respaldo semanal y cómo restaurarlo

## Qué hace

Cada domingo a las 06:00 UTC, Vercel Cron llama a `/api/cron/respaldo` (definido en `vercel.json`, aparte del cron diario). La ruta:

1. Exige `Authorization: Bearer <CRON_SECRET>` (lo manda Vercel solo; la comparación es de tiempo constante, igual que en `/api/cron/diario`). No usa ninguna variable nueva: reutiliza `CRON_SECRET` y la clave secreta que ya está en Vercel.
2. Lee, de a 1000 filas, estas tablas: `secciones`, `categorias`, `temporadas`, `perfiles` (solo columnas no sensibles), `lugares`, `lugar_categorias`, `horarios_lugar`, `lugar_responsables`, `fotos` (metadatos, no los archivos), `votos` (sin `ip_hash`), `conteo_votos`, `resenas`, `reportes`, `solicitudes_lugar`, `auditoria`, `ajustes_antifraude` y `ajustes_resenas`. No se exportan `votos_historial` ni `resenas_internas` (llevan hashes de IP), ni `limites_tasa`, `alertas_votos` y `clics_lugar` (se regeneran).
3. Arma un único JSON comprimido con gzip y lo sube al bucket **privado** `respaldos` con nombre fijo `respaldo-actual.json.gz`, **reemplazando** el anterior. El bucket no tiene policies: solo la clave secreta (`service_role`) lo ve.
4. Responde `{ ok, bytes, filas: { tabla: n }, huerfanas }`.
5. De paso borra de `fotos-pendientes` los archivos con más de 3 días que nunca se registraron en `fotos` (subidas abandonadas) para no gastar espacio.

Protecciones:

- Si el respaldo sale vacío (sin lugares ni categorías) no se sube nada y la ruta responde 500.
- Si el nuevo pesa **menos de la mitad** que el actual, el actual **se conserva** y el nuevo se guarda aparte como `respaldo-previo.json.gz` para revisarlo. La ruta responde 500 para que el cron aparezca en rojo en Vercel. Si el cambio es legítimo (por ejemplo, una limpieza grande a propósito), se acepta llamando una vez a la ruta con `?forzar=1`.
- Máximo dos archivos en el bucket (`actual` y `previo`), así que el costo en Storage es de unos pocos MB.

## Restaurar

El script `scripts/restaurar-respaldo.mjs` baja el archivo con la clave secreta del entorno y reimporta con `upsert` en el orden de dependencias (padres antes que hijos). **Por defecto es una simulación (`--dry-run`)**: no escribe nada, solo muestra cuántas filas trae el respaldo y cuántas hay ahora en la base.

```bash
# 1) Simulación: no escribe nada
node --env-file=.env.local scripts/restaurar-respaldo.mjs

# 2) Restaurar de verdad
node --env-file=.env.local scripts/restaurar-respaldo.mjs --aplicar

# Variantes
node --env-file=.env.local scripts/restaurar-respaldo.mjs --previo                 # usa respaldo-previo.json.gz
node --env-file=.env.local scripts/restaurar-respaldo.mjs --archivo ./copia.json.gz # un archivo copiado afuera
node --env-file=.env.local scripts/restaurar-respaldo.mjs --tablas lugares,fotos --aplicar
```

### Cuentas eliminadas

Restaurar no revive a quien borró su cuenta. Antes de escribir (y también en la simulación) el script arma la lista de cuentas eliminadas con: las filas `cuenta.eliminar` y `cuenta.eliminar_datos` de la auditoría (del respaldo y de la base actual) y los perfiles del respaldo cuyo acceso ya no existe en Auth. De esas cuentas omite perfil, votos (y los descuenta de `conteo_votos`), reseñas, fotos, solicitudes, rol de responsable (y la insignia si eran las únicas) y propuestas pendientes; las denuncias y propuestas revisadas quedan sin autor. Si no puede leer la auditoría o Auth, no restaura nada. Las fotos que la persona dejó "sin su nombre" no se reponen desde el respaldo (si la fila actual existe, queda como está). La lógica está en `scripts/filtrar-cuentas-eliminadas.mjs`.

Si la mayoría de los perfiles no tiene cuenta en Auth (por ejemplo, proyecto nuevo) el script se detiene; `--omitir-sin-auth` lo fuerza.

Los datos de una cuenta eliminada siguen dentro de los archivos del bucket `respaldos` hasta que se reemplazan: el actual, el domingo siguiente; el `previo`, apenas un respaldo sale bien (se borra). En total, como máximo 14 días salvo que el respaldo semanal falle: en ese caso hay que revisarlo.

Notas:

- `.env.local` tiene que tener `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY`. Nunca se escriben en el código ni en el archivo del respaldo.
- Los `upsert` pisan las filas con la misma clave y **no borran** las que existan de más.
- `perfiles` depende de `auth.users`: restaura bien dentro del mismo proyecto, pero en un proyecto nuevo las cuentas de Auth tienen que existir antes (los usuarios no están en el respaldo).
- `votos` dispara los triggers de conteo; por eso `conteo_votos` se restaura después y deja los números exactos del respaldo.
- `auditoria` usa una identidad `GENERATED ALWAYS`: solo se repone si la tabla está vacía.
- Los archivos de fotos (Storage) **no** están en el respaldo, solo sus metadatos.

## Límites honestos

- Es un **respaldo lógico dentro del mismo proyecto de Supabase**. Protege de borrados o ediciones accidentales (alguien anula votos de más, un `delete` sin `where`, un error de código).
- **No protege de la pérdida del proyecto** (pausa que no se pueda revertir, borrado de la cuenta, caída del proveedor): el respaldo vive en el mismo lugar que los datos.
- Tampoco guarda más de una semana de historia útil: el archivo se reemplaza cada domingo. Entre domingos se pierde lo que pasó.
- El plan gratis no trae backups nativos. El respaldo semanal es el único plan B hasta que eso cambie.

## Qué hacer al pasar a Pro

Con el plan Pro, Supabase hace **backups diarios automáticos** de la base (siete días de retención, con restauración desde el panel; la opción de punto en el tiempo es un complemento aparte). Entonces:

- Se puede dejar este cron como segunda capa (cuesta casi nada) o sacar la entrada de `vercel.json`.
- Los backups nativos **no incluyen los archivos de Storage**: si se quieren las fotos respaldadas, hay que copiarlas aparte (por ejemplo con `rclone` por el endpoint S3 de Storage).

## Copiarlo afuera (opcional, no está creado)

Para cubrir la pérdida del proyecto, una opción es un GitHub Action semanal que copie el archivo a otro lugar. Descripción, sin crear nada todavía:

1. Un workflow `.github/workflows/copiar-respaldo.yml` con `schedule` (por ejemplo `0 12 * * 0`, unas horas después del cron) y `workflow_dispatch`.
2. Secretos del repositorio: `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY`.
3. Un paso con Node que use `@supabase/supabase-js` para descargar `respaldos/respaldo-actual.json.gz` con la clave secreta.
4. **Cifrar antes de guardar** (por ejemplo `gpg --symmetric --cipher-algo AES256` con una passphrase en un secreto): el archivo tiene nombres, roles y datos de moderación; nunca debe quedar en claro en un repositorio ni en un artifact público.
5. Subirlo con `actions/upload-artifact` (`retention-days: 30`) o a un bucket externo (S3, Cloudflare R2, Google Drive).
6. Que el job falle si el archivo pesa 0 bytes, para que GitHub avise por mail.

Para recuperar desde esa copia: descifrar y correr el script con `--archivo ./respaldo-actual.json.gz`.
