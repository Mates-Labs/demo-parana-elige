// Portada: hero ilustrado del puente de Paraná y las categorías para explorar.
// Los rankings viven en /ranking/[slug]; desde acá se llega con las tarjetas.

import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Destellos,
  FlechaCurva,
  IlustracionPuente,
  IlustracionSeccion,
  MarcaLogo,
  Rayitos,
} from "@/components/ilustraciones/Ilustraciones";
import { AvisoCuentaEliminada } from "@/components/sistema/AvisoCuentaEliminada";
import { Contenedor } from "@/components/ui/Varios";
import { metadatosPagina } from "@/lib/seo";
import { obtenerSeccionesConCategorias } from "@/lib/datos/categorias";

export const metadata: Metadata = metadatosPagina({
  titulo: "Paraná Elige · Los rankings de Paraná",
  tituloAbsoluto: true,
  descripcion: "Votá tus lugares favoritos de Paraná: comidas, paisajes, lugares y salidas.",
  ruta: "/",
});

/** Columnas en escritorio según cuántas secciones hay abiertas: las tarjetas llenan el ancho. */
function columnasLg(n: number): string {
  if (n <= 1) return "lg:grid-cols-1";
  if (n === 2) return "lg:grid-cols-2";
  if (n === 3) return "lg:grid-cols-3";
  return "lg:grid-cols-4";
}

export default async function Inicio() {
  // Solo secciones con categorías ACTIVAS (las demás no aparecen hasta que se abran).
  const secciones = (await obtenerSeccionesConCategorias()) ?? [];

  return (
    <main className="flex-1 overflow-x-clip pb-16 lg:pb-20">
      {/* Lee la URL en el navegador: dentro de <Suspense> para que la portada siga saliendo de caché. */}
      <Suspense fallback={null}>
        <AvisoCuentaEliminada />
      </Suspense>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute top-24 -left-24 hidden h-[26rem] w-52 rounded-[50%] bg-durazno/70 lg:block" aria-hidden="true" />
        <Contenedor className="relative grid items-center gap-x-6 gap-y-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-10">
          <div>
            <p className="flex items-center gap-3 text-[0.8125rem] font-bold tracking-[0.28em] text-monte sm:text-[0.875rem]">
              <span>VOTÁ</span>
              <span className="text-lapacho" aria-hidden="true">&bull;</span>
              <span>DESCUBRÍ</span>
              <span className="text-lapacho" aria-hidden="true">&bull;</span>
              <span>COMPARTÍ</span>
              <span className="hidden h-px w-16 bg-monte/40 sm:block" aria-hidden="true" />
            </p>
            <h1 tabIndex={-1} className="relative mt-5 outline-none font-titulo text-[4.5rem] leading-[0.92] font-extrabold tracking-[-0.045em] text-monte sm:text-[6.5rem] lg:text-[clamp(5rem,8.2vw,7.5rem)]">
              <span className="block">Paraná</span>
              <span className="block">Elige</span>
              <Rayitos className="absolute top-1/2 right-0 hidden size-14 -translate-y-1/2 sm:block lg:-right-2 lg:size-16" />
            </h1>
            <p className="mt-6 max-w-[30ch] text-[1.1875rem] leading-snug text-monte sm:text-[1.3125rem]">
              Elegí tus lugares favoritos y ayudá a que otros descubran lo mejor de nuestra ciudad.
            </p>
            <Link
              href="/categorias"
              className="presionable group mt-8 inline-flex h-16 items-center gap-3 rounded-full bg-lapacho px-9 text-[1.1875rem] font-bold text-white shadow-[0_14px_28px_-14px_rgb(242_100_34/0.8)] hover:bg-lapacho-hover"
            >
              Explorá los rankings
              <ArrowRight className="size-6 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>

          <div className="relative -mx-2 sm:mx-0 lg:-mr-8">
            <IlustracionPuente className="mx-auto h-auto w-full max-w-[44rem] lg:max-w-none" />
          </div>
        </Contenedor>
      </section>

      {/* Categorías */}
      <section aria-labelledby="explora" className="mt-10 sm:mt-14 lg:mt-6">
        <Contenedor className="grid gap-x-8 gap-y-6 lg:grid-cols-[14.5rem_minmax(0,1fr)]">
          <div className="relative lg:pt-6">
            <span className="block h-[3px] w-14 rounded-full bg-lapacho" aria-hidden="true" />
            <h2 id="explora" className="mt-4 text-[2.25rem] leading-[1.02] sm:text-[2.75rem] lg:text-[2.5rem]">
              Explorá por categoría
            </h2>
            <p className="mt-3 max-w-[24ch] text-[1.0625rem] text-musgo">Descubrí lo mejor de Paraná en cada categoría.</p>
            <FlechaCurva className="mt-3 hidden h-10 w-24 lg:block" />
          </div>

          <ul className={`grid grid-cols-2 gap-3.5 sm:gap-5 ${columnasLg(secciones.length)}`}>
            {secciones.map((s) => {
              const destino = s.categorias[0]?.slug;
              return (
                <li key={s.slug}>
                  <Link
                    href={`/ranking/${destino}`}
                    className={`presionable group relative flex h-full min-h-[11.5rem] flex-col justify-between overflow-hidden rounded-[1.75rem] bg-durazno px-3 pt-4 pb-3.5 transition-colors duration-200 hover:bg-durazno-2 sm:min-h-[13.5rem] sm:rounded-[2rem] sm:px-4 sm:pb-4`}
                  >
                    <Destellos className="absolute top-3 left-3 size-8 sm:size-9" />
                    <IlustracionSeccion
                      slug={s.slug}
                      className={`mx-auto h-auto w-[88%] max-w-[13rem] transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.03]`}
                    />
                    <span className={`mt-2 flex items-center justify-between gap-2`}>
                      <span className="font-titulo text-[1.0625rem] font-extrabold tracking-[-0.02em] text-monte sm:text-[1.25rem]">{s.nombre}</span>
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-monte shadow-suave transition-colors duration-200 group-hover:bg-monte group-hover:text-white sm:size-11">
                        <ArrowRight className="size-5" aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
            <li className="col-span-2 lg:col-span-full">
              <Link
                href="/proponer"
                className="presionable group relative flex h-full min-h-[8.5rem] items-center gap-4 overflow-hidden rounded-[1.75rem] bg-monte px-5 py-5 text-white sm:gap-6 sm:rounded-[2rem] sm:px-8"
              >
                <MarcaLogo className="h-20 w-auto shrink-0 transition-transform duration-300 group-hover:-rotate-6 sm:h-24" />
                <span className="min-w-0 flex-1">
                  <span className="block font-titulo text-[1.25rem] leading-tight font-extrabold tracking-[-0.02em] sm:text-[1.625rem]">¿Falta tu lugar favorito?</span>
                  <span className="mt-1 block text-[0.9375rem] text-white/80 sm:text-base">Proponelo y, si está en Paraná, lo sumamos al ranking.</span>
                </span>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lapacho text-white sm:size-12">
                  <Plus className="size-6" aria-hidden="true" />
                </span>
              </Link>
            </li>
          </ul>
        </Contenedor>
      </section>
    </main>
  );
}
