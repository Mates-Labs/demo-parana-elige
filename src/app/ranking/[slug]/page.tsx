// Ranking de una categoría ACTIVA (las inactivas dan 404). Se genera estático para
// cada categoría y se renueva solo cada minuto (o al instante tras un voto); el voto
// y el orden en vivo los maneja el explorador en el navegador.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EsqueletoRanking, VistaRanking } from "@/components/ranking/VistaRanking";
import { JsonLd } from "@/components/seo/JsonLd";
import { imagenOgRanking, metadatosPagina } from "@/lib/seo";
import { jsonLdLista, jsonLdMigas } from "@/lib/seo-estructurado";
import { obtenerCategoria, obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerRanking } from "@/lib/datos/ranking";

export async function generateStaticParams() {
  const categorias = await obtenerCategorias();
  // Con Cache Components hace falta al menos un parámetro. Sin datos (build sin base) va uno que da 404.
  return categorias.length > 0 ? categorias.map((c) => ({ slug: c.slug })) : [{ slug: "sin-datos" }];
}

export async function generateMetadata({ params }: PageProps<"/ranking/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const categoria = await obtenerCategoria(slug);
  if (!categoria) return { title: "Ranking no encontrado" };
  const lugares = (await obtenerRanking(slug))?.puestos.length ?? 0;
  const entre = lugares > 1 ? `entre ${lugares} lugares de Paraná` : "entre los lugares de Paraná";
  return metadatosPagina({
    titulo: categoria.titulo,
    descripcion: `${categoria.titulo}: votá tu favorito ${entre} y mirá el ranking en vivo, con puestos y votos.`,
    ruta: `/ranking/${categoria.slug}`,
    // Imagen de marca generada al vuelo con el top actual.
    imagen: imagenOgRanking(categoria.slug, categoria.titulo),
  });
}

export default function PaginaRanking({ params }: PageProps<"/ranking/[slug]">) {
  return (
    <Suspense fallback={<EsqueletoRanking />}>
      <ContenidoRanking params={params} />
    </Suspense>
  );
}

async function ContenidoRanking({ params }: { params: PageProps<"/ranking/[slug]">["params"] }) {
  const { slug } = await params;
  const ranking = await obtenerRanking(slug);
  if (!ranking) notFound();
  const ruta = `/ranking/${ranking.categoria.slug}`;
  return (
    <>
      <JsonLd
        datos={[
          jsonLdMigas([
            { nombre: "Inicio", ruta: "/" },
            { nombre: "Todos los rankings", ruta: "/categorias" },
            { nombre: ranking.categoria.nombre, ruta },
          ]),
          jsonLdLista(
            ranking.categoria.titulo,
            ruta,
            ranking.puestos.slice(0, 25).map((p) => ({ nombre: p.lugar.nombre, ruta: `/lugar/${p.lugar.slug}` })),
          ),
        ]}
      />
      <VistaRanking ranking={ranking} />
    </>
  );
}
