"use server";

// Server Actions del panel admin para reseñas, reportes, solicitudes, usuarios y orden de categorías.
// Mismas reglas que acciones/admin.ts: exigen admin, validan, auditan, invalidan caché y devuelven Resultado.

import { updateTag } from "next/cache";
import { auditar } from "@/lib/acciones/auditoria";
import { moderarFoto } from "@/lib/acciones/admin";
import { adminParaAccion, esUuid, falloBase, textoOpcional } from "@/lib/acciones/comun";
import { despacharTrasModerar } from "@/lib/correo/tras-moderar";
import { TAG_CATEGORIAS } from "@/lib/datos/categorias";
import { TAG_LUGARES } from "@/lib/datos/lugares";
import { TAG_RANKINGS } from "@/lib/datos/ranking";
import { tagResenas, TAG_RESENAS, TAG_RESENAS_RESUMEN } from "@/lib/datos/resenas";
import { exito, fallo, type Resultado } from "@/lib/resultado";
import { crearClienteServidor } from "@/lib/supabase/servidor";

function capturar(contexto: string, e: unknown) {
  console.error(`[admin] ${contexto}:`, e instanceof Error ? e.message : e);
  return fallo("error", "Algo salió mal. Probá de nuevo.");
}

const MOTIVO_OBLIGATORIO = "Escribí el motivo.";

// ---------------------------------------------------------------------------
// Reseñas
// ---------------------------------------------------------------------------
export type DecisionResena = "publicada" | "rechazada" | "oculta";

/** Publica, rechaza u oculta una reseña. Rechazar y ocultar piden motivo (lo ve la autora o el autor). */
export async function moderarResena(resenaId: string, decision: DecisionResena, motivo?: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(resenaId) || !["publicada", "rechazada", "oculta"].includes(decision)) return fallo("datos_invalidos", "Datos inválidos.");
    const motivoLimpio = textoOpcional(motivo, 300);
    if (decision !== "publicada" && !motivoLimpio) return fallo("datos_invalidos", MOTIVO_OBLIGATORIO, { motivo: MOTIVO_OBLIGATORIO });

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .from("resenas")
      .update({
        estado: decision,
        motivo_rechazo: decision === "publicada" ? null : motivoLimpio,
        revisado_por: admin.id,
        revisado_en: new Date().toISOString(),
      })
      .eq("id", resenaId)
      .select("id, lugar_id");
    if (error) return falloBase(error, "Moderar reseña");
    if (!data?.length) return fallo("no_encontrado", "La reseña no existe.");

    // El cambio de estado lo audita un trigger de la base (resenas_auditar).
    updateTag(TAG_LUGARES);
    updateTag(tagResenas((data[0] as { lugar_id: string }).lugar_id));
    updateTag(TAG_RESENAS_RESUMEN);
    const mensajes = { publicada: "Reseña publicada.", rechazada: "Reseña rechazada.", oculta: "Reseña ocultada." };
    return exito(null, mensajes[decision]);
  } catch (e) {
    return capturar("moderarResena", e);
  }
}

// ---------------------------------------------------------------------------
// Reportes
// ---------------------------------------------------------------------------
export type OpcionesReporte = {
  nota?: string;
  /** Resuelto: retira el contenido reportado (reseña: la oculta; foto: la rechaza). Los lugares se editan aparte. */
  retirarContenido?: boolean;
  /** Descartado: si la reseña quedó oculta automáticamente por reportes, la vuelve a publicar. */
  restaurarContenido?: boolean;
};

export async function resolverReporte(reporteId: string, decision: "resuelto" | "descartado", opciones: OpcionesReporte = {}): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(reporteId) || (decision !== "resuelto" && decision !== "descartado")) return fallo("datos_invalidos", "Datos inválidos.");
    const nota = textoOpcional(opciones.nota, 500);

    const supabase = await crearClienteServidor();
    const { data: reporte, error: errorLeer } = await supabase
      .from("reportes")
      .select("id, tipo, objetivo_id, estado")
      .eq("id", reporteId)
      .maybeSingle();
    if (errorLeer) return falloBase(errorLeer, "Leer reporte");
    if (!reporte) return fallo("no_encontrado", "El reporte no existe.");
    if (reporte.estado !== "abierto") return fallo("datos_invalidos", "Ese reporte ya fue resuelto.");
    const tipo = reporte.tipo as "resena" | "foto" | "lugar";
    const objetivoId = reporte.objetivo_id as string;

    if (decision === "resuelto" && opciones.retirarContenido) {
      if (tipo === "lugar") {
        return fallo("datos_invalidos", "Un lugar no se retira desde acá: rechazalo o editalo en Lugares.");
      }
      if (tipo === "resena") {
        const { error } = await supabase
          .from("resenas")
          .update({
            estado: "oculta",
            motivo_rechazo: nota ?? "Ocultada por moderación tras un reporte.",
            revisado_por: admin.id,
            revisado_en: new Date().toISOString(),
          })
          .eq("id", objetivoId);
        if (error) return falloBase(error, "Ocultar reseña reportada");
      } else {
        const r = await moderarFoto(objetivoId, "rechazado", { motivo: nota ?? "Retirada por moderación tras un reporte." });
        if (!r.ok && r.codigo !== "no_encontrado") return r;
      }
    }
    if (decision === "descartado" && opciones.restaurarContenido && tipo === "resena") {
      const { error } = await supabase
        .from("resenas")
        .update({ estado: "publicada", motivo_rechazo: null, revisado_por: admin.id, revisado_en: new Date().toISOString() })
        .eq("id", objetivoId)
        .eq("estado", "oculta");
      if (error) return falloBase(error, "Restaurar reseña");
    }

    // Se cierran todos los reportes abiertos del mismo contenido: es una sola decisión.
    const { data, error } = await supabase
      .from("reportes")
      .update({ estado: decision, nota_admin: nota, revisado_por: admin.id, revisado_en: new Date().toISOString() })
      .eq("tipo", tipo)
      .eq("objetivo_id", objetivoId)
      .eq("estado", "abierto")
      .select("id");
    if (error) return falloBase(error, "Resolver reporte");

    updateTag(TAG_LUGARES);
    if (tipo === "resena") {
      // Retirar o restaurar una reseña cambia la ficha y el resumen del ranking.
      updateTag(TAG_RESENAS);
      updateTag(TAG_RESENAS_RESUMEN);
    }
    await auditar(admin.id, `reporte.${decision}`, "reportes", reporteId, {
      tipo,
      objetivo_id: objetivoId,
      cerrados: data?.length ?? 0,
      retirado: Boolean(opciones.retirarContenido),
    });
    return exito(null, decision === "resuelto" ? "Reporte resuelto." : "Reporte descartado.");
  } catch (e) {
    return capturar("resolverReporte", e);
  }
}

// ---------------------------------------------------------------------------
// Solicitudes de dueños
// ---------------------------------------------------------------------------
/** Aprueba o rechaza una solicitud con resolver_solicitud(): aplica el efecto y audita en una sola transacción. */
export async function resolverSolicitudLugar(solicitudId: string, decision: "aprobada" | "rechazada", nota?: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(solicitudId) || (decision !== "aprobada" && decision !== "rechazada")) return fallo("datos_invalidos", "Datos inválidos.");
    const notaLimpia = textoOpcional(nota, 500);
    if (decision === "rechazada" && !notaLimpia) return fallo("datos_invalidos", MOTIVO_OBLIGATORIO, { motivo: MOTIVO_OBLIGATORIO });

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.rpc("resolver_solicitud", { p_id: solicitudId, p_decision: decision, p_nota: notaLimpia });
    if (error) return falloBase(error, "Resolver solicitud");
    const r = data as { ok?: boolean; motivo?: string } | null;
    if (r?.motivo === "ya_no_responsable") {
      return fallo("datos_invalidos", "Esa persona ya no es responsable de este lugar: rechazá la edición.");
    }
    if (!r?.ok) return fallo("no_encontrado", "Esa solicitud ya fue resuelta o no existe.");

    // Una baja o una corrección cambian la ficha pública (horarios incluidos: rankings y mapa los llevan).
    updateTag(TAG_LUGARES);
    updateTag(TAG_RANKINGS);
    despacharTrasModerar();
    return exito(null, decision === "aprobada" ? "Solicitud aprobada y aplicada." : "Solicitud rechazada.");
  } catch (e) {
    return capturar("resolverSolicitudLugar", e);
  }
}

/**
 * Quita a una persona de los responsables de un lugar (quitar_responsable): si era la última, el lugar pierde
 * la insignia. Rechaza sus ediciones de horario pendientes. La RPC audita ("responsable.quitar").
 */
export async function quitarResponsable(lugarId: string, usuarioId: string, nota?: string): Promise<Resultado<{ quedan: number }>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(lugarId) || !esUuid(usuarioId)) return fallo("datos_invalidos", "Datos inválidos.");
    const notaLimpia = textoOpcional(nota, 300);

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.rpc("quitar_responsable", { p_lugar: lugarId, p_usuario: usuarioId, p_nota: notaLimpia });
    if (error) return falloBase(error, "Quitar responsable");
    const r = data as { ok?: boolean; quedan?: number } | null;
    if (!r?.ok) return fallo("no_encontrado", "Esa persona no es responsable de este lugar.");

    // La insignia y el contacto de la ficha cambian.
    updateTag(TAG_LUGARES);
    return exito({ quedan: r.quedan ?? 0 }, r.quedan ? "Responsable quitado." : "Responsable quitado. El lugar ya no está verificado.");
  } catch (e) {
    return capturar("quitarResponsable", e);
  }
}

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------
/** Suspende o reactiva una cuenta. Una cuenta suspendida no vota ni participa. */
export async function cambiarBaneoUsuario(usuarioId: string, banear: boolean, motivo?: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(usuarioId) || typeof banear !== "boolean") return fallo("datos_invalidos", "Datos inválidos.");
    if (usuarioId === admin.id) return fallo("datos_invalidos", "No podés suspender tu propia cuenta.");
    const motivoLimpio = textoOpcional(motivo, 300);
    if (banear && !motivoLimpio) return fallo("datos_invalidos", MOTIVO_OBLIGATORIO, { motivo: MOTIVO_OBLIGATORIO });

    const supabase = await crearClienteServidor();
    const { data: perfil, error: errorLeer } = await supabase.from("perfiles").select("rol").eq("id", usuarioId).maybeSingle();
    if (errorLeer) return falloBase(errorLeer, "Leer perfil");
    if (!perfil) return fallo("no_encontrado", "La cuenta no existe.");
    if (banear && perfil.rol === "admin") return fallo("datos_invalidos", "No se puede suspender a otro admin.");

    const { error } = await supabase
      .from("perfiles")
      .update({ baneado_en: banear ? new Date().toISOString() : null, baneado_motivo: banear ? motivoLimpio : null })
      .eq("id", usuarioId);
    if (error) return falloBase(error, "Cambiar baneo");

    await auditar(admin.id, banear ? "usuario.banear" : "usuario.desbanear", "perfiles", usuarioId, { motivo: motivoLimpio });
    // Las reseñas de una cuenta suspendida salen de la vista pública.
    updateTag(TAG_LUGARES);
    updateTag(TAG_RESENAS);
    updateTag(TAG_RESENAS_RESUMEN);
    return exito(null, banear ? "Cuenta suspendida." : "Cuenta reactivada.");
  } catch (e) {
    return capturar("cambiarBaneoUsuario", e);
  }
}

// ---------------------------------------------------------------------------
// Orden de categorías
// ---------------------------------------------------------------------------
/** Sube o baja una categoría dentro de su sección (renumera la sección de a 10 para que el orden sea estable). */
export async function moverCategoria(categoriaId: string, direccion: "arriba" | "abajo"): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(categoriaId) || (direccion !== "arriba" && direccion !== "abajo")) return fallo("datos_invalidos", "Datos inválidos.");

    const supabase = await crearClienteServidor();
    const { data: actual, error: errorLeer } = await supabase.from("categorias").select("seccion_id").eq("id", categoriaId).maybeSingle();
    if (errorLeer) return falloBase(errorLeer, "Leer categoría");
    if (!actual) return fallo("no_encontrado", "La categoría no existe.");

    const { data: hermanas, error } = await supabase
      .from("categorias")
      .select("id, orden")
      .eq("seccion_id", actual.seccion_id as string)
      .order("orden")
      .order("nombre");
    if (error) return falloBase(error, "Leer categorías de la sección");

    const ids = (hermanas as { id: string; orden: number }[]).map((h) => h.id);
    const i = ids.indexOf(categoriaId);
    const j = direccion === "arriba" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return exito(null, "Ya está en el extremo.");
    [ids[i], ids[j]] = [ids[j], ids[i]];

    const actuales = new Map((hermanas as { id: string; orden: number }[]).map((h) => [h.id, h.orden]));
    for (const [pos, id] of ids.entries()) {
      const orden = (pos + 1) * 10;
      if (actuales.get(id) === orden) continue;
      const { error: errorOrden } = await supabase.from("categorias").update({ orden }).eq("id", id);
      if (errorOrden) return falloBase(errorOrden, "Guardar orden");
    }

    updateTag(TAG_CATEGORIAS);
    await auditar(admin.id, "categoria.mover", "categorias", categoriaId, { direccion });
    return exito(null, "Orden actualizado.");
  } catch (e) {
    return capturar("moverCategoria", e);
  }
}
