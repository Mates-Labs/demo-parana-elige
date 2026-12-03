// Portada.
// Diseño con datos de demostración (src/lib/demo/datos.ts). En la Fase 2 las
// secciones de favoritos y mapa leen los rankings reales.

import Link from "next/link";
import { EscenaParana } from "@/components/ilustraciones/EscenaParana";
import { IlustracionSeccion } from "@/components/ilustraciones/IlustracionesSeccion";
import { MapaParana } from "@/components/ilustraciones/MapaParana";
import { IlustracionProponer } from "@/components/ilustraciones/Pequenas";
import { TarjetaFavorito } from "@/components/lugares/TarjetaFavorito";
import { PinMapa } from "@/components/mapa/PinMapa";
import { Boton } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";
import { AvisoDemo, Contenedor } from "@/components/ui/Varios";
import {
  categoriasDeSeccion,
  favoritos,
  SECCIONES,
  TEMPORADA_DEMO,
  type SlugSeccion,
} from "@/lib/demo/datos";

// Color de fondo de cada tarjeta de sección (sale de la paleta).
const FONDO_SECCION: Record<SlugSeccion, string> = {
  comida: "bg-naranja-claro",
  paisajes: "bg-amarillo-claro",
  lugares: "bg-verde-claro",
  salidas: "bg-celeste-claro",
};

export default function Inicio() {
  const destacados = favoritos(4);
  // Algunos marcadores para la vista previa del mapa: los 1° de cada categoría.
  const pines = favoritos(6).map((f) => f.lugar);

  return (
    <main>
      {/* ------------------------------------------------------------ Hero */}
      <section className="overflow-hidden">
        <Contenedor className="grid items-center gap-8 pt-8 pb-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:pt-14 lg:pb-20">
          <div className="flex flex-col items-start gap-5">
            <p className="text-[0.8125rem] font-extrabold tracking-[0.14em] text-naranja-hover">
              VOTÁ · DESCUBRÍ · COMPARTÍ
            </p>
            <h1 className="text-[2.875rem] leading-[0.95] font-black sm:text-[3.75rem] lg:text-[4.5rem]">
              Lo mejor de Paraná
            </h1>
            <p className="max-w-[36ch] text-[1.125rem] leading-relaxed text-gris sm:text-[1.25rem]">
              Elegí tus lugares favoritos y ayudá a que otros descubran lo mejor de nuestra ciudad.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Boton href="/categorias" variante="primario" tamano="grande" iconoFinal="flecha-derecha">
                Explorá los rankings
              </Boton>
              <Link
                href="/mapa"
                className="inline-flex h-14 items-center gap-2 rounded-full px-4 font-bold text-marino underline-offset-4 hover:underline"
              >
                <Icono nombre="mapa" className="size-5" />
                Ver el mapa
              </Link>
            </div>
            <p className="flex items-center gap-2 text-[0.875rem] text-gris">
              <Icono nombre="voto" className="size-4 text-verde-oscuro" />
              Temporada {TEMPORADA_DEMO} · un voto por categoría
            </p>
          </div>

          <div className="relative -mx-4 sm:mx-0">
            <EscenaParana className="h-auto w-full sm:rounded-grande" />
          </div>
        </Contenedor>
      </section>

      {/* ---------------------------------------------- Explorá por categoría */}
      <section className="bg-white py-14 lg:py-20">
        <Contenedor>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[2rem] leading-tight font-black sm:text-[2.5rem]">Explorá por categoría</h2>
              <p className="mt-2 max-w-[48ch] text-gris">
                Doce rankings, de la milanesa al atardecer. Entrá, mirá quién va ganando y dejá tu voto.
              </p>
            </div>
            <Link href="/categorias" className="inline-flex items-center gap-1 font-bold text-marino hover:underline hover:underline-offset-4">
              Todas las categorías
              <Icono nombre="chevron-derecha" className="size-5" />
            </Link>
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {SECCIONES.map((seccion) => {
              const categorias = categoriasDeSeccion(seccion.slug);
              return (
                <li key={seccion.slug}>
                  <Link
                    href={`/categorias#${seccion.slug}`}
                    className={`group flex h-full flex-col overflow-hidden rounded-tarjeta ${FONDO_SECCION[seccion.slug]} transition-transform duration-200 hover:-translate-y-1`}
                  >
                    <IlustracionSeccion
                      seccion={seccion.slug}
                      className="h-auto w-full transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div className="flex flex-1 flex-col gap-1 px-4 pt-1 pb-4 sm:px-5 sm:pb-5">
                      <h3 className="flex items-center justify-between text-[1.25rem] font-black sm:text-[1.5rem]">
                        {seccion.nombre}
                        <span className="flex size-8 items-center justify-center rounded-full bg-white text-marino transition-colors group-hover:bg-marino group-hover:text-white">
                          <Icono nombre="flecha-derecha" className="size-4" />
                        </span>
                      </h3>
                      <p className="hidden text-[0.9375rem] text-marino/75 sm:block">{seccion.descripcion}</p>
                      <p className="mt-auto pt-1 text-[0.8125rem] font-semibold text-marino/70">
                        {categorias.length} {categorias.length === 1 ? "ranking" : "rankings"}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Contenedor>
      </section>

      {/* ------------------------------------------ Los favoritos de Paraná */}
      <section className="py-14 lg:py-20">
        <Contenedor>
          <div className="mb-8 flex flex-col gap-3">
            <h2 className="text-[2rem] leading-tight font-black sm:text-[2.5rem]">Los favoritos de Paraná</h2>
            <p className="max-w-[52ch] text-gris">
              Los que hoy van primeros en cada ranking. Los puestos cambian con cada voto.
            </p>
            <AvisoDemo>Lugares y votos de ejemplo: así se van a ver los rankings reales.</AvisoDemo>
          </div>

          {/* En el celular: carrusel horizontal. En escritorio: grilla. */}
          <ul className="sin-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {destacados.map((f, i) => (
              <li key={f.categoria.slug} className="w-[72%] shrink-0 snap-start sm:w-auto">
                <TarjetaFavorito categoria={f.categoria} lugar={f.lugar} votos={f.votos} variante={i} className="h-full" />
              </li>
            ))}
          </ul>
        </Contenedor>
      </section>

      {/* ------------------------------------------------------------- Mapa */}
      <section className="py-6 lg:py-10">
        <Contenedor>
          <div className="grid overflow-hidden rounded-grande bg-marino lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="flex flex-col items-start gap-4 p-6 text-white sm:p-10 lg:p-12">
              <span className="flex size-12 items-center justify-center rounded-full bg-celeste text-marino">
                <Icono nombre="mapa" className="size-6" />
              </span>
              <h2 className="text-[2rem] leading-tight font-black text-white sm:text-[2.5rem]">
                Todo Paraná en un mapa
              </h2>
              <p className="max-w-[40ch] text-white/80">
                De Bajada Grande a Puerto Sánchez: encontrá los lugares más votados cerca tuyo y armá tu
                próxima salida.
              </p>
              <Boton href="/mapa" variante="primario" iconoFinal="flecha-derecha" className="mt-2">
                Abrir el mapa
              </Boton>
            </div>

            <Link href="/mapa" aria-label="Abrir el mapa" className="relative block aspect-[4/3] lg:aspect-auto lg:min-h-[420px]">
              <MapaParana className="absolute inset-0 h-full w-full" />
              {pines.map((lugar, i) => (
                <span
                  key={lugar.slug}
                  className="absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: `${lugar.mapa.x / 10}%`, top: `${lugar.mapa.y / 7}%` }}
                >
                  <PinMapa icono={lugar.icono} seleccionado={i === 0} posicion={1} className="scale-90 sm:scale-100" />
                </span>
              ))}
            </Link>
          </div>
        </Contenedor>
      </section>

      {/* ------------------------------------------------- Proponer un lugar */}
      <section className="py-14 lg:py-20">
        <Contenedor>
          <div className="grid items-center gap-6 rounded-grande bg-amarillo-claro p-6 sm:p-10 md:grid-cols-[minmax(0,1fr)_auto] lg:gap-12 lg:px-14">
            <div className="flex flex-col items-start gap-4">
              <h2 className="max-w-[20ch] text-[1.875rem] leading-tight font-black sm:text-[2.375rem]">
                ¿Conocés un lugar que todos deberían descubrir?
              </h2>
              <p className="max-w-[46ch] text-marino/80">
                Contanos cuál es, en qué barrio está y por qué lo recomendás. Lo revisamos y, si cumple, lo
                sumamos a los rankings.
              </p>
              <Boton href="/proponer" variante="primario" icono="mas">
                Proponer un lugar
              </Boton>
            </div>
            <IlustracionProponer className="mx-auto h-auto w-56 sm:w-72 md:order-none" />
          </div>
        </Contenedor>
      </section>
    </main>
  );
}
