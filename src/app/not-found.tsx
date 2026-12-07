import { ArrowRight, Compass } from "lucide-react";
import Link from "next/link";
import { Destellos, IlustracionSiriri } from "@/components/ilustraciones/Ilustraciones";
import { Contenedor } from "@/components/ui/Varios";

export const metadata = { title: "Página no encontrada" };

export default function NoEncontrado() {
  return (
    <main className="flex flex-1 items-center overflow-x-clip pb-16">
      <Contenedor className="grid items-center gap-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="relative mx-auto w-full max-w-[26rem] lg:order-2 lg:max-w-[32rem]">
          <div className="rounded-[2rem] bg-durazno px-6 pt-8 pb-4 sm:px-10">
            <Destellos className="absolute top-4 left-5 size-9" />
            <IlustracionSiriri className="mx-auto h-auto w-full" />
          </div>
        </div>
        <div>
          <p className="font-titulo text-[5.5rem] leading-[0.85] font-extrabold tracking-[-0.05em] text-lapacho sm:text-[8rem]">404</p>
          <h1 className="mt-4 text-[2rem] sm:text-[2.75rem]">El siriri se fue a pescar</h1>
          <p className="mt-3 max-w-[40ch] text-[1.0625rem] text-musgo">
            Esperó en la costanera, pero esta página no picó. Puede que el link esté mal copiado o que el lugar ya no esté en los rankings.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/"
              className="presionable group inline-flex h-14 items-center gap-2.5 rounded-full bg-lapacho px-7 text-[1.0625rem] font-bold text-white shadow-[0_12px_24px_-12px_rgb(242_100_34/0.8)] hover:bg-lapacho-hover"
            >
              Volver al inicio
              <ArrowRight className="size-5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <Link
              href="/categorias"
              className="presionable inline-flex h-14 items-center gap-2.5 rounded-full bg-monte px-7 text-[1.0625rem] font-bold text-white hover:bg-monte-2"
            >
              <Compass className="size-5" aria-hidden="true" />
              Ver categorías
            </Link>
          </div>
        </div>
      </Contenedor>
    </main>
  );
}
