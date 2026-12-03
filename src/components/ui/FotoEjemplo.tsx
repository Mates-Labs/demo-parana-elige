// Lugar reservado para una FOTO REAL del lugar.
// Mientras no haya fotos, muestra el ícono de la categoría sobre un color
// suave y la etiqueta "Foto de ejemplo", para que nadie la confunda con una
// foto real. Cuando haya fotos, se reemplaza por next/image con el mismo tamaño.

import { IconoCategoria, type NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { Icono } from "./Icono";

const TONO: Record<NombreIconoCategoria, string> = {
  milanesa: "bg-naranja-claro",
  hamburguesa: "bg-naranja-claro",
  pizza: "bg-amarillo-claro",
  helado: "bg-amarillo-claro",
  lomito: "bg-naranja-claro",
  cafe: "bg-arena",
  atardecer: "bg-amarillo-claro",
  rio: "bg-celeste-claro",
  plaza: "bg-verde-claro",
  rincon: "bg-verde-claro",
  bar: "bg-amarillo-claro",
  cita: "bg-naranja-claro",
};

// Pequeñas variaciones para que una galería no se vea repetida.
const ENCUADRES = [
  "size-[46%] rotate-0",
  "size-[58%] -rotate-6 translate-x-[12%] translate-y-[10%]",
  "size-[40%] rotate-6 -translate-x-[18%]",
  "size-[52%] rotate-3 translate-y-[-8%]",
];

export function FotoEjemplo({
  icono,
  variante = 0,
  etiqueta = true,
  className = "",
}: {
  icono: NombreIconoCategoria;
  variante?: number;
  etiqueta?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative isolate flex items-center justify-center overflow-hidden ${TONO[icono]} ${className}`}
      role="img"
      aria-label="Foto de ejemplo"
    >
      <IconoCategoria nombre={icono} className={`${ENCUADRES[variante % ENCUADRES.length]} max-h-[80%] opacity-95`} />
      {etiqueta && (
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[0.6875rem] leading-none font-semibold text-gris">
          <Icono nombre="camara" className="size-3" />
          Foto de ejemplo
        </span>
      )}
    </div>
  );
}
