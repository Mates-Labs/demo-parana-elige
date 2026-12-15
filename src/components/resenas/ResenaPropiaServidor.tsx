// Lee con la sesión (cookies): va dentro de <Suspense>.

import { obtenerMiRolEnLugar } from "@/lib/datos/reclamos";
import { obtenerMiResena } from "@/lib/datos/resenas";
import { FormularioResena } from "./FormularioResena";

export async function ResenaPropiaServidor({ lugarId, lugarNombre, cantidad }: { lugarId: string; lugarNombre: string; cantidad: number }) {
  const [miResena, rol] = await Promise.all([obtenerMiResena(lugarId), obtenerMiRolEnLugar(lugarId)]);
  return <FormularioResena key={lugarId} lugarId={lugarId} lugarNombre={lugarNombre} miResena={miResena} esResponsable={rol !== null} cantidad={cantidad} />;
}
