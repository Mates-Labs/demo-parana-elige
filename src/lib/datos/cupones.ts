// Lectura de cupones. Público: vista cupones_publicos (cacheada). Persona: mis_cupones(). Admin: tablas con su sesión.
// Sin la migración 22 (o con cupones_activos = false) todo devuelve vacío: la web se ve como si no hubiera cupones.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { obtenerUsuarioActual } from "@/lib/auth";
import { estadoVisibleCodigo } from "@/lib/cupones";
import { clienteAdmin } from "@/lib/datos/admin";
import { uno } from "@/lib/datos/mapeos";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClientePublico } from "@/lib/supabase/publico";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { CodigoCuponAdmin, CuponAdmin, CuponPublico, EstadoCodigoCupon, EstadoCupon, MiCupon } from "@/lib/tipos";

export const TAG_CUPONES = "cupones";

/** Error de "la tabla o función no existe todavía" (migración sin aplicar): no es una falla. */
function faltaMigracion(error: { code?: string } | null): boolean {
  return error?.code === "PGRST205" || error?.code === "PGRST202" || error?.code === "42P01" || error?.code === "42883";
}

/**
 * Beneficios que HOY se están entregando, por lugar: { [lugarId]: CuponPublico }. Cacheado con la etiqueta
 * "cupones" (se invalida al crear, pausar o entregar). Con el interruptor apagado devuelve {}.
 * Dura unos minutos en caché: las fechas se vuelven a comprobar con cuponSeEntrega() en pantalla.
 */
export async function obtenerCuponesActivos(): Promise<Record<string, CuponPublico>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_CUPONES);

  if (!supabaseConfigurado()) return {};
  const { data, error } = await crearClientePublico()
    .from("cupones_publicos")
    .select("lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, restantes, disponible");
  if (error) {
    if (!faltaMigracion(error)) console.error("[datos/cupones] Error leyendo los cupones activos:", error.code, error.message);
    return {};
  }
  type Fila = {
    lugar_id: string;
    titulo: string;
    condiciones: string;
    desde: string;
    hasta: string;
    canje_hasta: string;
    tope: number;
    restantes: number;
    disponible: boolean;
  };
  return Object.fromEntries(
    (data as unknown as Fila[]).map((f) => [
      f.lugar_id,
      {
        lugarId: f.lugar_id,
        titulo: f.titulo,
        condiciones: f.condiciones,
        desde: f.desde,
        hasta: f.hasta,
        canjeHasta: f.canje_hasta,
        tope: f.tope,
        restantes: f.restantes,
        disponible: f.disponible,
      } satisfies CuponPublico,
    ]),
  );
}

type FilaMiCupon = {
  codigo: string;
  estado: EstadoCodigoCupon;
  lugar_slug: string | null;
  lugar_nombre: string | null;
  titulo: string;
  condiciones: string;
  canje_hasta: string;
  entregado_en: string | null;
  usado_en: string | null;
};

export function aMiCupon(f: FilaMiCupon): MiCupon {
  return {
    codigo: f.codigo,
    lugar: { slug: f.lugar_slug ?? "", nombre: f.lugar_nombre ?? "" },
    titulo: f.titulo,
    condiciones: f.condiciones,
    canjeHasta: f.canje_hasta,
    estado: f.estado,
    entregadoEn: f.entregado_en,
    usadoEn: f.usado_en,
  };
}

/** Los códigos de la persona logueada, el más nuevo primero (hasta 50). Sin sesión o sin migración: []. Va dentro de <Suspense>. */
export async function obtenerMisCupones(): Promise<MiCupon[]> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return [];
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("mis_cupones");
  if (error) {
    if (!faltaMigracion(error)) console.error("[datos/cupones] mis_cupones:", error.code, error.message);
    return [];
  }
  return (data as FilaMiCupon[]).map(aMiCupon);
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

/** ¿Está encendida la entrega de cupones? null si no se pudo leer (sin migración o sin permiso). Solo admin. */
export async function obtenerCuponesEncendidos(): Promise<boolean | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.from("ajustes_cupones").select("cupones_activos").eq("id", 1).maybeSingle();
  if (error) {
    if (!faltaMigracion(error)) console.error("[datos/cupones] ajustes_cupones:", error.code, error.message);
    return null;
  }
  return (data as { cupones_activos: boolean } | null)?.cupones_activos ?? null;
}

/** Todos los cupones con sus entregas y canjes (más nuevos primero). null si no hay permiso o falla. */
export async function obtenerCuponesAdmin(): Promise<CuponAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("cupones")
    .select("id, titulo, condiciones, desde, hasta, canje_hasta, tope, entregados, estado, pedido_por, creado_en, lugares (id, slug, nombre)")
    .order("creado_en", { ascending: false })
    .limit(200);
  if (error) {
    if (!faltaMigracion(error)) console.error("[datos/cupones] cupones admin:", error.code, error.message);
    return null;
  }
  type Ref = { id: string; slug: string; nombre: string };
  type Fila = {
    id: string;
    titulo: string;
    condiciones: string;
    desde: string;
    hasta: string;
    canje_hasta: string;
    tope: number;
    entregados: number;
    estado: EstadoCupon;
    pedido_por: string;
    creado_en: string;
    lugares: Ref | Ref[] | null;
  };
  const filas = data as unknown as Fila[];

  const canjeados = new Map<string, number>();
  if (filas.length > 0) {
    const { data: usados, error: errorUsados } = await supabase
      .from("cupon_codigos")
      .select("cupon_id")
      .eq("estado", "usado")
      .in("cupon_id", filas.map((f) => f.id))
      .limit(20_000);
    if (errorUsados) console.error("[datos/cupones] canjes:", errorUsados.code, errorUsados.message);
    for (const u of (usados ?? []) as { cupon_id: string }[]) canjeados.set(u.cupon_id, (canjeados.get(u.cupon_id) ?? 0) + 1);
  }

  return filas.flatMap((f) => {
    const lugar = uno(f.lugares);
    if (!lugar) return [];
    return [
      {
        id: f.id,
        lugar,
        titulo: f.titulo,
        condiciones: f.condiciones,
        desde: f.desde,
        hasta: f.hasta,
        canjeHasta: f.canje_hasta,
        tope: f.tope,
        entregados: f.entregados,
        canjeados: canjeados.get(f.id) ?? 0,
        estado: f.estado,
        pedidoPor: f.pedido_por,
        creadoEn: f.creado_en,
      } satisfies CuponAdmin,
    ];
  });
}

/** Códigos de un cupón (hasta 500), para que el admin marque un canje cuando el local no tiene responsable. Sin datos de personas. */
export async function obtenerCodigosCuponAdmin(cuponId: string): Promise<CodigoCuponAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const [{ data, error }, { data: cupon }] = await Promise.all([
    supabase
      .from("cupon_codigos")
      .select("id, codigo, estado, creado_en, usado_en")
      .eq("cupon_id", cuponId)
      .order("creado_en", { ascending: false })
      .limit(500),
    supabase.from("cupones").select("canje_hasta").eq("id", cuponId).maybeSingle(),
  ]);
  if (error) {
    console.error("[datos/cupones] códigos admin:", error.code, error.message);
    return null;
  }
  const canjeHasta = (cupon as { canje_hasta: string } | null)?.canje_hasta ?? new Date(0).toISOString();
  return (data as { id: string; codigo: string; estado: Exclude<EstadoCodigoCupon, "vencido">; creado_en: string; usado_en: string | null }[]).map((f) => ({
    id: f.id,
    codigo: f.codigo,
    estado: estadoVisibleCodigo(f.estado, canjeHasta),
    entregadoEn: f.creado_en,
    usadoEn: f.usado_en,
  }));
}

/** Lugares publicados (id, nombre, zona), para elegir el lugar de un cupón. Hasta 1.000, por nombre. null si falla. */
export async function obtenerLugaresParaCupon(): Promise<{ id: string; slug: string; nombre: string; barrio: string | null }[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.from("lugares").select("id, slug, nombre, barrio").eq("estado", "aprobado").order("nombre").limit(1000);
  if (error) {
    console.error("[datos/cupones] lugares para cupón:", error.code, error.message);
    return null;
  }
  return data as { id: string; slug: string; nombre: string; barrio: string | null }[];
}

/** Un cupón por id (admin). undefined si no existe; null si no hay permiso o falla. */
export async function obtenerCuponAdmin(id: string): Promise<CuponAdmin | null | undefined> {
  const todos = await obtenerCuponesAdmin();
  if (todos === null) return null;
  return todos.find((c) => c.id === id);
}
