"use client";

// Foto de un lugar con carga diferida (lazy) y respaldo: si no hay foto o falla
// la carga, se muestra la ilustración de la categoría sobre fondo durazno.

import Image from "next/image";
import { useState } from "react";
import { IlustracionSeccion } from "@/components/ilustraciones/Ilustraciones";

export function FotoLugar({
  url,
  alt,
  ilustracion,
  seccion,
  sizes,
  prioridad = false,
  className = "",
}: {
  url?: string | null;
  alt: string;
  /** Slug de sección o categoría para la ilustración de respaldo. */
  ilustracion: string;
  /** Sección de respaldo si la categoría no tiene ilustración propia. */
  seccion?: string;
  sizes: string;
  /** Solo para la foto principal visible al abrir la página (no es lazy). */
  prioridad?: boolean;
  className?: string;
}) {
  const [falla, setFalla] = useState(false);

  if (!url || falla) {
    return (
      <div role="img" aria-label={`${alt} (sin foto)`} className={`flex items-center justify-center bg-durazno ${className}`}>
        <IlustracionSeccion slug={ilustracion} seccion={seccion} className="h-[78%] max-h-40 w-auto" />
      </div>
    );
  }
  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={prioridad}
      loading={prioridad ? undefined : "lazy"}
      onError={() => setFalla(true)}
      className={`object-cover ${className}`}
    />
  );
}
