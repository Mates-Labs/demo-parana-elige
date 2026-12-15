// Bloque de la ficha para quien tiene (o quiere tener) el local a cargo. Lee cookies: va en <Suspense>.

import { obtenerEstadoReclamo, obtenerMiRolEnLugar } from "@/lib/datos/reclamos";
import { AccesoResponsable } from "./AccesoResponsable";
import { BotonReclamo } from "./BotonReclamo";

type Props = { lugarId: string; lugarNombre: string; slug: string; verificado: boolean; reclamable: boolean };

export async function AreaResponsable({ lugarId, lugarNombre, slug, verificado, reclamable }: Props) {
  const rol = await obtenerMiRolEnLugar(lugarId);
  if (rol) return <AccesoResponsable slug={slug} />;
  // Ya verificado por otra persona: la insignia alcanza, las disputas van por Contacto.
  // Espacios públicos y lo que no es comercio: no hay nada que reclamar.
  if (verificado || !reclamable) return null;
  const estado = await obtenerEstadoReclamo(lugarId);
  return <BotonReclamo key={lugarId} lugarId={lugarId} lugarNombre={lugarNombre} estado={estado} />;
}
