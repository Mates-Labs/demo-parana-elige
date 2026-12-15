"use client";

// "Quiero ir": estado de guardados de la persona logueada.
// - La lista vive en SesionProvider (una sola fuente de verdad, leída con el cliente de navegador).
// - `alternar` es optimista: marca al instante, llama a la acción del servidor y, si falla, vuelve atrás
//   y deja el mensaje en `error`. Un lugar con cambio en curso ignora toques repetidos.
// - Sin sesión (o sin Términos) no cambia nada: devuelve el código para que el componente llame a
//   `pedirIngreso` / `pedirConsentimiento` de useParticipacion().

import { useCallback, useMemo, useRef, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { alternarGuardado } from "@/lib/acciones/guardados";

const SIN_GUARDADOS: ReadonlySet<string> = new Set();

export type ResultadoAlternar =
  | { ok: true; guardado: boolean; mensaje: string }
  | { ok: false; codigo: "sin_sesion" | "sin_consentimiento" | "baneado" | "ocupado" | "limite" | "no_disponible" | "error"; mensaje: string };

export type GuardadosApi = {
  /** Ya se leyó la lista (o no hay sesión que leer). Antes, `estaGuardado` es false para todo. */
  listo: boolean;
  /** Hay sesión y la función de guardados existe en la base. */
  disponible: boolean;
  guardados: ReadonlySet<string>;
  estaGuardado: (lugarId: string) => boolean;
  /** Ids con un cambio en curso (para deshabilitar o animar el botón). */
  pendientes: ReadonlySet<string>;
  alternar: (lugarId: string) => Promise<ResultadoAlternar>;
  /** Último mensaje de error, listo para mostrar. */
  error: string | null;
  limpiarError: () => void;
};

export function useGuardados(): GuardadosApi {
  const { sesion, guardados, guardadosDisponibles, fijarGuardadoLocal } = useSesion();
  const [pendientes, setPendientes] = useState<ReadonlySet<string>>(SIN_GUARDADOS);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(new Set<string>());

  const lista = guardados ?? SIN_GUARDADOS;
  const estaGuardado = useCallback((lugarId: string) => lista.has(lugarId), [lista]);

  const marcarPendiente = useCallback((lugarId: string, activo: boolean) => {
    if (activo) enCurso.current.add(lugarId);
    else enCurso.current.delete(lugarId);
    setPendientes(new Set(enCurso.current));
  }, []);

  const alternar = useCallback<GuardadosApi["alternar"]>(
    async (lugarId) => {
      const actual = sesion;
      if (!actual) return { ok: false, codigo: "sin_sesion", mensaje: "Iniciá sesión para guardar lugares." };
      if (actual.baneado) return { ok: false, codigo: "baneado", mensaje: "Tu cuenta está suspendida y no puede guardar lugares." };
      if (!actual.consentimiento) return { ok: false, codigo: "sin_consentimiento", mensaje: "Antes de seguir, aceptá los Términos." };
      if (enCurso.current.has(lugarId)) return { ok: false, codigo: "ocupado", mensaje: "Estamos guardando el cambio anterior." };

      const antes = lista.has(lugarId);
      const deseado = !antes;
      setError(null);
      marcarPendiente(lugarId, true);
      fijarGuardadoLocal(lugarId, deseado);
      try {
        const r = await alternarGuardado(lugarId, deseado);
        if (r.ok) {
          fijarGuardadoLocal(lugarId, r.datos.guardado);
          return { ok: true, guardado: r.datos.guardado, mensaje: r.mensaje };
        }
        fijarGuardadoLocal(lugarId, antes);
        setError(r.mensaje);
        const codigo = r.codigo === "sin_sesion" || r.codigo === "sin_consentimiento" || r.codigo === "baneado" || r.codigo === "limite" ? r.codigo : r.codigo === "sin_configurar" ? "no_disponible" : "error";
        return { ok: false, codigo, mensaje: r.mensaje };
      } catch {
        // La acción nunca debería lanzar, pero la red del navegador sí puede cortarse.
        fijarGuardadoLocal(lugarId, antes);
        const mensaje = "No pudimos actualizar tus guardados. Revisá tu conexión y probá de nuevo.";
        setError(mensaje);
        return { ok: false, codigo: "error", mensaje };
      } finally {
        marcarPendiente(lugarId, false);
      }
    },
    [sesion, lista, fijarGuardadoLocal, marcarPendiente],
  );

  const limpiarError = useCallback(() => setError(null), []);

  return useMemo(
    () => ({
      listo: !sesion || guardados !== null,
      disponible: Boolean(sesion) && guardadosDisponibles,
      guardados: lista,
      estaGuardado,
      pendientes,
      alternar,
      error,
      limpiarError,
    }),
    [sesion, guardados, guardadosDisponibles, lista, estaGuardado, pendientes, alternar, error, limpiarError],
  );
}
