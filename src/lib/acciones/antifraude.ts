"use server";

// Server Actions de la cola de revisión de votos (solo admin). Anular es REVERSIBLE: nada se borra.
// Se llama a las funciones de la base con la sesión del admin (anular_votos, restaurar_anulacion):
// ellas vuelven a exigir es_admin(), validan que los votos sean de la alerta y auditan en la misma transacción.

import { updateTag } from "next/cache";
import { auditar } from "@/lib/acciones/auditoria";
import { adminParaAccion, esUuid, falloBase, textoOpcional } from "@/lib/acciones/comun";
import { TAG_RANKINGS } from "@/lib/datos/ranking";
import { exito, fallo, type CodigoErrorComun, type Fallo, type Resultado } from "@/lib/resultado";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esquemaAnulacion } from "@/lib/validacion/cupon";

export type CodigoErrorAntifraude = CodigoErrorComun;

/** Los textos de los errores 22023 los escribe nuestra función de la base y son aptos para mostrar. */
function falloRpc(error: { code?: string; message?: string }, contexto: string): Fallo<CodigoErrorAntifraude> {
  if (error.code === "22023" && error.message) return fallo("datos_invalidos", error.message);
  if (error.code === "P0002") return fallo("no_encontrado", "No existe (o ya se borró).");
  return falloBase(error, contexto);
}

function capturar(contexto: string, e: unknown): Fallo<"error"> {
  console.error(`[antifraude] ${contexto}:`, e instanceof Error ? e.message : e);
  return fallo("error", "Algo salió mal. Probá de nuevo.");
}

/**
 * Anula los votos elegidos de una alerta. Reversible con restaurarAnulacion().
 * El motivo (5 a 300 caracteres) lo ve solo un admin; la persona ve que su voto no cuenta y cómo reclamar.
 * Devuelve cuántos se anularon (menos que los pedidos si alguno ya estaba anulado) y el id del lote.
 */
export async function anularVotos(
  alertaId: string,
  votoIds: string[],
  motivo: string,
): Promise<Resultado<{ anulados: number; lote: string | null }, CodigoErrorAntifraude>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;

    const parsed = esquemaAnulacion.safeParse({ alertaId, votoIds, motivo });
    if (!parsed.success) {
      const primero = parsed.error.issues[0];
      return fallo("datos_invalidos", primero?.message ?? "Datos inválidos.", { [String(primero?.path[0] ?? "general")]: primero?.message ?? "Datos inválidos." });
    }

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.rpc("anular_votos", {
      p_alerta: parsed.data.alertaId,
      p_votos: parsed.data.votoIds,
      p_motivo: parsed.data.motivo,
    });
    if (error) return falloRpc(error, "anular_votos");

    const r = data as { anulados: number; lote: string | null };
    // Los rankings, sus tendencias y los conteos cambian: se invalidan todos.
    updateTag(TAG_RANKINGS);
    return exito({ anulados: r.anulados, lote: r.lote }, r.anulados === 0 ? "Esos votos ya estaban anulados." : `Se anularon ${r.anulados} votos. Podés revertirlo cuando quieras.`);
  } catch (e) {
    return capturar("anularVotos", e);
  }
}

/**
 * Devuelve al ranking los votos de un lote: todos, o solo `votoIds` si se indican (para corregir falsos positivos).
 * Idempotente: restaurar dos veces no cambia nada. Los códigos de cupón suspendidos por la anulación se reactivan.
 */
export async function restaurarAnulacion(
  loteId: string,
  votoIds?: string[],
): Promise<Resultado<{ restaurados: number; loteCompleto: boolean }, CodigoErrorAntifraude>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(loteId)) return fallo("datos_invalidos", "Datos inválidos.");
    if (votoIds !== undefined && (!Array.isArray(votoIds) || votoIds.length === 0 || votoIds.length > 500 || !votoIds.every(esUuid))) {
      return fallo("datos_invalidos", "Elegí entre 1 y 500 votos.");
    }

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.rpc("restaurar_anulacion", { p_lote: loteId, p_votos: votoIds ?? null });
    if (error) return falloRpc(error, "restaurar_anulacion");

    const r = data as { restaurados: number; lote_completo: boolean };
    updateTag(TAG_RANKINGS);
    return exito(
      { restaurados: r.restaurados, loteCompleto: r.lote_completo },
      r.restaurados === 0 ? "No había votos para restaurar en ese lote." : `Se restauraron ${r.restaurados} votos: ya cuentan en el ranking.`,
    );
  } catch (e) {
    return capturar("restaurarAnulacion", e);
  }
}

/** Cierra una alerta sin anular nada ("es tráfico normal"). Solo cierra alertas abiertas. */
export async function descartarAlerta(alertaId: string, nota?: string): Promise<Resultado<null, CodigoErrorAntifraude>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(alertaId)) return fallo("datos_invalidos", "Datos inválidos.");

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .from("alertas_votos")
      .update({ estado: "descartada", nota: textoOpcional(nota, 300), revisado_por: admin.id, revisado_en: new Date().toISOString() })
      .eq("id", alertaId)
      .eq("estado", "abierta")
      .select("id");
    if (error) return falloBase(error, "descartarAlerta");
    if (!data?.length) return fallo("no_encontrado", "La alerta no existe o ya fue revisada.");

    await auditar(admin.id, "alerta.descartar", "alertas_votos", alertaId, {});
    return exito(null, "Alerta marcada como normal.");
  } catch (e) {
    return capturar("descartarAlerta", e);
  }
}
