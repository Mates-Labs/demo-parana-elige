// Perfil de un lugar: foto (con crédito) o un fondo neutro con ícono, zona,
// etiquetas, en qué rankings está con su puesto, votar, cómo llegar y compartir.

import { ChevronLeft, MapPin, Store } from "lucide-react";
import type { Metadata } from "next";
import { FotoLugar } from "@/components/ui/FotoLugar";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccionesLugar } from "@/components/lugares/AccionesLugar";
import { RankingsDeLugar } from "@/components/lugares/RankingsDeLugar";
import { Contenedor } from "@/components/ui/Varios";
import { metadatosPagina } from "@/lib/seo";
import { jsonLdLugar, serializarJsonLd } from "@/lib/seo-lugar";
import { obtenerLugar, obtenerSlugsLugares } from "@/lib/datos/lugares";
import { obtenerRanking } from "@/lib/datos/ranking";
import type { RankingCategoria } from "@/lib/tipos";

/** Fichas que se generan en el build; el resto se genera la primera vez que alguien entra y queda en caché. */
const FICHAS_EN_BUILD = 60;

export async function generateStaticParams() {
  const slugs = await obtenerSlugsLugares();
  // Con Cache Components hace falta al menos un parámetro. Sin datos (build sin base) va uno que da 404.
  return slugs.length > 0 ? slugs.slice(0, FICHAS_EN_BUILD).map((slug) => ({ slug })) : [{ slug: "sin-datos" }];
}

export async function generateMetadata({ params }: PageProps<"/lugar/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const lugar = await obtenerLugar(slug);
  if (!lugar) return { title: "Lugar no encontrado" };
  const foto = lugar.fotos[0];
  const donde = lugar.barrio && lugar.barrio !== "Paraná" ? `${lugar.barrio}, Paraná` : "Paraná";
  return metadatosPagina({
    titulo: lugar.nombre,
    descripcion: lugar.descripcion ?? `${lugar.nombre}, en ${donde}. Mirá en qué rankings está y votalo en Paraná Elige.`,
    ruta: `/lugar/${lugar.slug}`,
    // Sin foto propia (los del relevamiento no tienen) va la imagen del sitio.
    imagen: foto ? { url: foto.url, alt: `Foto de ${lugar.nombre}` } : undefined,
  });
}

export default function PaginaLugar({ params }: PageProps<"/lugar/[slug]">) {
  return (
    <Suspense fallback={<EsqueletoLugar />}>
      <ContenidoLugar params={params} />
    </Suspense>
  );
}

function EsqueletoLugar() {
  return (
    <div aria-busy="true" aria-label="Cargando lugar" className="flex-1 pb-16">
      <Contenedor className="pt-14">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
          <div className="esqueleto aspect-[16/9] rounded-tarjeta lg:aspect-[4/3]" />
          <div>
            <div className="esqueleto h-10 w-64 max-w-full rounded-chico" />
            <div className="esqueleto mt-3 h-4 w-40 rounded-chico" />
            <div className="esqueleto mt-6 h-32 rounded-tarjeta" />
          </div>
        </div>
      </Contenedor>
    </div>
  );
}

async function ContenidoLugar({ params }: { params: PageProps<"/lugar/[slug]">["params"] }) {
  const { slug } = await params;
  const lugar = await obtenerLugar(slug);
  if (!lugar) notFound();

  const foto = lugar.fotos[0] ?? null;
  const principal = lugar.rankings[0]?.categoria ?? null;
  const rankings = (await Promise.all(lugar.rankings.map((r) => obtenerRanking(r.categoria.slug)))).filter((r): r is RankingCategoria => r !== null);

  return (
    <main className="flex-1 pb-16">
      {/* JSON-LD: datos propios del lugar, serializados y con "<" escapado (ver serializarJsonLd). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializarJsonLd(jsonLdLugar(lugar)) }} />
      <Contenedor className="pt-2 sm:pt-4">
        {principal && (
          <Link
            href={`/ranking/${principal.slug}`}
            className="-ml-2 inline-flex h-11 items-center gap-1 rounded-full pr-3 pl-1.5 text-[0.9375rem] text-musgo hover:bg-cal-2 hover:text-monte"
          >
            <ChevronLeft className="size-[1.125rem]" aria-hidden="true" />
            Ranking de {principal.nombre.toLowerCase()}
          </Link>
        )}

        <div className="mt-2 grid gap-6 lg:mt-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
          {/* Foto */}
          <div className="lg:sticky lg:top-6 lg:self-start">
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-tarjeta bg-durazno foto-borde">
                <FotoLugar
                  url={foto?.url ?? null}
                  alt={foto?.textoAlt ?? lugar.nombre}
                  ilustracion={principal?.slug ?? "lugares"}
                  seccion={principal?.seccion_slug}
                  sizes="(min-width: 1024px) 600px, 100vw"
                  prioridad
                  className="absolute inset-0"
                />
              </div>
              {foto?.autor && (
                <figcaption className="mt-2 text-[0.8125rem] text-musgo">
                  Foto:{" "}
                  {foto.fuenteUrl ? (
                    <a href={foto.fuenteUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-monte">
                      {foto.autor}
                    </a>
                  ) : (
                    foto.autor
                  )}
                  {foto.licencia ? `, ${foto.licencia}` : ""}, vía Wikimedia Commons
                </figcaption>
              )}
              {!foto && <figcaption className="mt-2 text-[0.8125rem] text-musgo">Todavía no hay foto de este lugar.</figcaption>}
            </figure>
          </div>

          {/* Datos */}
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-[2rem] sm:text-[2.5rem]">{lugar.nombre}</h1>
              {lugar.rubro && (
                <p className="mt-2 flex items-start gap-1.5 text-musgo">
                  <Store className="mt-[3px] size-4 shrink-0" aria-hidden="true" />
                  <span>{lugar.rubro}</span>
                </p>
              )}
              {(lugar.barrio || lugar.direccion) && (
                <p className={`${lugar.rubro ? "mt-1" : "mt-2"} flex items-start gap-1.5 text-musgo`}>
                  <MapPin className="mt-[3px] size-4 shrink-0" aria-hidden="true" />
                  <span>{[lugar.barrio, lugar.direccion].filter(Boolean).join(" · ")}</span>
                </p>
              )}
              {lugar.descripcion && <p className="mt-3 max-w-[56ch] text-[1.0625rem]">{lugar.descripcion}</p>}
              {lugar.es_ejemplo && <p className="mt-2 text-[0.875rem] text-musgo">Lugar de ejemplo para la versión de prueba.</p>}
            </div>

            {lugar.etiquetas.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Etiquetas">
                {lugar.etiquetas.map((e) => (
                  <li key={e} className="rounded-full border border-linea bg-hoja px-3 py-1 text-[0.875rem] text-musgo">
                    {e}
                  </li>
                ))}
              </ul>
            )}

            <AccionesLugar nombre={lugar.nombre} lat={lugar.lat} lng={lugar.lng} />

            {rankings.length > 0 && (
              <section aria-labelledby="en-rankings" className="mt-2">
                <h2 id="en-rankings" className="text-[1.25rem]">
                  Dónde compite
                </h2>
                <div className="mt-3">
                  <RankingsDeLugar rankings={rankings} lugarId={lugar.id} />
                </div>
              </section>
            )}
          </div>
        </div>
      </Contenedor>
    </main>
  );
}
