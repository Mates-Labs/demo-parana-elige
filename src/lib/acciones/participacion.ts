"use server";

// Participación: proponer lugares, subir fotos y denunciarlas.
// Todo se escribe con el cliente CON SESIÓN, así aplican la RLS y los triggers
// de la base (todo queda 'pendiente' y se respetan los límites de pendientes y diarios).
// Los cupos por día (persona e IP) se consumen con consumir_limite() desde el servidor.
//
// Flujo de una foto (el navegador ya la comprimió a ≤ 150 KB y calculó su SHA-256):
//   1. prepararSubidaFoto({ lugarId, tipo, pesoBytes, sha256 }) → { bucket, ruta, token }.
//      Acá se aplican TODOS los límites, antes de que se suba un solo byte.
//   2. El navegador sube con uploadToSignedUrl(ruta, token, archivo).
//   3. subirFotoLugar(lugarId, { ruta, ancho, alto, sha256 }) registra la foto (queda
//      pendiente, invisible hasta que un admin la apruebe). Si algo falla, borra el archivo.

import { refresh } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { abreviarNombre, esErrorDeInfraestructura, esUuid, falloBase, usuarioParaAccion } from "@/lib/acciones/comun";
import { consumirCupoDiario, devolverCupoDiario } from "@/lib/acciones/limites";
import { BUCKET_FOTOS_PENDIENTES } from "@/lib/datos/mapeos";
import { obtenerLugaresConocidos } from "@/lib/datos/duplicados";
import { buscarCoincidencias, type Coincidencia } from "@/lib/duplicados";
import { esquemaPropuesta, erroresPorCampo } from "@/lib/validacion/propuesta";
import {
  esquemaPreparar,
  esquemaRegistrar,
  FOTOS_POR_DIA,
  PENDIENTES_MAX,
  PESO_MAX_SUBIDA,
  TIPOS_SUBIDA,
  type MotivoDenuncia,
} from "@/lib/validacion/foto";
import { exito, fallo, type CodigoErrorComun, type Resultado } from "@/lib/resultado";

const PROPUESTAS_POR_DIA = 5;
const PROPUESTAS_POR_DIA_IP = 15;
const FOTOS_POR_DIA_IP = 12;
const DENUNCIAS_POR_DIA = 20;

const MENSAJE_LIMITE_PROPUESTAS = "Hoy ya enviaste varias propuestas. Probá de nuevo mañana.";
const MENSAJE_LIMITE_FOTOS = `Llegaste al límite de ${FOTOS_POR_DIA} fotos por día. Probá de nuevo mañana.`;
const MENSAJE_NO_VERIFICABLE = "No pudimos comprobar tus límites de uso. Probá de nuevo en un rato.";

export type CodigoPropuesta = CodigoErrorComun | "duplicado";

// ---------------------------------------------------------------------------
// 1) Lugares parecidos (aviso en vivo mientras se completa el formulario)
// ---------------------------------------------------------------------------
/** Lugares ya publicados que se parecen por nombre o por estar casi en el mismo punto. Es información pública. */
export async function buscarLugaresParecidos(nombre: string, lat?: number | null, lng?: number | null): Promise<Coincidencia[]> {
  try {
    if (typeof nombre !== "string" || nombre.trim().length < 2 || nombre.length > 200) return [];
    const coords = typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng);
    return buscarCoincidencias({ nombre, lat: coords ? lat : null, lng: coords ? lng : null }, await obtenerLugaresConocidos());
  } catch (e) {
    console.error("[participacion] buscarLugaresParecidos:", e instanceof Error ? e.message : e);
    return [];
  }
}

// ---------------------------------------------------------------------------
// 2) Proponer un lugar
// ---------------------------------------------------------------------------
export type LugarPropuesto = { id: string; slug: string; nombre: string };

/**
 * Guarda una propuesta (queda 'pendiente', origen 'propuesta', hasta que la apruebe un admin).
 * `datos` llega de un formulario: se trata como desconocido y se valida entero con zod.
 */
export async function proponerLugar(datos: unknown): Promise<Resultado<LugarPropuesto, CodigoPropuesta>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    // Honeypot: un robot completa el campo oculto. Se responde "bien" sin guardar nada.
    const trampa = typeof datos === "object" && datos !== null ? (datos as { trampa?: unknown }).trampa : undefined;
    if (typeof trampa === "string" && trampa.trim() !== "") {
      return exito({ id: crypto.randomUUID(), slug: "", nombre: "tu lugar" }, "¡Gracias! Recibimos tu propuesta.");
    }

    const analisis = esquemaPropuesta.safeParse(datos);
    if (!analisis.success) return fallo("datos_invalidos", "Revisá los datos marcados.", erroresPorCampo(analisis.error));
    const d = analisis.data;

    const supabase = await crearClienteServidor();

    // Las categorías tienen que existir y estar activas (la RLS también lo exige).
    const { data: cats } = await supabase.from("categorias").select("id").in("id", d.categoriaIds).eq("activa", true);
    if ((cats ?? []).length !== d.categoriaIds.length) {
      return fallo("datos_invalidos", "Revisá los datos marcados.", { categoriaIds: "Alguna categoría ya no está disponible." });
    }

    // Duplicados: contra lo publicado y contra lo que esta persona ya mandó y sigue pendiente.
    if (!d.confirmarDuplicado) {
      const conocidos = await obtenerLugaresConocidos();
      const { data: propias } = await supabase
        .from("lugares")
        .select("slug, nombre, barrio, lat, lng")
        .eq("propuesto_por", usuario.id)
        .eq("estado", "pendiente");
      const parecidos = buscarCoincidencias({ nombre: d.nombre, lat: d.lat, lng: d.lng }, [
        ...conocidos,
        ...((propias ?? []) as typeof conocidos),
      ]);
      if (parecidos.length > 0) {
        return fallo(
          "duplicado",
          `Ya hay un lugar parecido: ${parecidos[0].nombre}. Si es otro, confirmá que querés enviarlo igual.`,
          { nombre: `Se parece a ${parecidos[0].nombre}.` },
        );
      }
    }

    const cupo = await consumirCupoDiario("propuesta", usuario.id, PROPUESTAS_POR_DIA, PROPUESTAS_POR_DIA_IP);
    if (cupo === "excedido") return fallo("limite", MENSAJE_LIMITE_PROPUESTAS);
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    // --- Guardado ---------------------------------------------------------
    const slug = `${slugBase(d.nombre)}-${crypto.randomUUID().slice(0, 6)}`;
    const { data: lugar, error } = await supabase
      .from("lugares")
      .insert({
        slug,
        nombre: d.nombre,
        descripcion: d.descripcion ?? null,
        barrio: d.barrio,
        direccion: d.direccion ?? null,
        lat: d.lat ?? null,
        lng: d.lng ?? null,
        telefono: d.telefono ?? null,
        web: d.web ?? null,
        instagram: d.instagram ?? null,
        whatsapp: d.whatsapp ?? null,
        horario_nota: d.horarioNota ?? null,
        origen: "propuesta",
        propuesto_por: usuario.id,
      })
      .select("id, slug, nombre")
      .single();
    if (error || !lugar) return falloBase(error, "Insertar lugar");

    const { error: errorCats } = await supabase
      .from("lugar_categorias")
      .insert(d.categoriaIds.map((categoria_id) => ({ lugar_id: lugar.id, categoria_id, propuesto_por: usuario.id })));
    if (errorCats) {
      // Deshacer: la persona puede borrar su propia propuesta pendiente.
      await supabase.from("lugares").delete().eq("id", lugar.id);
      return falloBase(errorCats, "Insertar categorías de la propuesta");
    }

    refresh();
    return exito(
      { id: lugar.id as string, slug: lugar.slug as string, nombre: lugar.nombre as string },
      "¡Gracias! Recibimos tu propuesta. Vamos a revisarla en los próximos días.",
    );
  } catch (e) {
    console.error("[participacion] proponerLugar:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos guardar tu propuesta. Probá de nuevo en un rato.");
  }
}

function slugBase(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base || "lugar";
}

// ---------------------------------------------------------------------------
// 3) Subir una foto a un lugar
// ---------------------------------------------------------------------------
export type SubidaPreparada = { bucket: string; ruta: string; token: string };

/** Valida todos los límites y pide una URL firmada (vence en 2 horas) para subir UNA foto. */
export async function prepararSubidaFoto(datos: unknown): Promise<Resultado<SubidaPreparada>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    const analisis = esquemaPreparar.safeParse(datos);
    if (!analisis.success) {
      return fallo("datos_invalidos", `La foto tiene que ser WebP o JPG y pesar menos de ${PESO_MAX_SUBIDA / 1024} KB.`);
    }
    const { lugarId, tipo, sha256 } = analisis.data;

    const supabase = await crearClienteServidor();

    // El lugar tiene que estar publicado (o ser una propuesta propia): la RLS filtra el resto.
    const { data: lugar } = await supabase.from("lugares").select("id, estado, propuesto_por").eq("id", lugarId).maybeSingle();
    if (!lugar || (lugar.estado !== "aprobado" && lugar.propuesto_por !== usuario.id)) {
      return fallo("no_encontrado", "No se pueden subir fotos a ese lugar.");
    }

    const { count: pendientes } = await supabase
      .from("fotos")
      .select("id", { count: "exact", head: true })
      .eq("subida_por", usuario.id)
      .eq("estado", "pendiente");
    if ((pendientes ?? 0) >= PENDIENTES_MAX) {
      return fallo("limite", `Ya tenés ${PENDIENTES_MAX} fotos esperando revisión. Cuando las revisemos vas a poder subir más.`);
    }

    const { count: enEsteLugar } = await supabase
      .from("fotos")
      .select("id", { count: "exact", head: true })
      .eq("subida_por", usuario.id)
      .eq("lugar_id", lugarId)
      .eq("estado", "pendiente");
    if ((enEsteLugar ?? 0) > 0) return fallo("limite", "Ya tenés una foto de este lugar esperando revisión. Cuando la revisemos podés subir otra.");

    const { count: repetida } = await supabase
      .from("fotos")
      .select("id", { count: "exact", head: true })
      .eq("lugar_id", lugarId)
      .eq("sha256", sha256)
      .neq("estado", "rechazado");
    if ((repetida ?? 0) > 0) return fallo("datos_invalidos", "Esa foto ya está en este lugar. Probá con otra.");

    const cupo = await consumirCupoDiario("foto", usuario.id, FOTOS_POR_DIA, FOTOS_POR_DIA_IP);
    if (cupo === "excedido") return fallo("limite", MENSAJE_LIMITE_FOTOS);
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    const ruta = `${usuario.id}/${crypto.randomUUID()}.${TIPOS_SUBIDA[tipo]}`;
    const { data, error } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).createSignedUploadUrl(ruta);
    if (error || !data) {
      console.error("[participacion] No se pudo preparar la subida:", error?.message);
      // Falla de Storage, no de la persona: el cupo no se pierde.
      await devolverCupoDiario("foto", usuario.id);
      return fallo("error", "No pudimos preparar la subida de la foto. Probá de nuevo.");
    }
    return exito({ bucket: BUCKET_FOTOS_PENDIENTES, ruta: data.path, token: data.token }, "Subida lista.");
  } catch (e) {
    console.error("[participacion] prepararSubidaFoto:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos preparar la subida de la foto. Probá de nuevo.");
  }
}

/** Registra la foto ya subida. Queda pendiente: no se muestra hasta que un admin la apruebe. */
export async function subirFotoLugar(lugarId: string, foto: unknown): Promise<Resultado<{ id: string }>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "No encontramos el lugar.");
    const analisis = esquemaRegistrar.safeParse(foto);
    if (!analisis.success) return fallo("datos_invalidos", "La foto no es válida. Volvé a subirla.");
    // Limitación conocida: `sha256`, `ancho` y `alto` los informa el navegador y no se verifican acá.
    // El servidor sí valida peso real y tipo MIME del objeto en Storage (y la base, el tope de 300 KB).
    // Un cliente adulterado puede mentir en el hash (evita el control de duplicados) o en las
    // dimensiones; la revisión manual del admin antes de publicar es la defensa final.
    const { ruta, ancho, alto, sha256 } = analisis.data;

    const patron = new RegExp(`^${usuario.id}/[0-9a-f-]{36}\\.(webp|jpg)$`);
    if (!patron.test(ruta)) return fallo("datos_invalidos", "La foto no es válida. Volvé a subirla.");

    const supabase = await crearClienteServidor();
    const descartar = async () => {
      // Sin fila en la base el archivo no sirve: se borra para no gastar espacio.
      await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).remove([ruta]);
    };

    const [carpeta, archivo] = ruta.split("/");
    const { data: lista, error: errorLista } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).list(carpeta, { search: archivo, limit: 1 });
    const objeto = lista?.find((o) => o.name === archivo);
    if (errorLista || !objeto) return fallo("datos_invalidos", "No encontramos la foto subida. Volvé a subirla.");

    const meta = (objeto.metadata ?? {}) as { size?: number; mimetype?: string };
    const peso = Number(meta.size ?? 0);
    if (!peso || peso > PESO_MAX_SUBIDA || (meta.mimetype && !(meta.mimetype in TIPOS_SUBIDA))) {
      await descartar();
      return fallo("datos_invalidos", "La foto no cumple el formato o el peso permitidos.");
    }

    const { data, error } = await supabase
      .from("fotos")
      .insert({
        lugar_id: lugarId,
        ruta,
        ancho: ancho ?? null,
        alto: alto ?? null,
        peso_bytes: peso,
        sha256,
        subida_por: usuario.id,
        autor: abreviarNombre(usuario.nombre),
        origen: "usuario",
      })
      .select("id")
      .single();
    if (error || !data) {
      await descartar();
      if (error?.code === "23505") {
        const repetida = error.message.includes("fotos_sin_duplicados");
        return fallo("datos_invalidos", repetida ? "Esa foto ya está en este lugar. Probá con otra." : "Ya tenés una foto de este lugar esperando revisión.");
      }
      // RLS: el lugar no existe, no está aprobado y no es propio.
      if (error?.code === "42501") return fallo("no_encontrado", "No se pueden subir fotos a ese lugar.");
      // Solo una falla de infraestructura devuelve el cupo; los errores atribuibles a la persona
      // (22xxx, 23xxx, P0001 de los topes) lo conservan para no abrir un hueco en el límite.
      if (esErrorDeInfraestructura(error)) await devolverCupoDiario("foto", usuario.id);
      return falloBase(error, "Insertar foto");
    }

    refresh();
    return exito({ id: data.id as string }, "¡Gracias! Tu foto queda pendiente hasta que la revisemos.");
  } catch (e) {
    console.error("[participacion] subirFotoLugar:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos guardar la foto. Probá de nuevo en un rato.");
  }
}

// ---------------------------------------------------------------------------
// 4) Denunciar una foto publicada
// ---------------------------------------------------------------------------
export async function denunciarFoto(fotoId: string, motivo: MotivoDenuncia, detalle?: string): Promise<Resultado<null>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(fotoId)) return fallo("datos_invalidos", "Foto inválida.");
    const MOTIVOS: readonly string[] = ["ofensivo", "datos_personales", "falso", "spam", "otro"];
    if (!MOTIVOS.includes(motivo)) return fallo("datos_invalidos", "Elegí un motivo.", { motivo: "Elegí un motivo." });
    const nota = typeof detalle === "string" ? detalle.replace(/\s+/g, " ").trim().slice(0, 300) : "";

    const cupo = await consumirCupoDiario("denuncia", usuario.id, DENUNCIAS_POR_DIA, DENUNCIAS_POR_DIA * 4);
    if (cupo === "excedido") return fallo("limite", "Hoy ya enviaste muchas denuncias. Probá de nuevo mañana.");
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    const supabase = await crearClienteServidor();
    const { error } = await supabase
      .from("reportes")
      .insert({ tipo: "foto", objetivo_id: fotoId, usuario_id: usuario.id, motivo, detalle: nota || null });
    if (error) {
      if (error.code === "23505") return fallo("datos_invalidos", "Ya denunciaste esta foto. La vamos a revisar.");
      if (error.code === "P0002") return fallo("no_encontrado", "Esa foto ya no está publicada.");
      return falloBase(error, "Denunciar foto");
    }
    return exito(null, "Gracias por avisarnos. Vamos a revisar la foto.");
  } catch (e) {
    console.error("[participacion] denunciarFoto:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos enviar la denuncia. Probá de nuevo en un rato.");
  }
}

// ---------------------------------------------------------------------------
// 5) Retirar una propuesta o foto propia pendiente
// ---------------------------------------------------------------------------
export async function retirarPropuesta(lugarId: string): Promise<Resultado<null>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "Propuesta inválida.");
    const supabase = await crearClienteServidor();

    // Las fotos de la propuesta se borran en cascada: hay que sacar también sus archivos.
    const { data: fotos } = await supabase.from("fotos").select("ruta").eq("lugar_id", lugarId).eq("subida_por", usuario.id).eq("estado", "pendiente");
    const { data, error } = await supabase
      .from("lugares")
      .delete()
      .eq("id", lugarId)
      .eq("propuesto_por", usuario.id)
      .eq("estado", "pendiente")
      .select("id");
    if (error) return falloBase(error, "Retirar propuesta");
    if (!data || data.length === 0) return fallo("no_encontrado", "Esa propuesta ya no está pendiente.");

    const rutas = ((fotos ?? []) as { ruta: string }[]).map((f) => f.ruta);
    if (rutas.length > 0) await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).remove(rutas);
    refresh();
    return exito(null, "Retiraste la propuesta.");
  } catch (e) {
    console.error("[participacion] retirarPropuesta:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos retirar la propuesta.");
  }
}

export async function retirarFoto(fotoId: string): Promise<Resultado<null>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(fotoId)) return fallo("datos_invalidos", "Foto inválida.");
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .from("fotos")
      .delete()
      .eq("id", fotoId)
      .eq("subida_por", usuario.id)
      .eq("estado", "pendiente")
      .select("ruta");
    if (error) return falloBase(error, "Retirar foto");
    const fila = (data ?? [])[0] as { ruta: string } | undefined;
    if (!fila) return fallo("no_encontrado", "Esa foto ya no está pendiente.");
    await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).remove([fila.ruta]);
    refresh();
    return exito(null, "Retiraste la foto.");
  } catch (e) {
    console.error("[participacion] retirarFoto:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos retirar la foto.");
  }
}

