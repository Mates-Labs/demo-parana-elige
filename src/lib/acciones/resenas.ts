"use server";

// Reseñas por recomendación ("Lo recomiendo / No lo recomiendo" + texto + hasta 3 aspectos).
// Todo se escribe con el cliente CON SESIÓN: aplican la RLS y los triggers de la base (migración 15):
// cuenta con antigüedad, Términos + 18, lugar propio bloqueado, tope diario, premoderación y filtro de
// enlaces/correos/teléfonos. El servidor suma honeypot, cupo por persona e IP, filtro de texto con
// mensajes claros, rechazo de duplicados y la invalidación de caché de la ficha y del ranking.

import { refresh, updateTag } from "next/cache";
import { auditar } from "@/lib/acciones/auditoria";
import { esErrorDeInfraestructura, esUuid, falloBase, usuarioParaAccion } from "@/lib/acciones/comun";
import { consumirCupoDiario, devolverCupoDiario } from "@/lib/acciones/limites";
import { tagResenas, TAG_RESENAS_RESUMEN } from "@/lib/datos/resenas";
import type { EstadoResena } from "@/lib/resenas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exito, fallo, type CodigoErrorComun, type Fallo, type Resultado } from "@/lib/resultado";
import {
  esquemaResena,
  huellaTextoResena,
  MOTIVOS_DENUNCIA_RESENA,
  problemaDeTextoResena,
  type MotivoDenunciaResena,
} from "@/lib/validacion/resena";

export type { DatosResena } from "@/lib/validacion/resena";

const RESENAS_POR_DIA = 5;
const RESENAS_POR_DIA_IP = 20;
const EDICIONES_POR_DIA = 10;
const EDICIONES_POR_DIA_IP = 40;
const DENUNCIAS_POR_DIA = 20;
const DIAS_DUPLICADO = 30;

const MENSAJE_NO_VERIFICABLE = "No pudimos comprobar tus límites de uso. Probá de nuevo en un rato.";

export type CodigoResena = CodigoErrorComun | "cuenta_nueva" | "propio_lugar" | "texto_invalido" | "duplicada";

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

/** Una reseña publicada cambia la ficha y la tarjeta del ranking: se invalidan al instante. */
function invalidarResenas(lugarId: string) {
  updateTag(tagResenas(lugarId));
  updateTag(TAG_RESENAS_RESUMEN);
}

function mapearErrorEscritura(error: { code?: string; message?: string }, contexto: string): Fallo<CodigoResena> {
  const mensaje = error.message ?? "";
  if (error.code === "P0001") {
    // Los textos de nuestros triggers (migración 15) son aptos para mostrar.
    if (mensaje.includes("muy nueva")) return fallo("cuenta_nueva", "Tu cuenta es muy nueva para dejar reseñas. Probá de nuevo más tarde.");
    if (mensaje.includes("responsable")) return fallo("propio_lugar", "No podés reseñar un lugar del que sos responsable.");
    if (mensaje.includes("enlaces") || mensaje.includes("comentario")) return fallo("texto_invalido", mensaje, { texto: mensaje });
    if (mensaje.includes("Términos")) return fallo("sin_consentimiento", "Antes de seguir, aceptá los Términos y confirmá que tenés 18 años o más.");
  }
  if (error.code === "42501" && mensaje.includes("ocultada")) {
    return fallo("no_autorizado", "Esta reseña fue ocultada por moderación y no se puede editar.");
  }
  if (error.code === "23505") {
    return fallo("datos_invalidos", "Ya tenés una reseña de este lugar. Recargá la página para editarla.");
  }
  return falloBase(error, contexto);
}

// ---------------------------------------------------------------------------
// Alta o edición (una reseña por persona y por lugar)
// ---------------------------------------------------------------------------
export async function guardarResena(datos: unknown): Promise<Resultado<{ id: string; estado: EstadoResena }, CodigoResena>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    // Honeypot: un robot completa el campo oculto. Se responde "bien" sin guardar nada.
    const trampa = typeof datos === "object" && datos !== null ? (datos as { trampa?: unknown }).trampa : undefined;
    if (typeof trampa === "string" && trampa.trim() !== "") {
      return exito({ id: crypto.randomUUID(), estado: "pendiente" as const }, "¡Gracias! Recibimos tu reseña.");
    }

    const analisis = esquemaResena.safeParse(datos);
    if (!analisis.success) {
      const campos: Record<string, string> = {};
      for (const issue of analisis.error.issues) {
        const clave = String(issue.path[0] ?? "general");
        if (!(clave in campos)) campos[clave] = issue.message;
      }
      return fallo("datos_invalidos", "Revisá los datos marcados.", campos);
    }
    const d = analisis.data;

    const problema = problemaDeTextoResena(d.texto);
    if (problema) return fallo("texto_invalido", problema, { texto: problema });

    const supabase = await crearClienteServidor();

    // El lugar tiene que estar publicado.
    const { data: lugar, error: errorLugar } = await supabase
      .from("lugares")
      .select("id, propuesto_por")
      .eq("id", d.lugarId)
      .eq("estado", "aprobado")
      .maybeSingle();
    if (errorLugar) return falloBase(errorLugar, "Leer lugar de la reseña");
    if (!lugar) return fallo("no_encontrado", "Ese lugar ya no está publicado.");

    // Lugar propio: quien lo propuso o es responsable verificado (la base lo vuelve a exigir).
    if ((lugar as { propuesto_por: string | null }).propuesto_por === usuario.id) {
      return fallo("propio_lugar", "No podés reseñar un lugar que propusiste vos.");
    }
    const { data: responsable } = await supabase
      .from("lugar_responsables")
      .select("lugar_id")
      .eq("lugar_id", d.lugarId)
      .eq("usuario_id", usuario.id)
      .maybeSingle();
    if (responsable) return fallo("propio_lugar", "No podés reseñar un lugar del que sos responsable.");

    // ¿Ya reseñó este lugar? Entonces es una edición.
    const { data: existente, error: errorExistente } = await supabase
      .from("resenas")
      .select("id, texto, recomienda, aspectos, estado")
      .eq("lugar_id", d.lugarId)
      .eq("usuario_id", usuario.id)
      .maybeSingle();
    if (errorExistente) return falloBase(errorExistente, "Leer reseña existente");
    const actual = existente as { id: string; texto: string | null; recomienda: boolean; aspectos: string[] | null; estado: EstadoResena } | null;

    if (actual?.estado === "oculta") {
      return fallo("no_autorizado", "Esta reseña fue ocultada por moderación y no se puede editar.");
    }
    if (
      actual &&
      actual.texto === d.texto &&
      actual.recomienda === d.recomienda &&
      [...(actual.aspectos ?? [])].sort().join(",") === d.aspectos.join(",")
    ) {
      return exito({ id: actual.id, estado: actual.estado }, "No hiciste cambios en tu reseña.");
    }

    // Duplicados: el mismo texto en otra reseña propia de los últimos 30 días.
    const desde = new Date(Date.now() - DIAS_DUPLICADO * 86_400_000).toISOString();
    const { data: propias } = await supabase
      .from("resenas")
      .select("id, texto")
      .eq("usuario_id", usuario.id)
      .gt("creado_en", desde)
      .limit(200);
    const huella = huellaTextoResena(d.texto);
    const repetida = ((propias ?? []) as { id: string; texto: string | null }[]).some(
      (p) => p.id !== actual?.id && p.texto !== null && huellaTextoResena(p.texto) === huella,
    );
    if (repetida) {
      return fallo("duplicada", "Ya publicaste un comentario igual en otro lugar. Contá la experiencia de este lugar con tus palabras.", {
        texto: "Ese texto ya lo usaste en otra reseña.",
      });
    }

    // Cupo: las altas y las ediciones (las ediciones vuelven a moderación) tienen topes distintos.
    const cupoAccion = actual ? "resena_edicion" : "resena";
    const cupo = actual
      ? await consumirCupoDiario(cupoAccion, usuario.id, EDICIONES_POR_DIA, EDICIONES_POR_DIA_IP)
      : await consumirCupoDiario(cupoAccion, usuario.id, RESENAS_POR_DIA, RESENAS_POR_DIA_IP);
    if (cupo === "excedido") {
      return fallo("limite", actual ? "Hoy editaste muchas reseñas. Probá de nuevo mañana." : `Llegaste al máximo de ${RESENAS_POR_DIA} reseñas por día. Probá de nuevo mañana.`);
    }
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    return await escribir(supabase, usuario.id, actual, d, cupoAccion);
  } catch (e) {
    console.error("[resenas] guardarResena:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos guardar tu reseña. Probá de nuevo en un rato.");
  }
}

async function escribir(
  supabase: Cliente,
  usuarioId: string,
  actual: { id: string; estado: EstadoResena } | null,
  d: { lugarId: string; recomienda: boolean; texto: string; aspectos: string[] },
  cupoAccion: string,
): Promise<Resultado<{ id: string; estado: EstadoResena }, CodigoResena>> {
  const campos = { recomienda: d.recomienda, texto: d.texto, aspectos: d.aspectos };
  const consulta = actual
    ? supabase.from("resenas").update(campos).eq("id", actual.id).eq("usuario_id", usuarioId)
    : supabase.from("resenas").insert({ lugar_id: d.lugarId, usuario_id: usuarioId, ...campos });
  const { data, error } = await consulta.select("id, estado").single();
  if (error || !data) {
    // Solo una falla de infraestructura devuelve el cupo; lo atribuible a la persona lo conserva.
    if (esErrorDeInfraestructura(error)) await devolverCupoDiario(cupoAccion, usuarioId);
    return error ? mapearErrorEscritura(error, "Guardar reseña") : fallo("error", "No pudimos guardar tu reseña. Probá de nuevo en un rato.");
  }
  const fila = data as { id: string; estado: EstadoResena };

  // Una reseña en revisión no cambia nada público; si estaba publicada y ahora vuelve a moderación
  // (edición) o se publica sola (premoderación apagada), la ficha tiene que cambiar ya.
  if (fila.estado === "publicada" || actual?.estado === "publicada") invalidarResenas(d.lugarId);
  refresh();

  const mensaje =
    fila.estado === "publicada"
      ? "¡Gracias! Tu reseña ya está publicada."
      : actual
        ? "Guardamos tus cambios. La revisamos y se publica de nuevo."
        : "¡Gracias! Tu reseña queda en revisión y se publica cuando la revisemos.";
  return exito(fila, mensaje);
}

// ---------------------------------------------------------------------------
// Borrar mi reseña
// ---------------------------------------------------------------------------
export async function borrarMiResena(lugarId: string): Promise<Resultado<null>> {
  try {
    // Borrar lo propio no exige haber aceptado los Términos.
    const usuario = await usuarioParaAccion({ exigirConsentimiento: false });
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "Lugar inválido.");

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .from("resenas")
      .delete()
      .eq("lugar_id", lugarId)
      .eq("usuario_id", usuario.id)
      .select("id, estado");
    if (error) return falloBase(error, "Borrar mi reseña");
    const fila = (data ?? [])[0] as { id: string; estado: EstadoResena } | undefined;
    if (!fila) return fallo("no_encontrado", "No encontramos tu reseña.");

    // El trigger de la base recalcula la valoración. Si estaba publicada, la ficha y el ranking cambian.
    if (fila.estado === "publicada") invalidarResenas(lugarId);
    await auditar(usuario.id, "resena.borrar_propia", "resenas", fila.id, { estado: fila.estado });
    refresh();
    return exito(null, "Borraste tu reseña.");
  } catch (e) {
    console.error("[resenas] borrarMiResena:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos borrar tu reseña. Probá de nuevo en un rato.");
  }
}

// ---------------------------------------------------------------------------
// Denunciar una reseña publicada (3 personas distintas la ocultan hasta que un admin la revise)
// ---------------------------------------------------------------------------
export async function denunciarResena(resenaId: string, motivo: MotivoDenunciaResena, detalle?: string): Promise<Resultado<null>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(resenaId)) return fallo("datos_invalidos", "Reseña inválida.");
    if (!MOTIVOS_DENUNCIA_RESENA.some((m) => m.valor === motivo)) return fallo("datos_invalidos", "Elegí un motivo.", { motivo: "Elegí un motivo." });
    const nota = typeof detalle === "string" ? detalle.replace(/\s+/g, " ").trim().slice(0, 300) : "";

    const supabase = await crearClienteServidor();

    // No se denuncia la propia reseña (la RLS solo deja ver las propias en la tabla base).
    const { data: propia } = await supabase.from("resenas").select("id").eq("id", resenaId).eq("usuario_id", usuario.id).maybeSingle();
    if (propia) return fallo("datos_invalidos", "No podés denunciar tu propia reseña. Si querés, podés editarla o borrarla.");

    const cupo = await consumirCupoDiario("denuncia", usuario.id, DENUNCIAS_POR_DIA, DENUNCIAS_POR_DIA * 4);
    if (cupo === "excedido") return fallo("limite", "Hoy ya enviaste muchas denuncias. Probá de nuevo mañana.");
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    // Para invalidar la ficha si los reportes la ocultan: se lee su lugar antes (vista pública, sin datos privados).
    const { data: visible } = await supabase.from("resenas_publicas").select("lugar_id").eq("id", resenaId).maybeSingle();

    const { error } = await supabase
      .from("reportes")
      .insert({ tipo: "resena", objetivo_id: resenaId, usuario_id: usuario.id, motivo, detalle: nota || null });
    if (error) {
      if (error.code === "23505") return fallo("datos_invalidos", "Ya denunciaste esta reseña. La vamos a revisar.");
      if (error.code === "P0002") return fallo("no_encontrado", "Esa reseña ya no está publicada.");
      return falloBase(error, "Denunciar reseña");
    }

    // Si con este reporte se llegó al umbral, el trigger la ocultó: se comprueba y se invalida.
    const lugarId = (visible as { lugar_id: string } | null)?.lugar_id;
    if (lugarId) {
      const { data: sigue } = await supabase.from("resenas_publicas").select("id").eq("id", resenaId).maybeSingle();
      if (!sigue) invalidarResenas(lugarId);
    }
    return exito(null, "Gracias por avisarnos. Vamos a revisar la reseña.");
  } catch (e) {
    console.error("[resenas] denunciarResena:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos enviar la denuncia. Probá de nuevo en un rato.");
  }
}
