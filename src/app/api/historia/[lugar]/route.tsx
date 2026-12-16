// GET /api/historia/[lugar]?categoria=<slug> — PNG 1080x1920 para compartir en historias.
// Solo lugares aprobados y categorías activas donde compiten: no entra texto libre en la imagen
// ni datos de quien la pide. Sin `categoria` se usa la mejor del lugar. Límite blando por hash
// de IP (20/min, falla abierto, como /api/buscar) para los pedidos que no resuelve la CDN.

import { ImageResponse } from "next/og";
import { connection, type NextRequest } from "next/server";
import { respuestaOgError, SLUG_VALIDO } from "@/app/api/og/_comun";
import { hashIpActual } from "@/lib/acciones/comun";
import { consumirLimite } from "@/lib/acciones/limites";
import { obtenerLugar } from "@/lib/datos/lugares";
import { obtenerTotalesPorCategoria } from "@/lib/datos/ranking";
import { nombreArchivoHistoria, PUESTO_HISTORIA, TAMANO_HISTORIA } from "@/lib/historia";
import { cargarFotoHistoria, elegirFotoHistoria } from "@/lib/og/foto-historia";
import { cargarFuentesOg } from "@/lib/og/fuentes";
import { altoFotoHistoria, ANCHO_FOTO, plantillaHistoria } from "@/lib/og/historia";
import { URL_SITIO } from "@/lib/seo";

const CACHE_HISTORIA = "public, max-age=0, s-maxage=300, stale-while-revalidate=600";

const slugValido = (s: string) => s.length <= 80 && SLUG_VALIDO.test(s);
const noEncontrado = () => respuestaOgError(404, "no_encontrado", "No existe ese lugar en esa categoría.");

export async function GET(request: NextRequest, contexto: { params: Promise<{ lugar: string }> }) {
  await connection();
  try {
    const { lugar: slug } = await contexto.params;
    const parametros = request.nextUrl.searchParams;
    // Un parámetro de más crearía otra entrada en la CDN y obligaría a regenerar la imagen.
    if ([...parametros.keys()].some((k) => k !== "categoria") || parametros.getAll("categoria").length > 1) {
      return Response.json(
        { error: { code: "consulta_invalida", message: "El único parámetro admitido es categoria." } },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    const pedida = parametros.get("categoria");
    if (!slugValido(slug) || (pedida !== null && !slugValido(pedida))) return noEncontrado();

    const ip = await hashIpActual();
    if (ip && (await consumirLimite(`historia:ip:${ip}`, 20, "1 minute")) === "excedido") {
      return Response.json(
        { error: { code: "limite", message: "Demasiados pedidos. Probá en un minuto." } },
        { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } },
      );
    }

    const lugar = await obtenerLugar(slug);
    if (!lugar) return noEncontrado();
    const ranking =
      pedida !== null
        ? lugar.rankings.find((r) => r.categoria.slug === pedida)
        : [...lugar.rankings].sort((a, b) => b.votos - a.votos || a.posicion - b.posicion)[0];
    if (!ranking) return noEncontrado();

    const totales = await obtenerTotalesPorCategoria();
    const significativo =
      ranking.votos >= PUESTO_HISTORIA.minimoVotosLugar &&
      (totales[ranking.categoria.id] ?? 0) >= PUESTO_HISTORIA.minimoVotosCategoria &&
      ranking.posicion <= PUESTO_HISTORIA.puestoMaximo;
    const puesto = significativo ? ranking.posicion : null;

    const elegida = elegirFotoHistoria(lugar.fotos);
    const src = elegida
      ? await cargarFotoHistoria(elegida.foto.url, ANCHO_FOTO, altoFotoHistoria(lugar.nombre, ranking.categoria.nombre, puesto !== null))
      : null;

    const fonts = await cargarFuentesOg();
    const imagen = new ImageResponse(
      plantillaHistoria({
        nombre: lugar.nombre,
        categoria: ranking.categoria.nombre,
        puesto,
        dominio: new URL(URL_SITIO).host,
        foto: src && elegida ? { src, credito: elegida.credito } : null,
      }),
      { ...TAMANO_HISTORIA, fonts: fonts.length > 0 ? fonts : undefined },
    );
    // Se materializa acá: si Satori falla, responde un 500 en JSON en vez de un PNG cortado.
    return new Response(await imagen.arrayBuffer(), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${nombreArchivoHistoria(slug)}"`,
        "Cache-Control": CACHE_HISTORIA,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[api/historia] Falla inesperada:", e instanceof Error ? e.message : e);
    return respuestaOgError(500, "error_interno", "No se pudo generar la imagen.");
  }
}
