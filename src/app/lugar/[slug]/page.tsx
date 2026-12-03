// Perfil de un lugar: foto grande, galería, datos, ubicación y sus rankings.
// Datos de DEMOSTRACIÓN: las fotos son lugares reservados ("Foto de ejemplo").

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { IconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { MapaParana } from "@/components/ilustraciones/MapaParana";
import { PinMapa } from "@/components/mapa/PinMapa";
import { Boton } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Icono } from "@/components/ui/Icono";
import { Medalla } from "@/components/ui/Medalla";
import { AvisoDemo, Contenedor, formatearNumero } from "@/components/ui/Varios";
import { categoriaPrincipal, LUGARES, obtenerLugar, rankingsDeLugar } from "@/lib/demo/datos";
import { Galeria } from "./Galeria";

export function generateStaticParams() {
  return LUGARES.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/lugar/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const lugar = obtenerLugar(slug);
  return lugar ? { title: lugar.nombre, description: `${lugar.nombre}, ${lugar.barrio}, Paraná.` } : {};
}

// El contenido depende del slug (dato de la URL): va dentro de <Suspense>
// con un esqueleto parecido a la página final.
export default function PaginaLugar({ params }: PageProps<"/lugar/[slug]">) {
  return (
    <Suspense
      fallback={
        <main aria-busy="true">
          <Contenedor className="flex flex-col gap-6 pt-4 lg:pt-8">
            <div className="esqueleto h-4 w-48 rounded-full" />
            <div className="esqueleto aspect-[4/3] w-full rounded-grande sm:aspect-auto sm:h-[420px]" />
            <div className="esqueleto h-12 w-2/3 max-w-lg rounded-full" />
            <div className="esqueleto h-4 w-full max-w-xl rounded-full" />
          </Contenedor>
        </main>
      }
    >
      <ContenidoLugar params={params} />
    </Suspense>
  );
}

async function ContenidoLugar({ params }: { params: PageProps<"/lugar/[slug]">["params"] }) {
  const { slug } = await params;
  const lugar = obtenerLugar(slug);
  if (!lugar) notFound();

  const rankings = rankingsDeLugar(slug);
  const principal = categoriaPrincipal(slug);
  const mejor = [...rankings].sort((a, b) => a.posicion - b.posicion)[0];

  return (
    <main className="pb-12 lg:pb-20">
      <Contenedor className="pt-4 lg:pt-8">
        <nav aria-label="Ruta" className="mb-4 text-[0.875rem]">
          <ol className="flex items-center gap-1.5 text-gris">
            <li>
              <Link href="/categorias" className="font-semibold hover:text-marino hover:underline">
                Categorías
              </Link>
            </li>
            {principal && (
              <>
                <Icono nombre="chevron-derecha" className="size-4" />
                <li>
                  <Link href={`/ranking/${principal.slug}`} className="font-semibold hover:text-marino hover:underline">
                    {principal.titulo}
                  </Link>
                </li>
              </>
            )}
          </ol>
        </nav>

        {/* Galería: en el celular, carrusel a todo el ancho; en escritorio, mosaico */}
        <Galeria icono={lugar.icono} cantidad={lugar.fotos} nombre={lugar.nombre} />

        <div className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
          {/* ---------------------------------------------- Columna principal */}
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {principal && (
                  <Etiqueta tono="naranja">
                    {principal.nombre}
                  </Etiqueta>
                )}
                <Etiqueta icono="ubicacion">{lugar.barrio}</Etiqueta>
                {mejor && mejor.posicion <= 3 && (
                  <Etiqueta tono="amarillo" icono="corona">
                    {mejor.posicion}° en {mejor.categoria.nombre}
                  </Etiqueta>
                )}
              </div>
              <h1 className="text-[2.5rem] leading-[1] font-black sm:text-[3.25rem]">{lugar.nombre}</h1>
              <p className="max-w-[60ch] text-[1.0625rem] leading-relaxed text-marino/85">{lugar.descripcion}</p>
              <AvisoDemo>Lugar ficticio para mostrar el diseño del perfil.</AvisoDemo>
            </div>

            <div className="flex flex-wrap gap-3">
              {mejor && (
                <Boton href={`/ranking/${mejor.categoria.slug}`} variante="primario" icono="voto">
                  Votar en el ranking
                </Boton>
              )}
              <button
                type="button"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 font-bold ring-2 ring-linea transition-colors hover:ring-marino"
              >
                <Icono nombre="compartir" className="size-5" />
                Compartir
              </button>
            </div>

            {/* Rankings */}
            <section aria-labelledby="t-rankings" className="mt-2">
              <h2 id="t-rankings" className="mb-4 text-[1.5rem] font-black">
                En los rankings
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {rankings.map((r) => (
                  <li key={r.categoria.slug}>
                    <Link
                      href={`/ranking/${r.categoria.slug}`}
                      className="group flex items-center gap-4 rounded-tarjeta bg-white p-4 ring-1 ring-linea transition-shadow hover:shadow-tarjeta"
                    >
                      {r.posicion <= 3 ? (
                        <Medalla posicion={r.posicion as 1 | 2 | 3} tamano="media" />
                      ) : (
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-arena font-titulo text-[1.25rem] font-black">
                          {r.posicion}°
                        </span>
                      )}
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-extrabold group-hover:underline group-hover:underline-offset-4">
                          {r.categoria.titulo}
                        </span>
                        <span className="text-[0.875rem] text-gris">
                          {r.posicion}° de {r.total} · {formatearNumero(r.votos)} votos
                        </span>
                      </span>
                      <IconoCategoria nombre={r.categoria.icono} className="size-10 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* --------------------------------------------- Columna de datos */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <div className="overflow-hidden rounded-tarjeta bg-white ring-1 ring-linea">
              <Link href="/mapa" className="relative block aspect-[16/10]" aria-label="Ver en el mapa">
                <MapaParana className="absolute inset-0 h-full w-full" />
                <span
                  className="absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: `${lugar.mapa.x / 10}%`, top: `${lugar.mapa.y / 7}%` }}
                >
                  <PinMapa icono={lugar.icono} seleccionado />
                </span>
              </Link>
              <dl className="flex flex-col divide-y divide-linea text-[0.9375rem]">
                <Dato icono="ubicacion" titulo="Dirección">
                  {lugar.direccion}, {lugar.barrio}
                </Dato>
                {lugar.instagram && (
                  <Dato icono="instagram" titulo="Instagram">
                    <span className="font-semibold text-marino">@{lugar.instagram}</span>
                  </Dato>
                )}
                {lugar.whatsapp && (
                  <Dato icono="whatsapp" titulo="WhatsApp">
                    <span className="font-semibold text-marino">Escribir por WhatsApp</span>
                  </Dato>
                )}
              </dl>
              <div className="p-4 pt-0">
                <Boton href="/mapa" variante="contorno" tamano="chico" icono="mapa" className="w-full">
                  Cómo llegar
                </Boton>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-tarjeta bg-celeste-claro p-4">
              <Icono nombre="camara" className="mt-0.5 size-5 shrink-0 text-celeste-oscuro" />
              <div className="flex flex-col items-start gap-2">
                <p className="text-[0.9375rem]">
                  <strong className="font-bold">¿Fuiste?</strong> Subí una foto tuya del lugar. La revisamos antes
                  de publicarla.
                </p>
                <button type="button" className="text-[0.9375rem] font-bold text-marino underline underline-offset-4">
                  Subir una foto
                </button>
              </div>
            </div>
          </aside>
        </div>
      </Contenedor>
    </main>
  );
}

function Dato({
  icono,
  titulo,
  children,
}: {
  icono: "ubicacion" | "instagram" | "whatsapp";
  titulo: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <Icono nombre={icono} className="mt-0.5 size-5 shrink-0 text-gris" />
      <div>
        <dt className="text-[0.8125rem] text-gris">{titulo}</dt>
        <dd>{children}</dd>
      </div>
    </div>
  );
}
