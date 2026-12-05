// Lecturas que dependen de la sesión (NO cacheadas). Leen cookies, así que los
// componentes que las usan van dentro de <Suspense>. Sin sesión devuelven null.

import "server-only";
import { obtenerUsuarioActual } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import { BUCKET_FOTOS_PENDIENTES, urlFotoPublica } from "@/lib/datos/mapeos";
import type { CategoriaConSeccion, EstadoModeracion } from "@/lib/tipos";

type LugarMini = { id: string; slug: string; nombre: string; estado: EstadoModeracion };

async function lugaresMini(ids: string[]): Promise<Map<string, LugarMini>> {
  const mapa = new Map<string, LugarMini>();
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) return mapa;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("lugares").select("id, slug, nombre, estado").in("id", unicos);
  for (const l of (data ?? []) as LugarMini[]) mapa.set(l.id, l);
  return mapa;
}

// ---------------------------------------------------------------------------
// Mi voto en una categoría
// ---------------------------------------------------------------------------
export type MiVoto = { lugarId: string; lugarSlug: string | null; lugarNombre: string | null; votadoEn: string; anulado: boolean };

/**
 * Voto actual de la persona en una categoría (temporada activa).
 * - null: no hay sesión (mostrar "Iniciá sesión para votar").
 * - { voto: null }: hay sesión pero todavía no votó.
 */
export async function obtenerMiVoto(categoriaId: string): Promise<{ voto: MiVoto | null } | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const temporada = await obtenerTemporadaActual();
  if (!temporada) return { voto: null };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("votos")
    .select("lugar_id, actualizado_en, anulado")
    .eq("usuario_id", usuario.id)
    .eq("categoria_id", categoriaId)
    .eq("temporada_id", temporada.id)
    .maybeSingle();
  if (error) {
    console.error("[datos/usuario] Error leyendo mi voto:", error.message);
    return { voto: null };
  }
  if (!data) return { voto: null };
  const fila = data as { lugar_id: string; actualizado_en: string; anulado: boolean };
  const lugar = (await lugaresMini([fila.lugar_id])).get(fila.lugar_id);
  return {
    voto: {
      lugarId: fila.lugar_id,
      lugarSlug: lugar?.slug ?? null,
      lugarNombre: lugar?.nombre ?? null,
      votadoEn: fila.actualizado_en,
      anulado: fila.anulado,
    },
  };
}

// ---------------------------------------------------------------------------
// Mis votos (temporada activa)
// ---------------------------------------------------------------------------
export type MiVotoDetalle = {
  categoria: CategoriaConSeccion;
  lugar: { id: string; slug: string; nombre: string };
  votadoEn: string;
  /** Anulado por el anti-fraude: no cuenta. */
  anulado: boolean;
};

/** Todos los votos de la persona en la temporada activa (null sin sesión). */
export async function obtenerMisVotos(): Promise<MiVotoDetalle[] | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const temporada = await obtenerTemporadaActual();
  if (!temporada) return [];

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("votos")
    .select("categoria_id, lugar_id, actualizado_en, anulado")
    .eq("usuario_id", usuario.id)
    .eq("temporada_id", temporada.id)
    .order("actualizado_en", { ascending: false });
  if (error) {
    console.error("[datos/usuario] Error leyendo mis votos:", error.message);
    return [];
  }
  const filas = data as { categoria_id: string; lugar_id: string; actualizado_en: string; anulado: boolean }[];
  const [categorias, lugares] = await Promise.all([obtenerCategorias(), lugaresMini(filas.map((f) => f.lugar_id))]);
  const porId = new Map(categorias.map((c) => [c.id, c]));

  return filas.flatMap((f) => {
    const categoria = porId.get(f.categoria_id);
    const lugar = lugares.get(f.lugar_id);
    if (!categoria || !lugar) return [];
    return [{ categoria, lugar: { id: lugar.id, slug: lugar.slug, nombre: lugar.nombre }, votadoEn: f.actualizado_en, anulado: f.anulado }];
  });
}

// ---------------------------------------------------------------------------
// Mis lugares propuestos
// ---------------------------------------------------------------------------
export type MiLugar = {
  id: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  estado: EstadoModeracion;
  motivoRechazo: string | null;
  creadoEn: string;
  categorias: { slug: string; nombre: string; estado: EstadoModeracion }[];
};

export async function obtenerMisLugares(): Promise<MiLugar[] | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("lugares")
    .select(
      "id, slug, nombre, barrio, estado, motivo_rechazo, creado_en, lugar_categorias (estado, categorias (slug, nombre))",
    )
    .eq("propuesto_por", usuario.id)
    .order("creado_en", { ascending: false });
  if (error) {
    console.error("[datos/usuario] Error leyendo mis lugares:", error.message);
    return [];
  }
  type Fila = {
    id: string;
    slug: string;
    nombre: string;
    barrio: string | null;
    estado: EstadoModeracion;
    motivo_rechazo: string | null;
    creado_en: string;
    lugar_categorias: { estado: EstadoModeracion; categorias: { slug: string; nombre: string } | { slug: string; nombre: string }[] | null }[] | null;
  };
  return (data as unknown as Fila[]).map((f) => ({
    id: f.id,
    slug: f.slug,
    nombre: f.nombre,
    barrio: f.barrio,
    estado: f.estado,
    motivoRechazo: f.motivo_rechazo,
    creadoEn: f.creado_en,
    categorias: (f.lugar_categorias ?? []).flatMap((lc) => {
      const c = Array.isArray(lc.categorias) ? lc.categorias[0] : lc.categorias;
      return c ? [{ slug: c.slug, nombre: c.nombre, estado: lc.estado }] : [];
    }),
  }));
}

// ---------------------------------------------------------------------------
// Mis fotos
// ---------------------------------------------------------------------------
export type MiFoto = {
  id: string;
  lugar: { slug: string; nombre: string; estado: EstadoModeracion } | null;
  estado: EstadoModeracion;
  motivoRechazo: string | null;
  creadoEn: string;
  /** Aprobada: URL pública. Pendiente/rechazada: URL firmada que vence en 1 hora (o null si falló). */
  url: string | null;
};

export async function obtenerMisFotos(): Promise<MiFoto[] | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("fotos")
    .select("id, lugar_id, ruta, estado, motivo_rechazo, creado_en")
    .eq("subida_por", usuario.id)
    .order("creado_en", { ascending: false });
  if (error) {
    console.error("[datos/usuario] Error leyendo mis fotos:", error.message);
    return [];
  }
  const filas = data as { id: string; lugar_id: string; ruta: string; estado: EstadoModeracion; motivo_rechazo: string | null; creado_en: string }[];
  const lugares = await lugaresMini(filas.map((f) => f.lugar_id));

  const privadas = filas.filter((f) => f.estado !== "aprobado").map((f) => f.ruta);
  const firmadas = new Map<string, string>();
  if (privadas.length > 0) {
    const { data: urls } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).createSignedUrls(privadas, 3600);
    for (const u of urls ?? []) if (u.path && u.signedUrl) firmadas.set(u.path, u.signedUrl);
  }

  return filas.map((f) => {
    const lugar = lugares.get(f.lugar_id);
    return {
      id: f.id,
      lugar: lugar ? { slug: lugar.slug, nombre: lugar.nombre, estado: lugar.estado } : null,
      estado: f.estado,
      motivoRechazo: f.motivo_rechazo,
      creadoEn: f.creado_en,
      url: f.estado === "aprobado" ? urlFotoPublica(f.ruta) : (firmadas.get(f.ruta) ?? null),
    };
  });
}

// ---------------------------------------------------------------------------
// Actividad (historial de votos y cambios)
// ---------------------------------------------------------------------------
export type MiActividad = {
  id: number;
  accion: "nuevo" | "cambio";
  categoria: { slug: string; nombre: string } | null;
  lugar: { slug: string; nombre: string } | null;
  lugarAnterior: { slug: string; nombre: string } | null;
  fecha: string;
};

export async function obtenerMiActividad(limite = 50): Promise<MiActividad[] | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("votos_historial")
    .select("id, accion, categoria_id, lugar_id, lugar_anterior_id, creado_en")
    .eq("usuario_id", usuario.id)
    .order("creado_en", { ascending: false })
    .limit(Math.min(Math.max(limite, 1), 200));
  if (error) {
    console.error("[datos/usuario] Error leyendo actividad:", error.message);
    return [];
  }
  const filas = data as { id: number; accion: "nuevo" | "cambio"; categoria_id: string; lugar_id: string; lugar_anterior_id: string | null; creado_en: string }[];
  const [categorias, lugares] = await Promise.all([
    obtenerCategorias(),
    lugaresMini(filas.flatMap((f) => (f.lugar_anterior_id ? [f.lugar_id, f.lugar_anterior_id] : [f.lugar_id]))),
  ]);
  const cat = new Map(categorias.map((c) => [c.id, { slug: c.slug, nombre: c.nombre }]));
  const mini = (id: string | null) => {
    const l = id ? lugares.get(id) : undefined;
    return l ? { slug: l.slug, nombre: l.nombre } : null;
  };
  return filas.map((f) => ({
    id: f.id,
    accion: f.accion,
    categoria: cat.get(f.categoria_id) ?? null,
    lugar: mini(f.lugar_id),
    lugarAnterior: mini(f.lugar_anterior_id),
    fecha: f.creado_en,
  }));
}
