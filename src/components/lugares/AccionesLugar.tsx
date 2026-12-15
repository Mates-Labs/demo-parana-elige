"use client";

// Acciones del perfil de un lugar: cómo llegar (ruta por coordenadas en Maps) y compartir
// (hoja nativa del celular o menú con WhatsApp y copiar enlace).

import { Navigation } from "lucide-react";
import { BotonCompartir } from "@/components/compartir/BotonCompartir";
import { BotonQuieroIr } from "./BotonQuieroIr";

const claseAccion =
  "presionable inline-flex h-11 items-center justify-center gap-2 rounded-full border border-linea-2 bg-hoja px-4 text-[0.9375rem] font-bold hover:border-monte";

export function AccionesLugar({
  lugarId,
  nombre,
  lat,
  lng,
  ruta,
  textoCompartir,
}: {
  lugarId: string;
  nombre: string;
  lat: number | null;
  lng: number | null;
  /** Ruta interna de la ficha, p. ej. "/lugar/pizza-mania". */
  ruta: string;
  /** Frase para compartir (ver textoCompartirLugar). */
  textoCompartir: string;
}) {
  const destino = lat !== null && lng !== null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : null;

  return (
    <div className="flex flex-wrap gap-2">
      <BotonQuieroIr lugarId={lugarId} nombre={nombre} variante="ficha" />
      {destino && (
        <a href={destino} target="_blank" rel="noopener noreferrer" className={claseAccion}>
          <Navigation className="size-4" aria-hidden="true" />
          Cómo llegar
        </a>
      )}
      <BotonCompartir titulo={nombre} texto={textoCompartir} ruta={ruta} />
    </div>
  );
}
