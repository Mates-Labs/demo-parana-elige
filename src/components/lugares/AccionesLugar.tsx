"use client";

// Acciones del perfil de un lugar: cómo llegar (Google Maps) y compartir
// (hoja nativa del celular o, si no existe, copiar el link).

import { Navigation, Share2 } from "lucide-react";
import { useToast } from "@/components/ui/Toasts";

const claseAccion =
  "presionable inline-flex h-11 items-center justify-center gap-2 rounded-full border border-linea-2 bg-hoja px-4 text-[0.9375rem] font-bold hover:border-monte";

export function AccionesLugar({
  nombre,
  lat,
  lng,
  mapsUrl = null,
}: {
  nombre: string;
  lat: number | null;
  lng: number | null;
  /** Ficha del lugar en Google Maps. Si no hay, se arma la ruta por coordenadas. */
  mapsUrl?: string | null;
}) {
  const toast = useToast();
  const destino = mapsUrl ?? (lat !== null && lng !== null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : null);

  async function compartir() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: nombre, text: `${nombre} en Paraná Elige`, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.exito("Link copiado. Pegalo donde quieras.");
    } catch {
      toast.error("No pudimos copiar el link. Copialo desde la barra del navegador.");
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {destino && (
        <a
          href={destino}
          target="_blank"
          rel="noopener noreferrer"
          className={claseAccion}
        >
          <Navigation className="size-4" aria-hidden="true" />
          {mapsUrl ? "Ver en Google Maps" : "Cómo llegar"}
        </a>
      )}
      <button type="button" onClick={compartir} className={claseAccion}>
        <Share2 className="size-4" aria-hidden="true" />
        Compartir
      </button>
    </div>
  );
}
