// Proponer cambios de la ficha (solo responsables verificados). Lee la sesión: va en <Suspense>.

import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioCanje } from "@/components/cupones/FormularioCanje";
import { FormularioEdicion } from "@/components/reclamo/FormularioEdicion";
import { Aviso, Contenedor } from "@/components/ui/Varios";
import { requerirUsuario } from "@/lib/auth";
import { obtenerLugar } from "@/lib/datos/lugares";
import { obtenerMisLugaresResponsable } from "@/lib/datos/reclamos";

export const metadata: Metadata = { title: "Proponer cambios", robots: { index: false } };

export default function PaginaEditarLugar({ params }: PageProps<"/mi-cuenta/lugares/[slug]">) {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[640px] pt-4 sm:pt-8">
        <Link href="/mi-cuenta" className="-ml-2 inline-flex h-11 items-center gap-1 rounded-full pr-3 pl-1.5 text-[0.9375rem] text-musgo hover:bg-cal-2 hover:text-monte">
          <ChevronLeft className="size-[1.125rem]" aria-hidden="true" />
          Mi cuenta
        </Link>
        <Suspense fallback={<Esqueleto />}>
          <Contenido params={params} />
        </Suspense>
      </Contenedor>
    </main>
  );
}

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Cargando la ficha">
      <div className="esqueleto mt-3 h-9 w-72 max-w-full rounded-chico" />
      <div className="esqueleto mt-6 h-64 rounded-tarjeta" />
      <div className="esqueleto mt-4 h-64 rounded-tarjeta" />
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/mi-cuenta/lugares/[slug]">["params"] }) {
  const { slug } = await params;
  await requerirUsuario(`/mi-cuenta/lugares/${encodeURIComponent(slug)}`);
  const [misLugares, lugar] = await Promise.all([obtenerMisLugaresResponsable(), obtenerLugar(slug)]);
  const mio = misLugares.find((l) => l.slug === slug);
  if (!mio || !lugar) notFound();

  return (
    <>
      <h1 className="mt-2 text-[1.75rem] [overflow-wrap:anywhere] sm:text-[2.25rem]">{lugar.nombre}</h1>

      <section aria-labelledby="canje" className="mt-6 rounded-tarjeta border border-linea bg-hoja p-5 sm:p-6">
        <h2 id="canje" className="text-[1.25rem]">
          Canjear un beneficio por votar
        </h2>
        <p className="mt-1 mb-4 text-musgo">
          Si una persona te muestra un código, escribilo acá para comprobar que sirve y marcarlo como usado. Solo te decimos si el código es válido: no vemos ni mostramos datos de quién lo recibió.
        </p>
        <FormularioCanje lugarId={lugar.id} lugarNombre={lugar.nombre} />
      </section>

      <h2 className="mt-10 text-[1.375rem] [overflow-wrap:anywhere] sm:text-[1.625rem]">Proponer cambios en la ficha</h2>
      <p className="mt-2 text-musgo">Cambiá solo lo que esté mal o desactualizado. Nada se publica hasta que lo aprobemos.</p>
      {mio.edicionPendiente ? (
        <Aviso tono="aviso" className="mt-6">
          Ya tenés un cambio esperando revisión para este lugar. Cuando lo revisemos podés proponer otro.
        </Aviso>
      ) : (
        <FormularioEdicion
          key={lugar.id}
          lugarId={lugar.id}
          slug={lugar.slug}
          actual={{
            telefono: lugar.telefono ?? "",
            whatsapp: lugar.whatsapp ?? "",
            instagram: lugar.instagram ?? "",
            web: lugar.web ?? "",
            horario_nota: lugar.horarioNota ?? "",
            horarios: lugar.horarios,
          }}
        />
      )}
    </>
  );
}
