// "Quiero ir" de la persona logueada (solo lugares publicados). Depende de cookies: va dentro de <Suspense>.

import "server-only";
import { obtenerUsuarioActual } from "@/lib/auth";
import { uno } from "@/lib/datos/mapeos";
import { compactar, type TramoCompacto } from "@/lib/horarios";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Guardado = {
  lugarId: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  horarios: TramoCompacto[];
  guardadoEn: string;
};

type LugarGuardado = {
  id: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  horarios_lugar: { dia: number; abre: string; cierra: string }[] | null;
};

/** Más nuevos primero. Sin sesión (o sin la migración 19) devuelve []. */
export async function obtenerMisGuardados(): Promise<Guardado[]> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return [];
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("guardados")
    .select("creado_en, lugares!inner (id, slug, nombre, barrio, estado, horarios_lugar (dia, abre, cierra))")
    .eq("usuario_id", usuario.id)
    .eq("lugares.estado", "aprobado")
    .order("creado_en", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[datos/guardados]:", error.code, error.message);
    return [];
  }
  return (data as unknown as { creado_en: string; lugares: LugarGuardado | LugarGuardado[] }[]).flatMap((f) => {
    const l = uno(f.lugares);
    return l
      ? [{ lugarId: l.id, slug: l.slug, nombre: l.nombre, barrio: l.barrio, horarios: compactar(l.horarios_lugar ?? []), guardadoEn: f.creado_en }]
      : [];
  });
}
