// Atribución que exigen las licencias de las fotos de secciones, categorías e ilustrativas que se ven en la página.

import { urlLicencia } from "@/lib/creditos-fotos";
import type { FotoPortadaDatos } from "@/lib/fotos-portada";

const ENLACE = "inline-flex min-h-11 items-center underline underline-offset-2 hover:text-monte";

export function CreditosFotos({ fotos, className = "mt-8" }: { fotos: FotoPortadaDatos[]; className?: string }) {
  return (
    <details className={`text-[0.8125rem] leading-snug text-musgo ${className}`}>
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold hover:text-monte">Créditos de las fotos</summary>
      <p className="mt-1">Vía Wikimedia Commons, recortadas y reducidas.</p>
      <ul className="mt-2">
        {fotos.map((f) => {
          const licencia = urlLicencia(f.licencia);
          return (
            <li key={f.archivo} className="flex flex-wrap items-center gap-x-4 border-t border-linea py-1">
              <a href={f.fuente} target="_blank" rel="noopener noreferrer" className={ENLACE}>
                {f.descripcion}
              </a>
              <span>{f.autor}</span>
              {licencia ? (
                <a href={licencia} target="_blank" rel="noopener noreferrer license" className={ENLACE}>
                  {f.licencia}
                </a>
              ) : (
                <span>{f.licencia}</span>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
