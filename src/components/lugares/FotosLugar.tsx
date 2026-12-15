"use client";

// Fotos de la ficha: la principal con su crédito, miniaturas si hay más de una,
// y las acciones "Subí una foto" y "Denunciar foto".

import Image from "next/image";
import { useState } from "react";
import { FotoLugar } from "@/components/ui/FotoLugar";
import { BotonDenunciar } from "./DenunciarContenido";
import { BotonSubirFoto } from "./SubirFoto";
import type { Foto } from "@/lib/tipos";

export function FotosLugar({
  lugarId,
  nombre,
  fotos,
  ilustracion,
  seccion,
}: {
  lugarId: string;
  nombre: string;
  fotos: Foto[];
  ilustracion: string;
  seccion?: string;
}) {
  const [indice, setIndice] = useState(0);
  const foto = fotos[Math.min(indice, fotos.length - 1)] ?? null;

  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-tarjeta bg-durazno foto-borde">
        <FotoLugar
          key={foto?.id ?? "sin-foto"}
          url={foto?.url ?? null}
          alt={foto?.textoAlt ?? nombre}
          ilustracion={ilustracion}
          seccion={seccion}
          sizes="(min-width: 1024px) 600px, 100vw"
          prioridad
          className="absolute inset-0"
        />
      </div>

      {fotos.length > 1 && (
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="Fotos del lugar">
          {fotos.map((f, i) => (
            <li key={f.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndice(i)}
                aria-label={`Ver foto ${i + 1} de ${fotos.length}`}
                aria-current={i === indice || undefined}
                className="presionable relative block size-16 overflow-hidden rounded-medio ring-2 ring-transparent aria-[current=true]:ring-lapacho"
              >
                <Image src={f.url} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <figcaption className="mt-2 text-[0.8125rem] text-musgo">
        {!foto && "Todavía no hay foto de este lugar. ¿Tenés una?"}
        {foto?.deUsuario && foto.autor && <>Foto de {foto.autor}</>}
        {foto && !foto.deUsuario && foto.autor && (
          <>
            Foto:{" "}
            {foto.fuenteUrl ? (
              <a href={foto.fuenteUrl} target="_blank" rel="noopener noreferrer" className="relative underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3.5 after:content-[''] hover:text-monte">
                {foto.autor}
              </a>
            ) : (
              foto.autor
            )}
            {foto.licencia ? `, ${foto.licencia}` : ""}, vía Wikimedia Commons
          </>
        )}
      </figcaption>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <BotonSubirFoto lugarId={lugarId} lugarNombre={nombre} />
        {foto && <BotonDenunciar tipo="foto" id={foto.id} />}
      </div>
    </figure>
  );
}
