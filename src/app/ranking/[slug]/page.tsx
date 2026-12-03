// Ranking de una categoría: encabezado, podio, lista y votación.
// Datos y votación de DEMOSTRACIÓN: el voto se guarda sólo en la pantalla.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { Icono } from "@/components/ui/Icono";
import { AvisoDemo, Contenedor, formatearNumero } from "@/components/ui/Varios";
import {
  CATEGORIAS,
  obtenerCategoria,
  obtenerRanking,
  obtenerSeccion,
  TEMPORADA_DEMO,
  totalVotos,
} from "@/lib/demo/datos";
import { VotacionRanking } from "./VotacionRanking";

export function generateStaticParams() {
  return CATEGORIAS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/ranking/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const categoria = obtenerCategoria(slug);
  return categoria ? { title: categoria.titulo, description: categoria.descripcion } : {};
}

const FONDO: Record<string, string> = {
  comida: "bg-naranja-claro",
  paisajes: "bg-amarillo-claro",
  lugares: "bg-verde-claro",
  salidas: "bg-celeste-claro",
};

// El contenido depende del slug (dato de la URL), así que va dentro de
// <Suspense>: el esqueleto se comparte entre todos los rankings y la
// navegación se siente instantánea.
export default function PaginaRanking({ params }: PageProps<"/ranking/[slug]">) {
  return (
    <Suspense fallback={<EsqueletoRanking />}>
      <ContenidoRanking params={params} />
    </Suspense>
  );
}

function EsqueletoRanking() {
  return (
    <main aria-busy="true">
      <div className="bg-arena">
        <Contenedor className="flex flex-col gap-5 pt-5 pb-8 lg:pt-8 lg:pb-12">
          <div className="esqueleto h-4 w-40 rounded-full" />
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="esqueleto size-20 rounded-tarjeta sm:size-28" />
            <div className="flex flex-1 flex-col gap-3">
              <div className="esqueleto h-10 w-3/4 max-w-md rounded-full" />
              <div className="esqueleto h-4 w-1/2 max-w-sm rounded-full" />
            </div>
          </div>
        </Contenedor>
      </div>
      <Contenedor className="grid grid-cols-2 gap-3 py-8 sm:gap-5 lg:grid-cols-3 lg:py-12">
        <div className="esqueleto col-span-2 h-80 rounded-tarjeta lg:col-span-1" />
        <div className="esqueleto h-64 rounded-tarjeta" />
        <div className="esqueleto h-64 rounded-tarjeta" />
      </Contenedor>
    </main>
  );
}

async function ContenidoRanking({ params }: { params: PageProps<"/ranking/[slug]">["params"] }) {
  const { slug } = await params;
  const categoria = obtenerCategoria(slug);
  if (!categoria) notFound();

  const seccion = obtenerSeccion(categoria.seccion);
  const ranking = obtenerRanking(slug);
  const total = totalVotos(slug);

  return (
    <main>
      <section className={`${FONDO[categoria.seccion]}`}>
        <Contenedor className="pt-5 pb-8 lg:pt-8 lg:pb-12">
          <nav aria-label="Ruta" className="mb-5 text-[0.875rem]">
            <ol className="flex items-center gap-1.5 text-marino/70">
              <li>
                <Link href="/categorias" className="font-semibold hover:text-marino hover:underline">
                  Categorías
                </Link>
              </li>
              <Icono nombre="chevron-derecha" className="size-4" />
              <li>
                <Link href={`/categorias#${seccion.slug}`} className="font-semibold hover:text-marino hover:underline">
                  {seccion.nombre}
                </Link>
              </li>
            </ol>
          </nav>

          <div className="flex items-start gap-4 sm:items-center sm:gap-6">
            <span className="flex size-20 shrink-0 items-center justify-center rounded-tarjeta bg-white shadow-tarjeta sm:size-28">
              <IconoCategoria nombre={categoria.icono} className="size-14 sm:size-20" />
            </span>
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="text-[2.125rem] leading-[1.02] font-black sm:text-[3rem]">{categoria.titulo}</h1>
              <p className="max-w-[52ch] text-marino/80 sm:text-[1.125rem]">{categoria.descripcion}</p>
            </div>
          </div>

          <dl className="mt-6 flex flex-wrap gap-2 text-[0.875rem]">
            <div className="flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5">
              <Icono nombre="calendario" className="size-4 text-gris" />
              <dt className="sr-only">Temporada</dt>
              <dd className="font-semibold">Temporada {TEMPORADA_DEMO}</dd>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5">
              <Icono nombre="voto" className="size-4 text-gris" />
              <dt className="sr-only">Votos</dt>
              <dd className="font-semibold">{formatearNumero(total)} votos</dd>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5">
              <Icono nombre="ubicacion" className="size-4 text-gris" />
              <dt className="sr-only">Lugares</dt>
              <dd className="font-semibold">
                {ranking.length} {ranking.length === 1 ? "lugar" : "lugares"}
              </dd>
            </div>
          </dl>
        </Contenedor>
      </section>

      <Contenedor className="py-8 lg:py-12">
        <div className="mb-6">
          <AvisoDemo>Vista de diseño: los lugares y los votos son ficticios y tu voto no se guarda.</AvisoDemo>
        </div>
        <VotacionRanking categoria={categoria} ranking={ranking} />
      </Contenedor>
    </main>
  );
}
