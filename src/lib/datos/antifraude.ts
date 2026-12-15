// Cola de revisión de votos (solo admin): votos de una alerta con sus señales y lotes de anulación.
// Todo con la sesión del admin: las funciones de la base vuelven a exigir es_admin().

import "server-only";
import { clienteAdmin } from "@/lib/datos/admin";
import type { LoteAnulacion, Senal, VotoSospechoso } from "@/lib/tipos";

const SENALES: readonly Senal[] = ["cuenta_nueva", "voto_inmediato", "ip_compartida", "ritmo_rapido", "solo_este_lugar", "con_cupon"];
const esSenal = (s: string): s is Senal => (SENALES as readonly string[]).includes(s);

type FilaVoto = {
  voto_id: string;
  alias: string;
  puntos: number;
  senales: string[] | null;
  votado_en: string;
  anulado: boolean;
  anulacion_id: string | null;
  lugar_id: string;
  categoria_id: string;
  edad_cuenta_horas: number;
  sugerido: boolean;
};

/**
 * Votos que abarca una alerta (hasta 200), los de más puntos primero, con alias "Cuenta N" y señales.
 * Agrega la señal informativa "con_cupon" si el lugar tenía un cupón vigente cuando se votó.
 * null si no hay permiso o falla; [] si la alerta no abarca nada.
 */
export async function obtenerVotosDeAlerta(alertaId: string): Promise<VotoSospechoso[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("obtener_votos_alerta", { p_alerta: alertaId });
  if (error) {
    console.error("[datos/antifraude] obtener_votos_alerta:", error.code, error.message);
    return null;
  }
  const filas = data as FilaVoto[];

  // Señal informativa: ¿había un cupón (en cualquier estado) vigente en el lugar al momento del voto?
  const lugarIds = [...new Set(filas.map((f) => f.lugar_id))];
  const cupones: { lugar_id: string; desde: string; hasta: string }[] = [];
  if (lugarIds.length > 0) {
    const { data: filasCupon, error: errorCupon } = await supabase
      .from("cupones")
      .select("lugar_id, desde, hasta")
      .in("lugar_id", lugarIds)
      .neq("estado", "borrador");
    // 42P01/PGRST205: la migración 22 todavía no está aplicada. No es un problema.
    if (errorCupon && errorCupon.code !== "PGRST205" && errorCupon.code !== "42P01") {
      console.error("[datos/antifraude] cupones:", errorCupon.code, errorCupon.message);
    }
    cupones.push(...((filasCupon ?? []) as { lugar_id: string; desde: string; hasta: string }[]));
  }

  return filas.map((f) => {
    const senales = (f.senales ?? []).filter(esSenal);
    const t = Date.parse(f.votado_en);
    if (cupones.some((c) => c.lugar_id === f.lugar_id && Date.parse(c.desde) <= t && t < Date.parse(c.hasta))) senales.push("con_cupon");
    return {
      votoId: f.voto_id,
      alias: f.alias,
      puntos: f.puntos,
      senales,
      votadoEn: f.votado_en,
      anulado: f.anulado,
      anulacionId: f.anulacion_id,
      lugarId: f.lugar_id,
      categoriaId: f.categoria_id,
      edadCuentaHoras: f.edad_cuenta_horas,
      sugerido: f.sugerido,
    };
  });
}

/** Lotes de anulación, los más nuevos primero (hasta 100). null si no hay permiso o falla. */
export async function obtenerLotesAnulacion(): Promise<LoteAnulacion[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("anulaciones_votos")
    .select("id, alerta_id, motivo, cantidad, creado_por, creado_en, revertida_en")
    .order("creado_en", { ascending: false })
    .limit(100);
  if (error) {
    // Sin la migración 21 no hay lotes: no es una falla.
    if (error.code !== "PGRST205" && error.code !== "42P01") console.error("[datos/antifraude] lotes:", error.code, error.message);
    return error.code === "PGRST205" || error.code === "42P01" ? [] : null;
  }
  type Fila = { id: string; alerta_id: string | null; motivo: string; cantidad: number; creado_por: string | null; creado_en: string; revertida_en: string | null };
  const filas = data as Fila[];
  if (filas.length === 0) return [];

  const ids = filas.map((f) => f.id);
  const actores = [...new Set(filas.flatMap((f) => (f.creado_por ? [f.creado_por] : [])))];
  const [{ data: vigentes }, { data: perfiles }] = await Promise.all([
    supabase.from("votos").select("anulacion_id").eq("anulado", true).in("anulacion_id", ids).limit(20_000),
    actores.length > 0 ? supabase.from("perfiles").select("id, nombre").in("id", actores) : Promise.resolve({ data: [] }),
  ]);

  const anulados = new Map<string, number>();
  for (const v of (vigentes ?? []) as { anulacion_id: string }[]) anulados.set(v.anulacion_id, (anulados.get(v.anulacion_id) ?? 0) + 1);
  const nombres = new Map(((perfiles ?? []) as { id: string; nombre: string | null }[]).map((p) => [p.id, p.nombre]));

  return filas.map((f) => ({
    id: f.id,
    alertaId: f.alerta_id,
    motivo: f.motivo,
    cantidad: f.cantidad,
    anuladosVigentes: anulados.get(f.id) ?? 0,
    creadoEn: f.creado_en,
    creadoPorNombre: f.creado_por ? (nombres.get(f.creado_por) ?? null) : null,
    revertidaEn: f.revertida_en,
  }));
}

export type ResumenFase3 = {
  alertasAbiertas: number;
  votosAnuladosRevertibles: number;
  lotesVigentes: number;
  cuponesActivos: number;
  /** true mientras cupones_activos = false (lo normal hasta Vercel Pro y la revisión legal). */
  cuponesApagados: boolean;
};

/** Contadores del panel (resumen_admin_fase3). null si no hay permiso o la migración 21 no está aplicada. */
export async function obtenerResumenFase3(): Promise<ResumenFase3 | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("resumen_admin_fase3");
  if (error) {
    if (error.code !== "PGRST202" && error.code !== "42883") console.error("[datos/antifraude] resumen_admin_fase3:", error.code, error.message);
    return null;
  }
  const r = data as {
    alertas_abiertas?: number;
    votos_anulados_revertibles?: number;
    lotes_vigentes?: number;
    cupones_activos?: number;
    cupones_apagados?: boolean;
  };
  return {
    alertasAbiertas: r.alertas_abiertas ?? 0,
    votosAnuladosRevertibles: r.votos_anulados_revertibles ?? 0,
    lotesVigentes: r.lotes_vigentes ?? 0,
    cuponesActivos: r.cupones_activos ?? 0,
    cuponesApagados: r.cupones_apagados ?? true,
  };
}
