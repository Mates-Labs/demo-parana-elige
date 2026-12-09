// Ranking de una categoría. Se genera estático para cada categoría; el voto y
// el orden en vivo los maneja el explorador en el navegador.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EsqueletoRanking, VistaRanking } from "@/components/ranking/VistaRanking";
import { metadatosPagina } from "@/lib/seo";
import { obtenerCategoria, obtenerCategorias, obtenerRanking } from "@/lib/simulacion/consultas";

export function generateStaticParams() {
  return obtenerCategorias().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/ranking/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const categoria = obtenerCategoria(slug);
  if (!categoria) return { title: "Ranking no encontrado" };
  return metadatosPagina({
    titulo: categoria.titulo,
    descripcion: `${categoria.titulo}: votá tu favorito y mirá el ranking en vivo.`,
    ruta: `/ranking/${categoria.slug}`,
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
  const ranking = obtenerRanking(slug);
  if (!ranking) notFound();
  return <VistaRanking ranking={ranking} />;
}
