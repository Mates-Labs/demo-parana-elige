// Registro en auditoría desde las Server Actions del panel.
// auditar() de la base solo se puede ejecutar con la clave secreta (service_role), así que
// se llama desde el servidor indicando quién fue el actor. Los cambios de estado de lugares,
// fotos y reseñas ya los registra un trigger de la base: acá van el resto de las acciones.
// Si el registro falla no se deshace la acción (ya se hizo): se deja el error en el log.

import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export async function auditar(
  actorId: string,
  accion: string,
  entidad: string,
  entidadId: string | null,
  detalle: Record<string, unknown> = {},
): Promise<void> {
  try {
    const { error } = await crearClienteAdmin().rpc("auditar", {
      p_accion: accion,
      p_entidad: entidad,
      p_entidad_id: entidadId,
      p_detalle: detalle,
      p_actor: actorId,
    });
    if (error) console.error(`[auditoria] No se pudo registrar ${accion}:`, error.message);
  } catch (e) {
    console.error(`[auditoria] No se pudo registrar ${accion}:`, e instanceof Error ? e.message : e);
  }
}
