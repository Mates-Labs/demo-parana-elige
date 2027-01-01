// Todos los rankings, agrupados por sección, con el lugar que va primero.

import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { JsonLd } from "@/components/seo/JsonLd";
import { metadatosPagina } from "@/lib/seo";
import { jsonLdLista, jsonLdMigas } from "@/lib/seo-estructurado";
import Link from "next/link";
import { IconoCategoria } from "@/components/ranking/iconos";
import { CreditosFotos } from "@/components/ui/CreditosFotos";
import { Contenedor } from "@/components/ui/Varios";
import { obtenerSeccionesConCategorias } from "@/lib/datos/categorias";
import { obtenerRanking } from "@/lib/datos/ranking";
import { fotoDePortada, rutaFotoPortada } from "@/lib/fotos-portada";
import { formatearNumero } from "@/lib/visual";

export const metadata: Metadata = metadatosPagina({
  titulo: "Todos los rankings",
  descripcion: "Todos los rankings de Paraná Elige: comidas, paisajes, lugares y salidas.",
  ruta: "/categorias",
});

export default async function PaginaCategorias() {
  const secciones = (await obtenerSeccionesConCategorias()) ?? [];
  const slugs = secciones.flatMap((s) => s.categorias.map((c) => c.slug));
  const rankings = new Map((await Promise.all(slugs.map(async (slug) => [slug, await obtenerRanking(slug)] as const))));
  const fotos = [...new Set(secciones.map((s) => fotoDePortada(s.slug)))];
  return (
    <main className="flex-1 pb-16">
      <JsonLd
        datos={[
          jsonLdMigas([
            { nombre: "Inicio", ruta: "/" },
            { nombre: "Todos los rankings", ruta: "/categorias" },
          ]),
          jsonLdLista(
            "Rankings de Paraná Elige",
            "/categorias",
            secciones.flatMap((s) => s.categorias.map((c) => ({ nombre: c.titulo, ruta: `/ranking/${c.slug}` }))),
          ),
        ]}
      />
      <Contenedor className="pt-6 sm:pt-10">
        <h1 className="text-[2.25rem] sm:text-[3rem]">Todas las categorías</h1>
        <p className="mt-1.5 text-musgo">Elegí uno y votá tu favorito.</p>

        {secciones.length === 0 && (
          <p className="mt-8 rounded-tarjeta border border-linea bg-hoja px-5 py-6 text-musgo">
            Todavía no hay rankings abiertos. Volvé en un rato.
          </p>
        )}

        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-x-10">
          {secciones.map((s) => (
            <section key={s.slug} className="min-w-0" aria-labelledby={`sec-${s.slug}`}>
              <div className="flex min-h-24 items-stretch justify-between gap-3 overflow-hidden rounded-[1.5rem] bg-durazno">
                <h2 id={`sec-${s.slug}`} className="self-center px-5 text-[1.5rem]">
                  {s.nombre}
                </h2>
                <div className="relative w-1/2 shrink-0">
                  <Image
                    src={rutaFotoPortada(fotoDePortada(s.slug))}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 25vw, 50vw"
                    style={{ objectPosition: fotoDePortada(s.slug).encuadre }}
                    className="object-cover [mask-image:linear-gradient(to_right,transparent,#000_45%)]"
                  />
                </div>
              </div>
              <ul className="mt-2.5 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
                {s.categorias.map((c) => {
                  const r = rankings.get(c.slug) ?? null;
                  const primero = r?.puestos[0];
                  return (
                    <li key={c.slug}>
                      <Link href={`/ranking/${c.slug}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-cal sm:px-5">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cal-2 text-musgo">
                          <IconoCategoria slug={c.slug} className="size-[1.125rem]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold">{c.nombre}</span>
                          {primero && (
                            <span className="block truncate text-[0.875rem] text-musgo">
                              {(r?.totalVotos ?? 0) > 0
                                ? `Va primero: ${primero.lugar.nombre} · ${formatearNumero(r?.totalVotos ?? 0)} ${r?.totalVotos === 1 ? "voto" : "votos"}`
                                : `Sin votos todavía · ${formatearNumero(r?.puestos.length ?? 0)} lugares`}
                            </span>
                          )}
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-musgo" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {fotos.length > 0 && <CreditosFotos fotos={fotos} />}
      </Contenedor>
    </main>
  );
}
