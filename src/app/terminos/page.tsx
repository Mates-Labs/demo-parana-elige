import type { Metadata } from "next";
import Link from "next/link";
import { Contenedor } from "@/components/ui/Varios";
import { metadatosPagina } from "@/lib/seo";
import { VERSION_TERMINOS } from "@/lib/terminos";

export const metadata: Metadata = metadatosPagina({
  titulo: "Términos y condiciones",
  descripcion: "Las reglas básicas para votar y participar en Paraná Elige.",
  ruta: "/terminos",
});

export default function PaginaTerminos() {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[720px] pt-6 sm:pt-10">
        <p className="inline-block rounded-full bg-aviso-claro px-3 py-1 text-[0.8125rem] font-bold text-aviso">Borrador</p>
        <h1 className="mt-3 text-[1.75rem] sm:text-[2.25rem]">Términos y condiciones</h1>
        <p className="mt-1 text-[0.875rem] text-musgo">Versión {VERSION_TERMINOS}</p>
        <div className="mt-6 flex flex-col gap-4 text-[1.0625rem]">
          <p className="rounded-tarjeta border border-linea bg-hoja px-5 py-4 text-[0.9375rem] text-musgo">
            Este es un texto provisorio con las reglas básicas. La versión definitiva, revisada legalmente, la reemplaza antes del lanzamiento y se te va a pedir
            aceptarla de nuevo.
          </p>
          <p>Para votar tenés que tener 18 años o más e ingresar con tu cuenta de Google.</p>
          <p>Cada persona vota una vez por categoría y puede cambiar su voto cuando quiera. Un voto por persona: no se permiten cuentas múltiples ni votos automatizados.</p>
          <p>Podemos anular votos y suspender cuentas cuando detectemos fraude o abuso.</p>
          <p>
            Los rankings reflejan los votos de quienes participan. No son una auditoría ni una recomendación comercial, y no hay vínculo con los lugares que aparecen.
          </p>
          <p>
            Tus datos se tratan como explica la{" "}
            <Link href="/privacidad" className="font-bold text-monte underline underline-offset-4">
              política de privacidad
            </Link>
            .
          </p>
        </div>
      </Contenedor>
    </main>
  );
}
