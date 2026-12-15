import type { EstadoCupon } from "@/lib/tipos";

export const TEXTO_CUPONES_APAGADOS = "Cupones apagados: no se muestran ni se entregan hasta activar (requiere Vercel Pro y revisión legal)";

export const ESTADOS_CUPON: Record<EstadoCupon, { texto: string; tono: "neutro" | "isla" | "aviso" | "rio" }> = {
  borrador: { texto: "Borrador", tono: "neutro" },
  activo: { texto: "Activo", tono: "isla" },
  pausado: { texto: "Pausado", tono: "aviso" },
  finalizado: { texto: "Finalizado", tono: "neutro" },
};

/** Estados a los que se puede pasar desde cada uno. */
export const TRANSICIONES: Record<EstadoCupon, ("activo" | "pausado" | "finalizado")[]> = {
  borrador: ["activo", "finalizado"],
  activo: ["pausado", "finalizado"],
  pausado: ["activo", "finalizado"],
  finalizado: [],
};
