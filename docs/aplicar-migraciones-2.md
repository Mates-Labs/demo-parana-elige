# Aplicar las migraciones del lanzamiento (10 a 12)

Se pegan en el SQL Editor de Supabase, una por vez y en este orden, esperando "Success" entre cada una. Las tres se pueden volver a correr sin duplicar nada. Requieren que ya estén aplicadas las migraciones 1 a 9 (ver `docs/aplicar-migraciones.md`).

| # | Archivo (en `supabase/migrations/`) | Qué hace |
|---|---|---|
| 10 | `20261209001000_fotos_limites.sql` | `fotos-pendientes`: tope de 300 KB por archivo y solo WebP o JPEG. Índice único: una foto pendiente por persona y por lugar. Triggers de tope diario: 3 fotos y 5 propuestas de lugar cada 24 h por persona. |
| 11 | `20261209001100_uso_almacenamiento.sql` | RPC `uso_almacenamiento()` (solo admin): suma el peso de Storage por bucket y el tamaño de la base. Alimenta el contador del panel (aviso al pasar 700 MB). |
| 12 | `20261209001200_respaldos.sql` | Bucket privado `respaldos`, sin policies (solo la clave secreta lo usa). Lo escribe `/api/cron/respaldo`. |

Después de aplicarlas:

- `/admin` muestra "Espacio usado". Hasta que no esté la 11, muestra un aviso en lugar del contador.
- Proponer un lugar y subir fotos funcionan sin la 10, pero sin los topes duros de la base (los del servidor siguen activos). Conviene aplicarla antes del lanzamiento.
- Probar el respaldo una vez a mano (necesita `CRON_SECRET` y la clave secreta en Vercel):
  `curl -H "Authorization: Bearer $CRON_SECRET" https://parana-elige.vercel.app/api/cron/respaldo`
  Tiene que responder `{ "ok": true, ... }` y aparecer `respaldo-actual.json.gz` en Storage > respaldos.
