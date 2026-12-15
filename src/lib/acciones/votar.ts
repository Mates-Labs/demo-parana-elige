"use server";

// Server Action de votación. ÚNICA forma de votar: verifica la sesión, calcula
// el hash de la IP y llama a emitir_voto() con la clave secreta (la función no
// se puede ejecutar con la clave publicable).

import { refresh, revalidateTag } from "next/cache";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { esUuid, hashIpActual, usuarioParaAccion } from "@/lib/acciones/comun";
import { huellaCupon } from "@/lib/acciones/huella-cupon";
import { aMiCupon, obtenerCuponesActivos, TAG_CUPONES } from "@/lib/datos/cupones";
import { TAG_RANKINGS, tagRanking } from "@/lib/datos/ranking";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import { exito, fallo, type Resultado } from "@/lib/resultado";
import type { MiCupon } from "@/lib/tipos";

export type ResultadoVoto = {
  /** nuevo: primer voto en la categoría · cambio: cambió de lugar · sin_cambios: ya había votado a ese lugar */
  resultado: "nuevo" | "cambio" | "sin_cambios";
  categoriaId: string;
  lugarId: string;
  lugarAnteriorId: string | null;
  /**
   * Votos actuales de cada lugar de la categoría ({ [lugarId]: votos }), leídos justo
   * después de votar. Permite que la pantalla muestre números exactos sin esperar la
   * caché. null si no se pudieron leer (el voto igual quedó registrado).
   */
  conteos: Record<string, number> | null;
  /**
   * Beneficio entregado por este voto (o el que ya tenía para este lugar). null si el lugar no tiene
   * beneficio, si los cupones están apagados o si no corresponde (cuenta nueva, tope, etc.). Un fallo al
   * entregarlo NUNCA invalida el voto: vuelve a intentarse la próxima vez que se vote ese lugar.
   */
  cupon: MiCupon | null;
};

export type CodigoErrorVoto =
  | "sin_sesion"
  | "sin_configurar"
  | "sin_consentimiento"
  | "baneado"
  | "datos_invalidos"
  | "limite"
  | "temporada_cerrada"
  | "categoria_inactiva"
  | "lugar_invalido"
  | "error";

type RespuestaEmitirVoto = {
  resultado: "nuevo" | "cambio" | "sin_cambios" | "limite" | "sin_temporada" | "categoria_inactiva" | "lugar_invalido" | "baneado";
  voto_id?: string;
  lugar_anterior_id?: string | null;
};

/**
 * Vota (o cambia el voto) por `lugarId` en `categoriaId`, temporada activa.
 * Uso: desde un Client Component (`await votar(categoria.id, lugar.id)`), con
 * useTransition para el estado "enviando".
 */
export async function votar(categoriaId: string, lugarId: string): Promise<Resultado<ResultadoVoto, CodigoErrorVoto>> {
  try {
    if (!esUuid(categoriaId) || !esUuid(lugarId)) {
      return fallo("datos_invalidos", "No pudimos identificar el lugar. Recargá la página y probá de nuevo.");
    }

    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    const ipHash = await hashIpActual();
    const admin = crearClienteAdmin();
    const { data, error } = await admin.rpc("emitir_voto", {
      p_usuario_id: usuario.id,
      p_categoria_id: categoriaId,
      p_lugar_id: lugarId,
      p_ip_hash: ipHash,
    });

    if (error) {
      console.error("[votar] Error en emitir_voto:", error.code, error.message);
      return fallo("error", "No pudimos registrar tu voto. Probá de nuevo en un rato.");
    }

    const respuesta = data as RespuestaEmitirVoto;
    switch (respuesta.resultado) {
      case "nuevo":
      case "cambio":
      case "sin_cambios": {
        if (respuesta.resultado !== "sin_cambios") {
          // Stale-while-revalidate: el próximo visitante dispara la actualización.
          // Los números exactos en vivo llegan por Realtime.
          revalidateTag(tagRanking(categoriaId), "max");
          revalidateTag(TAG_RANKINGS, "max");
        }
        // Re-renderiza las partes dinámicas de la página actual (tu voto, Mis votos).
        refresh();
        const [conteos, cupon] = await Promise.all([leerConteos(admin, categoriaId), entregarCupon(admin, usuario.id, usuario.email, lugarId)]);
        const mensaje =
          respuesta.resultado === "nuevo"
            ? "¡Listo! Tu voto está registrado."
            : respuesta.resultado === "cambio"
              ? "Cambiaste tu voto."
              : "Ya habías votado por este lugar.";
        return exito(
          {
            resultado: respuesta.resultado,
            categoriaId,
            lugarId,
            lugarAnteriorId: respuesta.lugar_anterior_id ?? null,
            conteos,
            cupon,
          },
          mensaje,
        );
      }
      case "baneado":
        return fallo("baneado", "Tu cuenta está suspendida y no puede votar. Si creés que es un error, escribinos.");
      case "limite":
        return fallo("limite", "Estás votando muy rápido. Esperá un minuto y probá de nuevo.");
      case "sin_temporada":
        return fallo("temporada_cerrada", "La votación está cerrada en este momento.");
      case "categoria_inactiva":
        return fallo("categoria_inactiva", "Esta categoría no está recibiendo votos ahora.");
      case "lugar_invalido":
        return fallo("lugar_invalido", "Ese lugar no participa en esta categoría.");
      default:
        console.error("[votar] Respuesta inesperada de emitir_voto:", respuesta);
        return fallo("error", "No pudimos registrar tu voto. Probá de nuevo en un rato.");
    }
  } catch (e) {
    console.error("[votar] Error inesperado:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos registrar tu voto. Probá de nuevo en un rato.");
  }
}

/** Votos actuales por lugar de una categoría en la temporada activa (null si falla la lectura). */
async function leerConteos(
  admin: ReturnType<typeof crearClienteAdmin>,
  categoriaId: string,
): Promise<Record<string, number> | null> {
  try {
    const temporada = await obtenerTemporadaActual();
    if (!temporada) return null;
    const { data, error } = await admin
      .from("conteo_votos")
      .select("lugar_id, votos")
      .eq("temporada_id", temporada.id)
      .eq("categoria_id", categoriaId);
    if (error) {
      console.error("[votar] No se pudieron leer los conteos:", error.message);
      return null;
    }
    return Object.fromEntries((data as { lugar_id: string; votos: number }[]).map((f) => [f.lugar_id, f.votos]));
  } catch (e) {
    console.error("[votar] Error leyendo los conteos:", e instanceof Error ? e.message : e);
    return null;
  }
}

type RespuestaOtorgar = {
  resultado:
    | "otorgado"
    | "ya_tenia"
    | "ya_otorgado"
    | "apagado"
    | "datos_invalidos"
    | "sin_cupon"
    | "fuera_de_vigencia"
    | "agotado"
    | "no_elegible"
    | "cuenta_nueva"
    | "responsable"
    | "sin_voto"
    | "limite_semanal";
  codigo?: string;
  estado?: MiCupon["estado"];
  titulo?: string;
  condiciones?: string;
  canje_hasta?: string;
  lugar_slug?: string | null;
  lugar_nombre?: string | null;
};

/**
 * Entrega el código del beneficio del lugar si corresponde (otorgar_cupones decide todas las reglas).
 * El voto manda: cualquier falla acá devuelve null y se registra en el log. Si el lugar no tiene un beneficio
 * en la lista cacheada ni siquiera se consulta la base (el caso de casi todos los votos).
 */
async function entregarCupon(
  admin: ReturnType<typeof crearClienteAdmin>,
  usuarioId: string,
  correo: string,
  lugarId: string,
): Promise<MiCupon | null> {
  try {
    const activos = await obtenerCuponesActivos();
    if (!activos[lugarId]) return null;

    const huella = huellaCupon(correo);
    if (!huella) return null; // sin IP_HASH_SALT o sin correo válido: los cupones quedan apagados

    const { data, error } = await admin.rpc("otorgar_cupones", { p_usuario: usuarioId, p_lugar: lugarId, p_huella: huella });
    if (error) {
      console.error("[votar] Error en otorgar_cupones:", error.code, error.message);
      return null;
    }

    const r = data as RespuestaOtorgar;
    if (r.resultado === "otorgado") {
      // Bajó el stock visible: se refresca la etiqueta (stale-while-revalidate, igual que el ranking).
      revalidateTag(TAG_CUPONES, "max");
    }
    if ((r.resultado === "otorgado" || r.resultado === "ya_tenia") && r.codigo) {
      return aMiCupon({
        codigo: r.codigo,
        estado: r.estado ?? "vigente",
        lugar_slug: r.lugar_slug ?? null,
        lugar_nombre: r.lugar_nombre ?? null,
        titulo: r.titulo ?? activos[lugarId].titulo,
        condiciones: r.condiciones ?? activos[lugarId].condiciones,
        canje_hasta: r.canje_hasta ?? activos[lugarId].canjeHasta,
        entregado_en: r.resultado === "otorgado" ? new Date().toISOString() : null,
        usado_en: null,
      });
    }
    return null;
  } catch (e) {
    console.error("[votar] No se pudo entregar el cupón:", e instanceof Error ? e.message : e);
    return null;
  }
}
