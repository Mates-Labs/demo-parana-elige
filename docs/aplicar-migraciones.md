# Aplicar migraciones y seed en el SQL Editor de Supabase

Proyecto nuevo y vacío. Pegar cada archivo entero, en este orden, y ejecutar (Run). Esperar "Success" antes de pasar al siguiente. Todas las migraciones nuevas y los seeds se pueden volver a correr sin duplicar nada.

| # | Archivo (en `supabase/`) | Tamaño |
|---|---|---|
| 1 | `migrations/20261203000100_esquema.sql` | 22 KB |
| 2 | `migrations/20261203000200_votos_y_antifraude.sql` | 15 KB |
| 3 | `migrations/20261203000300_rls.sql` | 11 KB |
| 4 | `migrations/20261203000400_storage.sql` | 3 KB |
| 5 | `migrations/20261204000500_fase2a4.sql` | 6 KB |
| 6 | `migrations/20261209000600_perfiles_contacto.sql` | 21 KB |
| 7 | `migrations/20261209000700_resenas.sql` | 19 KB |
| 8 | `migrations/20261209000800_solicitudes_auditoria.sql` | 17 KB |
| 9 | `migrations/20261209000900_retencion.sql` | 4 KB |
| 10 | `seed.sql` (secciones, 17 categorías, temporada 2026) | 5 KB |
| 11 | `seed_lugares.sql` (300 lugares, categorías y 19 fotos libres) | 76 KB |

Notas:

- Los pasos 1 a 5 ya existían; el 6 incluye los `GRANT` explícitos del Data API para todo lo anterior (el proyecto nuevo no los da solo).
- El 4 crea buckets y policies de Storage: hace falta que el proyecto tenga el schema `storage` (todo proyecto Supabase lo trae).
- Si `seed_lugares.sql` se regenera y supera 120 KB, el script lo parte en `seed_lugares_1.sql`, `_2.sql`… y se corren en ese orden.
- El paso 11 termina con un `select` de control: tiene que devolver `lugares = 300`, `lugares_con_categoria = 300`, `pertenencias = 331`, `fotos_libres = 19`.
- Ya no se usa `seed_demo_votos.sql` (era para los lugares de ejemplo, que dejaron de existir).
- Las categorías `pizzerias`, `hamburgueserias`, `cafeterias` y `atardeceres` quedan activas; el resto, inactivas. Para activar todas: `update public.categorias set activa = true;`.

Con la CLI (`supabase db push`) basta correr los pasos 10 y 11 a mano con `psql "$SUPABASE_DB_URL" -f ...`: el seed no corre con `db push`.

Regenerar los lugares: `node scripts/generar-seed-lugares.mjs` (flag `--actualizar` para que pise los ya cargados).
