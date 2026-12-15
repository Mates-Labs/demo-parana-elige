// Bloque de la ficha para quien tiene (o quiere tener) el local a cargo. Lee cookies: va en <Suspense>.

import { obtenerEstadoReclamo, obtenerMiRolEnLugar } from "@/lib/datos/reclamos";
import { AccesoResponsable } from "./AccesoResponsable";
import { BotonReclamo } from "./BotonReclamo";

export async function AreaResponsable({ lugarId, lugarNombre, slug, verificado }: { lugarId: string; lugarNombre: string; slug: string; verificado: boolean }) {
  const rol = await obtenerMiRolEnLugar(lugarId);
  if (rol) return <AccesoResponsable slug={slug} />;
  // Ya verificado por otra persona: la insignia alcanza, las disputas van por Contacto.
  if (verificado) return null;
  const estado = await obtenerEstadoReclamo(lugarId);
  return <BotonReclamo key={lugarId} lugarId={lugarId} lugarNombre={lugarNombre} estado={estado} />;
}
