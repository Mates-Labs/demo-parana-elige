// Resumen de "qué se borra" para el modal de baja. Depende de la sesión (cookies):
// va dentro de <Suspense>. Cuenta solo lo propio, con la sesión y la RLS.

import "server-only";
import { obtenerUsuarioActual } from "@/lib/auth";
import { esSesionReciente, type ResumenEliminacion } from "@/lib/cuenta";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** null sin sesión o si no se pudo contar (la UI muestra el texto genérico, sin números). */
export async function obtenerResumenEliminacion(): Promise<ResumenEliminacion | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const contar = (tabla: string, columna: string) => supabase.from(tabla).select("*", { count: "exact", head: true }).eq(columna, usuario.id);

  const respuestas = await Promise.all([
    contar("votos", "usuario_id"),
    contar("resenas", "usuario_id"),
    contar("fotos", "subida_por").eq("estado", "aprobado"),
    contar("fotos", "subida_por").neq("estado", "aprobado"),
    contar("lugares", "propuesto_por").eq("estado", "pendiente"),
    contar("lugares", "propuesto_por").neq("estado", "pendiente"),
    contar("solicitudes_lugar", "usuario_id"),
    contar("lugar_responsables", "usuario_id"),
    contar("reportes", "usuario_id"),
  ]);
  const conError = respuestas.find((r) => r.error);
  if (conError) {
    console.error("[datos/cuenta] No se pudo armar el resumen:", conError.error?.message);
    return null;
  }
  const [votos, resenas, fotosAprobadas, fotosSinAprobar, propuestasPendientes, propuestasRevisadas, solicitudes, lugaresResponsable, denuncias] =
    respuestas.map((r) => r.count ?? 0);

  // Aparte: sin la migración 19 la tabla no existe y eso no tiene que tapar el resto del resumen.
  const { count: guardados } = await contar("guardados", "usuario_id");

  const { data: claims } = await supabase.auth.getClaims();
  return {
    votos,
    resenas,
    fotosAprobadas,
    fotosSinAprobar,
    propuestasPendientes,
    propuestasRevisadas,
    solicitudes,
    lugaresResponsable,
    denuncias,
    guardados: guardados ?? 0,
    bloqueo: usuario.esAdmin ? "es_admin" : usuario.baneado ? "cuenta_suspendida" : null,
    sesionReciente: esSesionReciente(claims?.claims?.amr, null),
  };
}
