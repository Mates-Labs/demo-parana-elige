"use server";

// Participación: proponer lugares y subir fotos.
// Todo se escribe con el cliente CON SESIÓN, así aplican la RLS y los triggers
// de la base (todo queda 'pendiente' y se respeta el límite de pendientes).
//
// Flujo de una foto:
//   1. El navegador comprime a WebP (≤ 2 MB).
//   2. prepararSubidaFoto() → { bucket, ruta, token } (ruta = "{uid}/{uuid}.webp").
//   3. El navegador sube con supabase.storage.from(bucket).uploadToSignedUrl(ruta, token, archivo, { contentType }).
//   4. proponerLugar({ ..., foto }) o subirFotoLugar({ lugarId, foto }) registra la foto (queda pendiente).

import { refresh } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import {
  esUuid,
  falloBase,
  limpiarTexto,
  slugificar,
  sufijoAzar,
  textoOpcional,
  usuarioParaAccion,
} from "@/lib/acciones/comun";
import { BUCKET_FOTOS_PENDIENTES } from "@/lib/datos/mapeos";
import { exito, fallo, type CodigoErrorComun, type Resultado } from "@/lib/resultado";

const TIPOS_FOTO = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" } as const;
export type TipoFoto = keyof typeof TIPOS_FOTO;
const PESO_MAXIMO = 2 * 1024 * 1024; // 2 MB, igual que el bucket

// Paraná y alrededores (para no aceptar coordenadas de otro lado del mundo).
const LIMITES_MAPA = { latMin: -31.95, latMax: -31.55, lngMin: -60.8, lngMax: -60.3 };

// ---------------------------------------------------------------------------
// 1) Preparar la subida
// ---------------------------------------------------------------------------
export type SubidaPreparada = { bucket: string; ruta: string; token: string };

/** Pide una URL firmada para subir UNA foto a fotos-pendientes/{uid}/. Vence en 2 horas. */
export async function prepararSubidaFoto(tipo: TipoFoto, pesoBytes: number): Promise<Resultado<SubidaPreparada>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    if (!(tipo in TIPOS_FOTO)) return fallo("datos_invalidos", "La foto tiene que ser WebP, JPG o PNG.");
    if (!Number.isFinite(pesoBytes) || pesoBytes <= 0 || pesoBytes > PESO_MAXIMO) {
      return fallo("datos_invalidos", "La foto no puede pesar más de 2 MB.");
    }

    const ruta = `${usuario.id}/${crypto.randomUUID()}.${TIPOS_FOTO[tipo]}`;
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).createSignedUploadUrl(ruta);
    if (error || !data) {
      console.error("[participacion] No se pudo preparar la subida:", error?.message);
      return fallo("error", "No pudimos preparar la subida de la foto. Probá de nuevo.");
    }
    return exito({ bucket: BUCKET_FOTOS_PENDIENTES, ruta: data.path, token: data.token }, "Subida lista.");
  } catch (e) {
    console.error("[participacion] prepararSubidaFoto:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos preparar la subida de la foto. Probá de nuevo.");
  }
}

// ---------------------------------------------------------------------------
// Validación de una foto ya subida
// ---------------------------------------------------------------------------
export type FotoSubida = {
  /** La ruta que devolvió prepararSubidaFoto(). */
  ruta: string;
  ancho?: number | null;
  alto?: number | null;
  /** Descripción para lectores de pantalla (máx. 200). */
  textoAlt?: string | null;
};

type FotoValidada = { ruta: string; ancho: number | null; alto: number | null; texto_alt: string | null; peso_bytes: number };

async function validarFotoSubida(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  usuarioId: string,
  foto: FotoSubida,
): Promise<FotoValidada | string> {
  const patron = new RegExp(`^${usuarioId}/[0-9a-f-]{36}\\.(webp|jpg|png)$`);
  if (typeof foto?.ruta !== "string" || !patron.test(foto.ruta)) return "La foto no es válida. Volvé a subirla.";

  const [carpeta, archivo] = foto.ruta.split("/");
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).list(carpeta, { search: archivo, limit: 1 });
  const objeto = data?.find((o) => o.name === archivo);
  if (error || !objeto) return "No encontramos la foto subida. Volvé a subirla.";

  const metadatos = (objeto.metadata ?? {}) as { size?: number; mimetype?: string };
  const peso = Number(metadatos.size ?? 0);
  if (!peso || peso > PESO_MAXIMO) return "La foto no puede pesar más de 2 MB.";
  if (metadatos.mimetype && !(metadatos.mimetype in TIPOS_FOTO)) return "La foto tiene que ser WebP, JPG o PNG.";

  const dimension = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 10000 ? v : null);
  return {
    ruta: foto.ruta,
    ancho: dimension(foto.ancho),
    alto: dimension(foto.alto),
    texto_alt: textoOpcional(foto.textoAlt, 200),
    peso_bytes: peso,
  };
}

// ---------------------------------------------------------------------------
// 2) Proponer un lugar
// ---------------------------------------------------------------------------
export type PropuestaLugar = {
  nombre: string;
  /** Al menos una categoría activa, máximo 3. */
  categoriaIds: string[];
  descripcion?: string | null;
  barrio?: string | null;
  direccion?: string | null;
  /** Usuario de Instagram, con o sin @. */
  instagram?: string | null;
  /** Número con código de país, se guardan solo los dígitos. */
  whatsapp?: string | null;
  lat?: number | null;
  lng?: number | null;
  foto?: FotoSubida | null;
};

export type LugarPropuesto = { id: string; slug: string; nombre: string; fotoRegistrada: boolean };

/** Guarda una propuesta (queda pendiente hasta que la apruebe un admin). */
export async function proponerLugar(datos: PropuestaLugar): Promise<Resultado<LugarPropuesto>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    // --- Validación -------------------------------------------------------
    const campos: Record<string, string> = {};
    const nombre = limpiarTexto(datos?.nombre, 80);
    if (nombre.length < 2) campos.nombre = "Escribí el nombre del lugar.";

    const categoriaIds = [...new Set(Array.isArray(datos?.categoriaIds) ? datos.categoriaIds : [])];
    if (categoriaIds.length === 0) campos.categoriaIds = "Elegí al menos una categoría.";
    else if (categoriaIds.length > 3) campos.categoriaIds = "Elegí hasta 3 categorías.";
    else if (!categoriaIds.every(esUuid)) campos.categoriaIds = "Hay una categoría inválida.";

    const descripcion = textoOpcional(datos?.descripcion, 1000);
    if (descripcion && descripcion.length < 20) campos.descripcion = "Contanos un poco más (al menos 20 caracteres).";
    const barrio = textoOpcional(datos?.barrio, 60);
    const direccion = textoOpcional(datos?.direccion, 150);

    const instagramCrudo = textoOpcional(datos?.instagram, 31)?.replace(/^@/, "") ?? null;
    if (instagramCrudo && !/^[A-Za-z0-9._]{1,30}$/.test(instagramCrudo)) campos.instagram = "Usuario de Instagram inválido.";
    const whatsappCrudo = textoOpcional(datos?.whatsapp, 25)?.replace(/[^0-9]/g, "") ?? null;
    if (whatsappCrudo && !/^[0-9]{8,15}$/.test(whatsappCrudo)) campos.whatsapp = "Número inválido (con código de país, ej: 5493434000000).";

    let lat: number | null = null;
    let lng: number | null = null;
    if (datos?.lat != null || datos?.lng != null) {
      const la = Number(datos.lat);
      const ln = Number(datos.lng);
      if (
        !Number.isFinite(la) || !Number.isFinite(ln) ||
        la < LIMITES_MAPA.latMin || la > LIMITES_MAPA.latMax || ln < LIMITES_MAPA.lngMin || ln > LIMITES_MAPA.lngMax
      ) {
        campos.ubicacion = "La ubicación tiene que estar en Paraná.";
      } else {
        lat = la;
        lng = ln;
      }
    }

    if (Object.keys(campos).length > 0) return fallo("datos_invalidos", "Revisá los datos marcados.", campos);

    const supabase = await crearClienteServidor();

    // Las categorías tienen que existir y estar activas (la RLS también lo exige).
    const { data: cats } = await supabase.from("categorias").select("id").in("id", categoriaIds).eq("activa", true);
    if ((cats ?? []).length !== categoriaIds.length) {
      return fallo("datos_invalidos", "Revisá los datos marcados.", { categoriaIds: "Alguna categoría ya no está disponible." });
    }

    let foto: FotoValidada | null = null;
    if (datos?.foto) {
      const validada = await validarFotoSubida(supabase, usuario.id, datos.foto);
      if (typeof validada === "string") return fallo("datos_invalidos", validada, { foto: validada });
      foto = validada;
    }

    // --- Guardado ---------------------------------------------------------
    const slug = `${slugificar(nombre) || "lugar"}-${sufijoAzar()}`;
    const { data: lugar, error } = await supabase
      .from("lugares")
      .insert({
        slug,
        nombre,
        descripcion,
        barrio,
        direccion,
        instagram: instagramCrudo,
        whatsapp: whatsappCrudo,
        lat,
        lng,
        propuesto_por: usuario.id,
      })
      .select("id, slug, nombre")
      .single();
    if (error || !lugar) return falloBase(error, "Insertar lugar");

    const { error: errorCats } = await supabase
      .from("lugar_categorias")
      .insert(categoriaIds.map((categoria_id) => ({ lugar_id: lugar.id, categoria_id, propuesto_por: usuario.id })));
    if (errorCats) {
      // Deshacer: la persona puede borrar su propia propuesta pendiente.
      await supabase.from("lugares").delete().eq("id", lugar.id);
      return falloBase(errorCats, "Insertar categorías de la propuesta");
    }

    let fotoRegistrada = false;
    if (foto) {
      const { error: errorFoto } = await supabase
        .from("fotos")
        .insert({ ...foto, lugar_id: lugar.id, subida_por: usuario.id, autor: usuario.nombre });
      if (errorFoto) console.error("[participacion] La propuesta se guardó, pero la foto no:", errorFoto.code, errorFoto.message);
      else fotoRegistrada = true;
    }

    refresh();
    return exito(
      { id: lugar.id, slug: lugar.slug, nombre: lugar.nombre, fotoRegistrada },
      fotoRegistrada || !foto
        ? "¡Gracias! Recibimos tu propuesta. Vamos a revisarla en los próximos días."
        : "Recibimos tu propuesta, pero la foto no se pudo guardar. Podés subirla después desde el lugar.",
    );
  } catch (e) {
    console.error("[participacion] proponerLugar:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos guardar tu propuesta. Probá de nuevo en un rato.");
  }
}

// ---------------------------------------------------------------------------
// 3) Subir una foto a un lugar existente
// ---------------------------------------------------------------------------
/** Registra una foto (ya subida) para un lugar aprobado o una propuesta propia. Queda pendiente. */
export async function subirFotoLugar(
  lugarId: string,
  foto: FotoSubida,
): Promise<Resultado<{ id: string }, CodigoErrorComun>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "No encontramos el lugar.");

    const supabase = await crearClienteServidor();
    const validada = await validarFotoSubida(supabase, usuario.id, foto);
    if (typeof validada === "string") return fallo("datos_invalidos", validada, { foto: validada });

    const { data, error } = await supabase
      .from("fotos")
      .insert({ ...validada, lugar_id: lugarId, subida_por: usuario.id, autor: usuario.nombre })
      .select("id")
      .single();
    if (error || !data) {
      // RLS: el lugar no existe, no está aprobado y no es propio.
      if (error?.code === "42501") return fallo("no_encontrado", "No se pueden subir fotos a ese lugar.");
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
// 4) Retirar una propuesta o foto propia pendiente
// ---------------------------------------------------------------------------
export async function retirarPropuesta(lugarId: string): Promise<Resultado<null>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "Propuesta inválida.");
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .from("lugares")
      .delete()
      .eq("id", lugarId)
      .eq("propuesto_por", usuario.id)
      .eq("estado", "pendiente")
      .select("id");
    if (error) return falloBase(error, "Retirar propuesta");
    if (!data || data.length === 0) return fallo("no_encontrado", "Esa propuesta ya no está pendiente.");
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
