// Datos de prueba propios de cada archivo: una sección, una categoría activa y lugares aprobados con nombre y
// slug únicos. No dependen de los seeds (que pueden no estar cargados) y se borran al terminar.

import { randomUUID } from "node:crypto";
import type { Client } from "pg";

export type Escenario = {
  sufijo: string;
  seccionId: string;
  categoriaId: string;
  temporadaId: string;
  lugares: { id: string; slug: string; nombre: string }[];
  /** Borra todo lo creado (votos, cupones, lugares, categoría, sección). No toca la temporada compartida. */
  limpiar: () => Promise<void>;
};

/** Temporada activa que ya existe (la del seed) o una de prueba si no hay ninguna. */
async function temporadaActiva(sql: Client): Promise<{ id: string; propia: boolean }> {
  const existente = await sql.query<{ id: string }>("select id from public.temporadas where activa limit 1");
  if (existente.rows[0]) return { id: existente.rows[0].id, propia: false };
  const nueva = await sql.query<{ id: string }>(
    "insert into public.temporadas (slug, nombre, activa) values ($1, 'Temporada de prueba', true) returning id",
    [`prueba-${randomUUID().slice(0, 8)}`],
  );
  return { id: nueva.rows[0].id, propia: true };
}

export async function crearEscenario(sql: Client, cantidadLugares = 3): Promise<Escenario> {
  const sufijo = randomUUID().slice(0, 8);
  const temporada = await temporadaActiva(sql);
  const seccion = await sql.query<{ id: string }>(
    "insert into public.secciones (slug, nombre) values ($1, 'Sección de prueba') returning id",
    [`sec-${sufijo}`],
  );
  const categoria = await sql.query<{ id: string }>(
    "insert into public.categorias (seccion_id, slug, nombre, titulo, activa) values ($1, $2, 'Categoría de prueba', 'La mejor categoría de prueba', true) returning id",
    [seccion.rows[0].id, `cat-${sufijo}`],
  );
  const lugares: Escenario["lugares"] = [];
  for (let i = 1; i <= cantidadLugares; i++) {
    const slug = `lugar-${sufijo}-${i}`;
    const nombre = `Lugar de prueba ${sufijo} ${i}`;
    const fila = await sql.query<{ id: string }>(
      "insert into public.lugares (slug, nombre, estado, es_ejemplo) values ($1, $2, 'aprobado', true) returning id",
      [slug, nombre],
    );
    await sql.query(
      "insert into public.lugar_categorias (lugar_id, categoria_id, estado) values ($1, $2, 'aprobado')",
      [fila.rows[0].id, categoria.rows[0].id],
    );
    lugares.push({ id: fila.rows[0].id, slug, nombre });
  }

  const ids = lugares.map((l) => l.id);
  const limpiar = async () => {
    await sql.query("delete from public.cupon_codigos where cupon_id in (select id from public.cupones where lugar_id = any($1))", [ids]);
    await sql.query("delete from public.cupones where lugar_id = any($1)", [ids]);
    await sql.query("delete from public.votos_historial where categoria_id = $1", [categoria.rows[0].id]);
    await sql.query("delete from public.anulaciones_votos where alerta_id in (select id from public.alertas_votos where categoria_id = $1)", [categoria.rows[0].id]);
    await sql.query("delete from public.alertas_votos where categoria_id = $1", [categoria.rows[0].id]);
    await sql.query("delete from public.votos where categoria_id = $1", [categoria.rows[0].id]);
    await sql.query("delete from public.lugares where id = any($1)", [ids]);
    await sql.query("delete from public.categorias where id = $1", [categoria.rows[0].id]);
    await sql.query("delete from public.secciones where id = $1", [seccion.rows[0].id]);
    if (temporada.propia) await sql.query("delete from public.temporadas where id = $1", [temporada.id]);
  };

  return { sufijo, seccionId: seccion.rows[0].id, categoriaId: categoria.rows[0].id, temporadaId: temporada.id, lugares, limpiar };
}
