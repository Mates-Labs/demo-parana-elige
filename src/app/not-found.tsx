import Link from "next/link";
import { Contenedor } from "@/components/ui/Varios";

export default function NoEncontrado() {
  return (
    <main className="flex flex-1 items-center pb-16">
      <Contenedor className="max-w-[560px] pt-10">
        <p className="font-titulo text-[4rem] leading-none font-semibold tracking-[-0.04em] text-musgo-2 num">404</p>
        <h1 className="mt-3 text-[1.75rem] sm:text-[2.25rem]">Esta página no existe</h1>
        <p className="mt-2 text-musgo">Puede que el link esté mal copiado o que el lugar ya no esté en los rankings.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/" className="presionable inline-flex h-12 items-center rounded-full bg-monte px-6 font-bold text-white hover:bg-monte-2">
            Ir a los rankings
          </Link>
          <Link href="/categorias" className="presionable inline-flex h-12 items-center rounded-full border border-linea-2 bg-hoja px-6 font-bold hover:border-monte">
            Ver todas las categorías
          </Link>
        </div>
      </Contenedor>
    </main>
  );
}
