import { PencilLine } from "lucide-react";
import Link from "next/link";

export function AccesoResponsable({ slug }: { slug: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta bg-ok-claro px-4 py-3.5 sm:px-5">
      <p className="min-w-0 flex-1 basis-48 text-[0.9375rem]">
        <span className="block font-bold">Sos responsable de este lugar.</span>
        <span className="text-musgo">Los cambios se publican cuando los aprobemos.</span>
      </p>
      <Link
        href={`/mi-cuenta/lugares/${slug}`}
        className="presionable inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-monte px-4 text-[0.9375rem] font-bold text-white hover:bg-monte-2"
      >
        <PencilLine className="size-4" aria-hidden="true" />
        Proponer cambios
      </Link>
    </div>
  );
}
