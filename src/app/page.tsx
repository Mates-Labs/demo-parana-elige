// Portada: título y categorías junto a la ilustración, y debajo "Los más votados de Paraná"
// a todo el ancho. Los rankings completos viven en /ranking/[slug].

import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MarcaLogo, Rayitos } from "@/components/ilustraciones/Ilustraciones";
import { CreditosPortada } from "@/components/portada/CreditosPortada";
import { MasVotadosBloque } from "@/components/portada/MasVotadosBloque";
import { JsonLd } from "@/components/seo/JsonLd";
import { AvisoCuentaEliminada } from "@/components/sistema/AvisoCuentaEliminada";
import { Contenedor } from "@/components/ui/Varios";
import { FOTO_HERO, fotoDePortada, fotosAcreditadas, rutaFotoPortada } from "@/lib/fotos-portada";
import { metadatosPagina } from "@/lib/seo";
import { jsonLdSitio } from "@/lib/seo-estructurado";
import { obtenerSeccionesConCategorias } from "@/lib/datos/categorias";
import { obtenerMasVotados } from "@/lib/datos/portada";

export const metadata: Metadata = metadatosPagina({
  titulo: "Paraná Elige · Los rankings de Paraná",
  tituloAbsoluto: true,
  descripcion: "Votá tus lugares favoritos de Paraná: comidas, paisajes, lugares y salidas.",
  ruta: "/",
});

export default async function Inicio() {
  // Solo secciones con categorías ACTIVAS (las demás no aparecen hasta que se abran).
  const [seccionesCrudas, masVotados] = await Promise.all([obtenerSeccionesConCategorias(), obtenerMasVotados()]);
  const secciones = seccionesCrudas ?? [];
  const ids = Object.fromEntries(secciones.flatMap((s) => s.categorias.map((c) => [c.slug, c.id])));
  const conLugares = [...(masVotados?.items ?? []), ...(masVotados?.sugeridos ?? [])];
  const fotos = fotosAcreditadas(secciones.map((s) => s.slug), conLugares);

  return (
    <main className="flex-1 overflow-x-clip pb-16 lg:pb-20">
      <JsonLd datos={jsonLdSitio()} />
      <AvisoCuentaEliminada />

      <Contenedor className="pt-5 sm:pt-8">
        {/* Presentación a dos columnas: el texto fija el alto y la foto lo llena.
            En celular y tableta la foto va a lo ancho, entre el título y las secciones. */}
        <div className="grid grid-cols-1 items-center gap-y-5 lg:grid-cols-[minmax(0,10fr)_minmax(0,11fr)] lg:gap-x-12">
          <div>
            <p className="mb-4 hidden items-center gap-3 text-[0.875rem] font-bold tracking-[0.28em] text-monte sm:flex">
              <span>VOTÁ</span>
              <span className="text-lapacho" aria-hidden="true">&bull;</span>
              <span>DESCUBRÍ</span>
              <span className="text-lapacho" aria-hidden="true">&bull;</span>
              <span>COMPARTÍ</span>
            </p>
            <h1 tabIndex={-1} className="relative w-fit outline-none font-titulo text-[3.25rem] leading-[0.9] font-extrabold tracking-[-0.045em] text-monte sm:text-[5.5rem] lg:text-[clamp(5rem,6.6vw,6.25rem)]">
              <span className="block">Paraná</span>
              <span className="relative block w-fit">
                Elige
                <Rayitos className="absolute bottom-1 left-full ml-1 hidden size-12 sm:block" />
              </span>
            </h1>
            <p className="mt-3 max-w-[30ch] text-[1rem] leading-snug text-monte sm:mt-5 sm:text-[1.25rem]">
              Votá tus lugares favoritos de la ciudad.
            </p>
          </div>

          <div className="relative aspect-[16/9] overflow-hidden rounded-grande bg-durazno sm:aspect-[2/1] lg:row-span-2 lg:aspect-auto lg:min-h-[26rem] lg:self-stretch">
            <Image
              src={rutaFotoPortada(FOTO_HERO)}
              alt={FOTO_HERO.descripcion}
              fill
              preload
              sizes="(min-width: 1024px) 660px, 100vw"
              style={{ objectPosition: FOTO_HERO.encuadre }}
              className="foto-borde object-cover"
            />
            <MarcaLogo className="absolute right-4 bottom-4 h-16 w-auto drop-shadow-lg motion-safe:animate-[flotar_5s_ease-in-out_infinite] sm:right-6 sm:bottom-6 sm:h-20 lg:h-24" />
          </div>

          <nav aria-label="Categorías" className="col-span-full lg:col-span-1 lg:col-start-1">
            <ul className="grid grid-cols-4 gap-2 sm:gap-3">
              {secciones.map((s) => (
                <li key={s.slug}>
                  <Link
                    href={`/ranking/${s.categorias[0]?.slug}`}
                    className="presionable group flex h-full flex-col overflow-hidden rounded-[1.25rem] bg-durazno hover:bg-durazno-2"
                  >
                    <span className="relative block h-16 w-full overflow-hidden sm:h-24">
                      <Image
                        src={rutaFotoPortada(fotoDePortada(s.slug))}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 160px, (min-width: 640px) 180px, 25vw"
                        style={{ objectPosition: fotoDePortada(s.slug).encuadre }}
                        className="object-cover transition-transform duration-200 ease-out motion-safe:group-hover:scale-[1.05]"
                      />
                      {/* Borde por encima de la foto: un cielo blanco no se funde con el fondo. */}
                      <span aria-hidden="true" className="absolute inset-0 rounded-t-[1.25rem] ring-1 ring-marino/20 ring-inset" />
                    </span>
                    <span className="block max-w-full self-center px-1 py-2 text-center font-titulo text-[0.8125rem] leading-tight font-extrabold text-monte [overflow-wrap:anywhere] sm:text-[1rem]">
                      {s.nombre}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/categorias" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-bold text-lapacho-oscuro underline-offset-4 hover:underline">
              Ver todas las categorías
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>

        <div className="mt-4 flex min-w-0 flex-col gap-10 sm:mt-8 lg:gap-14">
          {masVotados && <MasVotadosBloque datos={masVotados} ids={ids} />}

          <Link
            href="/proponer"
            className="presionable group flex items-center gap-4 rounded-grande bg-durazno px-5 py-5 text-monte hover:bg-durazno-2 sm:gap-6 sm:px-8"
          >
            <MarcaLogo className="h-16 w-auto shrink-0 transition-transform duration-300 group-hover:-rotate-6 sm:h-20" />
            <span className="min-w-0 flex-1">
              <span className="block font-titulo text-[1.25rem] leading-tight font-extrabold tracking-[-0.02em] sm:text-[1.625rem]">¿Falta tu lugar favorito?</span>
              <span className="mt-1 block text-[0.9375rem] text-musgo sm:text-base">Proponelo y, si está en Paraná, lo sumamos al ranking.</span>
            </span>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lapacho text-white">
              <Plus className="size-6" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <CreditosPortada fotos={fotos} />
      </Contenedor>
    </main>
  );
}
