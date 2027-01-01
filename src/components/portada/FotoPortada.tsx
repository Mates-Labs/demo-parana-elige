// Foto de un lugar: su foto propia si la tiene; si no (o si falla la carga),
// la foto ilustrativa de la categoría. Quien la usa rotula "Foto ilustrativa" con `ilustrativa`.

import Image from "next/image";
import { useState } from "react";
import { fotoDePortada, rutaFotoPortada } from "@/lib/fotos-portada";

export function useFotoPortada(url: string | null | undefined, categoria: string, seccion?: string) {
  const [falla, setFalla] = useState(false);
  const ilustrativa = !url || falla;
  const stock = fotoDePortada(categoria, seccion);
  return {
    ilustrativa,
    // Tenía foto propia y no cargó: el pie no acredita la de reemplazo, lo hace la tarjeta.
    reemplazo: url && falla ? stock : null,
    src: ilustrativa ? rutaFotoPortada(stock) : url,
    encuadre: ilustrativa ? stock.encuadre : undefined,
    alFallar: () => setFalla(true),
  };
}

export function FotoPortada({
  foto,
  sizes,
  alt = "",
  className = "",
}: {
  foto: ReturnType<typeof useFotoPortada>;
  sizes: string;
  alt?: string;
  className?: string;
}) {
  return (
    <Image
      src={foto.src}
      alt={alt}
      fill
      sizes={sizes}
      onError={foto.alFallar}
      style={{ objectPosition: foto.encuadre }}
      className={`object-cover ${className}`}
    />
  );
}
