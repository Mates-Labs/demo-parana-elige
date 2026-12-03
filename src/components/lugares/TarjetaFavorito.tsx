// Tarjeta de "Los favoritos de Paraná": el 1° de una categoría.
// Foto, puesto, nombre, categoría, barrio y votos.

import Link from "next/link";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono } from "@/components/ui/Icono";
import { Medalla } from "@/components/ui/Medalla";
import { formatearNumero } from "@/components/ui/Varios";
import type { CategoriaDemo, LugarDemo } from "@/lib/demo/datos";

export function TarjetaFavorito({
  categoria,
  lugar,
  votos,
  variante = 0,
  className = "",
}: {
  categoria: CategoriaDemo;
  lugar: LugarDemo;
  votos: number;
  variante?: number;
  className?: string;
}) {
  return (
    <Link
      href={`/lugar/${lugar.slug}`}
      className={`group flex flex-col overflow-hidden rounded-tarjeta bg-white ring-1 ring-linea transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-tarjeta ${className}`}
    >
      <div className="relative">
        <FotoEjemplo icono={lugar.icono} variante={variante} className="aspect-[4/3] w-full" />
        <Medalla posicion={1} tamano="media" className="absolute top-2.5 right-2.5 drop-shadow-sm" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-[0.8125rem] font-bold text-naranja-hover">1° en {categoria.nombre}</p>
        <h3 className="text-[1.1875rem] leading-tight font-extrabold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
          {lugar.nombre}
        </h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[0.875rem] text-gris">
          <span className="flex items-center gap-1">
            <Icono nombre="ubicacion" className="size-4" />
            {lugar.barrio}
          </span>
          <span className="font-semibold text-marino">{formatearNumero(votos)} votos</span>
        </div>
      </div>
    </Link>
  );
}
