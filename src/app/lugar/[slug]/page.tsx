// Perfil de un lugar: foto (con crédito) o un fondo neutro con ícono, zona,
// etiquetas, en qué rankings está con su puesto, votar, cómo llegar, compartir, horarios,
// reseñas y reclamo de la ficha.

import { ChevronLeft, MapPin, Store } from "lucide-react";
import type { Metadata } from "next";
import { FotosLugar } from "@/components/lugares/FotosLugar";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccionesLugar } from "@/components/lugares/AccionesLugar";
import { EstadoFicha } from "@/components/lugares/EstadoAbierto";
import { Horarios } from "@/components/lugares/Horarios";
import { AreaResponsable } from "@/components/reclamo/AreaResponsable";
import { InsigniaVerificado } from "@/components/reclamo/InsigniaVerificado";
import { EsqueletoFormularioResena } from "@/components/resenas/EsqueletoFormularioResena";
import { ResenaPropiaServidor } from "@/components/resenas/ResenaPropiaServidor";
import { SeccionResenas } from "@/components/resenas/SeccionResenas";
import { RankingsDeLugar } from "@/components/lugares/RankingsDeLugar";
import { Contenedor } from "@/components/ui/Varios";
import { textoCompartirLugar } from "@/lib/compartir";
import { JsonLd } from "@/components/seo/JsonLd";
import { imagenOgLugar, metadatosPagina } from "@/lib/seo";
import { jsonLdMigas } from "@/lib/seo-estructurado";
import { descripcionFicha, jsonLdLugar, tituloFicha } from "@/lib/seo-lugar";
import { BeneficioPorVotar } from "@/components/cupones/BeneficioPorVotar";
import { obtenerCuponesActivos } from "@/lib/datos/cupones";
import { obtenerLugar, obtenerSlugsLugares } from "@/lib/datos/lugares";
import { obtenerRanking } from "@/lib/datos/ranking";
import { obtenerResenasPublicas, obtenerResumenResenas } from "@/lib/datos/resenas";
import { compactar } from "@/lib/horarios";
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
  return metadatosPagina({
    titulo: tituloFicha(lugar),
    descripcion: descripcionFicha(lugar),
    ruta: `/lugar/${lugar.slug}`,
    // Imagen de marca generada al vuelo: nombre, zona y puesto (no depende de que haya foto).
    imagen: imagenOgLugar(lugar.slug, lugar.nombre),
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
    <div aria-busy="true" aria-label="Cargando lugar" className="min-h-svh flex-1 pb-16">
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

  const principal = lugar.rankings[0]?.categoria ?? null;
  // Rankings y reseñas se piden a la vez: no dependen entre sí.
  const [rankingsCrudos, resumen, pagina, beneficios] = await Promise.all([
    Promise.all(lugar.rankings.map((r) => obtenerRanking(r.categoria.slug))),
    obtenerResumenResenas(lugar.id),
    obtenerResenasPublicas(lugar.id),
    obtenerCuponesActivos(),
  ]);
  const beneficio = beneficios[lugar.id] ?? null;
  const rankings = rankingsCrudos.filter((r): r is RankingCategoria => r !== null);

  // Mejor puesto con votos entre los rankings donde compite (para el texto de compartir).
  const mejor = rankings
    .map((r) => ({ categoria: r.categoria.nombre, puesto: r.puestos.find((p) => p.lugar.id === lugar.id) }))
    .filter((x) => x.puesto && x.puesto.votos > 0)
    .sort((a, b) => (a.puesto?.posicion ?? 99) - (b.puesto?.posicion ?? 99))[0];
  const textoCompartir = textoCompartirLugar({
    nombre: lugar.nombre,
    posicion: mejor?.puesto?.posicion ?? null,
    categoria: mejor?.categoria ?? principal?.nombre ?? null,
  });

  const horariosCompactos = compactar(lugar.horarios);

  return (
    <main className="flex-1 pb-16">
      {/* JSON-LD: datos propios del lugar, serializados y con "<" escapado (ver serializarJsonLd). */}
      <JsonLd
        datos={[
          jsonLdLugar(lugar),
          jsonLdMigas([
            { nombre: "Inicio", ruta: "/" },
            ...(principal ? [{ nombre: principal.nombre, ruta: `/ranking/${principal.slug}` }] : []),
            { nombre: lugar.nombre, ruta: `/lugar/${lugar.slug}` },
          ]),
        ]}
      />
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
          <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
            <FotosLugar
              lugarId={lugar.id}
              nombre={lugar.nombre}
              fotos={lugar.fotos}
              ilustracion={principal?.slug ?? "lugares"}
              seccion={principal?.seccion_slug}
            />
          </div>

          {/* Datos */}
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-[2rem] [overflow-wrap:anywhere] sm:text-[2.5rem]">{lugar.nombre}</h1>
              {lugar.verificado && <InsigniaVerificado rol={lugar.verificado.rol} />}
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
              <EstadoFicha horarios={horariosCompactos} className="mt-2" />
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

            <AccionesLugar lugarId={lugar.id} nombre={lugar.nombre} lat={lugar.lat} lng={lugar.lng} ruta={`/lugar/${lugar.slug}`} textoCompartir={textoCompartir} />

            <Horarios tramos={lugar.horarios} nota={lugar.horarioNota} />

            {beneficio && (
              <section aria-label="Beneficio por votar">
                <BeneficioPorVotar cupon={beneficio} lugarNombre={lugar.nombre} abiertoInicial />
              </section>
            )}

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

            <SeccionResenas
              slug={lugar.slug}
              resumen={resumen}
              inicial={pagina.error ? undefined : pagina}
              propia={
                <Suspense fallback={<EsqueletoFormularioResena />}>
                  <ResenaPropiaServidor lugarId={lugar.id} lugarNombre={lugar.nombre} cantidad={resumen.cantidad} />
                </Suspense>
              }
            />

            {/* Sin reclamo posible no hay esqueleto: el bloque solo aparece si quien entra es responsable. */}
            <Suspense fallback={lugar.reclamable ? <div className="esqueleto h-[4.75rem] rounded-tarjeta" /> : null}>
              <AreaResponsable
                lugarId={lugar.id}
                lugarNombre={lugar.nombre}
                slug={lugar.slug}
                verificado={lugar.verificado !== null}
                reclamable={lugar.reclamable}
              />
            </Suspense>
          </div>
        </div>
      </Contenedor>
    </main>
  );
}
