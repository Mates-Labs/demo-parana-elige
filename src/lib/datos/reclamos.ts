// Lecturas de reclamos y ediciones para la persona logueada (NO cacheadas: leen cookies, van dentro de
// <Suspense>). Se leen con la sesión, así la RLS entrega solo lo propio. Sin sesión devuelven vacío/null.
// El contacto que dejó la persona nunca se devuelve acá: solo lo ve el admin.

import "server-only";
import { obtenerUsuarioActual } from "@/lib/auth";
import { uno } from "@/lib/datos/mapeos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

type EstadoSolicitud = "pendiente" | "aprobada" | "rechazada";
type LugarMini = { slug: string; nombre: string };

export type MiSolicitud = {
  id: string;
  tipo: "reclamo" | "correccion";
  estado: EstadoSolicitud;
  lugar: LugarMini;
  /** Respuesta del admin (motivo del rechazo o aclaración). */
  notaAdmin: string | null;
  creadoEn: string;
};

/** Reclamos y correcciones de la persona logueada, de la más nueva a la más vieja (hasta 50). */
export async function obtenerMisSolicitudes(): Promise<MiSolicitud[]> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return [];
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("solicitudes_lugar")
    .select("id, tipo, estado, nota_admin, creado_en, lugares (slug, nombre)")
    .eq("usuario_id", usuario.id)
    .in("tipo", ["reclamo", "correccion"])
    .order("creado_en", { ascending: false })
    .limit(50);
  if (error) {
    console.error("[datos/reclamos] Error leyendo mis solicitudes:", error.code, error.message);
    return [];
  }
  type Fila = {
    id: string;
    tipo: "reclamo" | "correccion";
    estado: EstadoSolicitud;
    nota_admin: string | null;
    creado_en: string;
    lugares: LugarMini | LugarMini[] | null;
  };
  return (data as unknown as Fila[]).flatMap((f) => {
    const lugar = uno(f.lugares);
    if (!lugar) return [];
    return [{ id: f.id, tipo: f.tipo, estado: f.estado, lugar, notaAdmin: f.nota_admin, creadoEn: f.creado_en }];
  });
}

export type LugarResponsable = {
  lugarId: string;
  slug: string;
  nombre: string;
  rol: "duenio" | "encargado";
  /** Ya hay una edición esperando revisión para este lugar. */
  edicionPendiente: boolean;
};

/** Lugares de los que la persona es responsable verificada (para "Tus lugares" y el botón "Pedir cambios"). */
export async function obtenerMisLugaresResponsable(): Promise<LugarResponsable[]> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return [];
  const supabase = await crearClienteServidor();
  const [{ data, error }, { data: pendientes }] = await Promise.all([
    supabase.from("lugar_responsables").select("lugar_id, rol, lugares (slug, nombre, estado)").eq("usuario_id", usuario.id),
    supabase.from("solicitudes_lugar").select("lugar_id").eq("usuario_id", usuario.id).eq("tipo", "correccion").eq("estado", "pendiente"),
  ]);
  if (error) {
    console.error("[datos/reclamos] Error leyendo mis lugares:", error.code, error.message);
    return [];
  }
  const conPendiente = new Set(((pendientes ?? []) as { lugar_id: string }[]).map((p) => p.lugar_id));
  type Fila = { lugar_id: string; rol: "duenio" | "encargado"; lugares: (LugarMini & { estado: string }) | (LugarMini & { estado: string })[] | null };
  return (data as unknown as Fila[]).flatMap((f) => {
    const lugar = uno(f.lugares);
    if (!lugar || lugar.estado !== "aprobado") return [];
    return [{ lugarId: f.lugar_id, slug: lugar.slug, nombre: lugar.nombre, rol: f.rol, edicionPendiente: conPendiente.has(f.lugar_id) }];
  });
}

/** Qué pasó con el último reclamo de la persona sobre un lugar (null: no reclamó). Para el botón "¿Es tu lugar?". */
export type EstadoReclamo = { estado: EstadoSolicitud; notaAdmin: string | null; creadoEn: string };

export async function obtenerEstadoReclamo(lugarId: string): Promise<EstadoReclamo | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("solicitudes_lugar")
    .select("estado, nota_admin, creado_en")
    .eq("lugar_id", lugarId)
    .eq("usuario_id", usuario.id)
    .eq("tipo", "reclamo")
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[datos/reclamos] Error leyendo el estado del reclamo:", error.code, error.message);
    return null;
  }
  if (!data) return null;
  const f = data as { estado: EstadoSolicitud; nota_admin: string | null; creado_en: string };
  return { estado: f.estado, notaAdmin: f.nota_admin, creadoEn: f.creado_en };
}

/**
 * ¿La persona logueada es responsable verificada de este lugar? (para mostrar "Pedir cambios").
 * Devuelve su rol o null. El servidor igual lo vuelve a comprobar en proponerEdicionLugar().
 */
export async function obtenerMiRolEnLugar(lugarId: string): Promise<"duenio" | "encargado" | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("lugar_responsables")
    .select("rol")
    .eq("lugar_id", lugarId)
    .eq("usuario_id", usuario.id)
    .maybeSingle();
  if (error) {
    console.error("[datos/reclamos] Error leyendo mi rol:", error.code, error.message);
    return null;
  }
  return (data as { rol: "duenio" | "encargado" } | null)?.rol ?? null;
}
