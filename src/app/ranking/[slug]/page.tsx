// Ranking de una categoría ACTIVA (las inactivas dan 404). Se genera estático para
// cada categoría y se renueva solo cada minuto (o al instante tras un voto); el voto
// y el orden en vivo los maneja el explorador en el navegador.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EsqueletoRanking, VistaRanking } from "@/components/ranking/VistaRanking";
import { metadatosPagina } from "@/lib/seo";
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
  return metadatosPagina({
    titulo: categoria.titulo,
    descripcion: `${categoria.titulo}: votá tu favorito y mirá el ranking en vivo.`,
    ruta: `/ranking/${categoria.slug}`,
    // Portada de la categoría como imagen para compartir (ya está cargada, no cuesta nada).
    imagen: categoria.imagen ? { url: categoria.imagen.url, alt: `${categoria.nombre} en Paraná` } : undefined,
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
  return <VistaRanking ranking={ranking} />;
}
