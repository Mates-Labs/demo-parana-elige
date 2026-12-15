"use client";

// Sesión de la persona en el navegador: quién es, si aceptó los Términos, en qué
// lugar votó en cada categoría y los ajustes de conteo hasta que la caché del
// servidor se ponga al día. La única fuente de verdad es Supabase: acá solo se
// lee con la sesión de la persona (la RLS limita perfiles y votos a su dueño) y
// se actualiza al instante lo que la persona acaba de hacer.
//
// Se lee del navegador (y no en el servidor) a propósito: así las páginas
// públicas siguen sirviéndose desde caché aunque entre mucha gente.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { consentimientoVigente } from "@/lib/terminos";

export type Sesion = {
  id: string;
  nombre: string;
  email: string;
  avatarUrl: string | null;
  /** Aceptó los Términos vigentes y confirmó ser mayor de 18. */
  consentimiento: boolean;
  /** Cuenta suspendida: no puede votar. */
  baneado: boolean;
};

/** Cómo cambian los números de una categoría respecto de lo que trajo el servidor. */
export type AjusteConteo = {
  /** Conteos exactos devueltos por el servidor tras votar ({ lugarId: votos }), si los hubo. */
  conteos: Record<string, number> | null;
  /** Cambios locales pendientes de confirmar ({ lugarId: +1 | -1 }). */
  deltas: Record<string, number>;
};

type Api = {
  /** false hasta saber si hay sesión (evita parpadeos "Ingresar" → nombre). */
  listo: boolean;
  /** Supabase no está configurado: no hay sesión posible. */
  sinConfigurar: boolean;
  sesion: Sesion | null;
  /** false mientras se leen el perfil y los votos de la persona logueada. */
  perfilListo: boolean;
  /** categoriaId → lugarId votado. */
  votos: Record<string, string>;
  ajustes: Record<string, AjusteConteo>;
  /** Marca el voto al instante (antes de que responda el servidor). */
  aplicarVotoLocal: (categoriaId: string, lugarId: string) => { lugarAnteriorId: string | null };
  /** Deshace `aplicarVotoLocal` si el servidor rechazó el voto. */
  revertirVotoLocal: (categoriaId: string, lugarId: string, lugarAnteriorId: string | null) => void;
  /** El servidor confirmó el voto: fija los conteos exactos (si vinieron). */
  confirmarVoto: (categoriaId: string, conteos: Record<string, number> | null) => void;
  marcarConsentimiento: () => void;
  cerrarSesion: () => Promise<void>;
  /** ids de lugares guardados ("Quiero ir"). null mientras se leen o sin sesión. */
  guardados: ReadonlySet<string> | null;
  /** false si la tabla de guardados todavía no existe en la base (migración sin aplicar). */
  guardadosDisponibles: boolean;
  /** Marca o desmarca un guardado al instante. Lo usa `useGuardados`. */
  fijarGuardadoLocal: (lugarId: string, guardado: boolean) => void;
};

const Contexto = createContext<Api | null>(null);

export function useSesion(): Api {
  const api = useContext(Contexto);
  if (!api) throw new Error("useSesion tiene que usarse dentro de <SesionProvider>");
  return api;
}

type FilaPerfil = {
  nombre: string | null;
  avatar_url: string | null;
  terminos_aceptados_en: string | null;
  terminos_version: string | null;
  mayor_18_confirmado_en: string | null;
  baneado_en: string | null;
};

type Identidad = { id: string; email: string; nombre: string; avatarUrl: string | null };
type PerfilLocal = Pick<Sesion, "consentimiento" | "baneado" | "nombre" | "avatarUrl">;

/** Lo que se sabe de la persona logueada. `id` evita mezclar datos de dos cuentas. */
type DatosUsuario = {
  id: string;
  perfil: PerfilLocal;
  votos: Record<string, string>;
  ajustes: Record<string, AjusteConteo>;
  /** null = todavía no se leyó. */
  guardados: ReadonlySet<string> | null;
  guardadosDisponibles: boolean;
};

const SIN_VOTOS: Record<string, string> = {};
const SIN_AJUSTES: Record<string, AjusteConteo> = {};

export function SesionProvider({ children }: { children: ReactNode }) {
  const configurado = supabaseConfigurado();
  const [listo, setListo] = useState(!configurado);
  const [identidad, setIdentidad] = useState<Identidad | null>(null);
  const [datos, setDatos] = useState<DatosUsuario | null>(null);

  // 1) Quién está logueado (cookie de sesión) y cambios de sesión (login, logout, otra pestaña).
  useEffect(() => {
    if (!configurado) return;
    const supabase = crearClienteNavegador();
    let activo = true;

    const desdeSesion = (usuario: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null): Identidad | null => {
      if (!usuario) return null;
      const meta = usuario.user_metadata ?? {};
      const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
      const email = usuario.email ?? "";
      return {
        id: usuario.id,
        email,
        nombre: texto(meta.full_name) ?? texto(meta.name) ?? (email.split("@")[0] || "Vecino/a"),
        avatarUrl: texto(meta.avatar_url) ?? texto(meta.picture),
      };
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (!activo) return;
      setIdentidad(desdeSesion(data.session?.user ?? null));
      setListo(true);
    });

    const { data: suscripcion } = supabase.auth.onAuthStateChange((_evento, sesionNueva) => {
      if (!activo) return;
      setIdentidad((previa) => {
        const nueva = desdeSesion(sesionNueva?.user ?? null);
        return previa?.id === nueva?.id ? previa : nueva;
      });
    });
    return () => {
      activo = false;
      suscripcion.subscription.unsubscribe();
    };
  }, [configurado]);

  // 2) Perfil (consentimiento, baneo) y votos de la temporada activa de esa persona.
  const idUsuario = identidad?.id ?? null;
  useEffect(() => {
    if (!idUsuario) return;
    let activo = true;
    const supabase = crearClienteNavegador();

    void (async () => {
      const { data: filaPerfil, error: errorPerfil } = await supabase
        .from("perfiles")
        .select("nombre, avatar_url, terminos_aceptados_en, terminos_version, mayor_18_confirmado_en, baneado_en")
        .eq("id", idUsuario)
        .maybeSingle();
      if (!activo) return;
      if (errorPerfil) console.error("[sesion] No se pudo leer el perfil:", errorPerfil.message);
      const p = filaPerfil as FilaPerfil | null;
      setDatos({
        id: idUsuario,
        perfil: {
          consentimiento: p ? consentimientoVigente(p) : false,
          baneado: Boolean(p?.baneado_en),
          nombre: p?.nombre?.trim() || "",
          avatarUrl: p?.avatar_url ?? null,
        },
        votos: {},
        ajustes: {},
        guardados: null,
        guardadosDisponibles: true,
      });

      // "Quiero ir": la RLS deja leer solo lo propio. Sin la migración 19 la tabla no existe.
      void supabase
        .from("guardados")
        .select("lugar_id")
        .limit(200)
        .then(({ data: filasGuardados, error: errorGuardados }) => {
          if (!activo) return;
          if (errorGuardados) {
            const sinTabla = errorGuardados.code === "PGRST205" || errorGuardados.code === "42P01";
            if (!sinTabla) console.error("[sesion] No se pudieron leer los guardados:", errorGuardados.message);
            setDatos((d) => (d && d.id === idUsuario ? { ...d, guardados: new Set(), guardadosDisponibles: !sinTabla ? d.guardadosDisponibles : false } : d));
            return;
          }
          const ids = (filasGuardados as { lugar_id: string }[]).map((f) => f.lugar_id);
          // Lo tocado mientras cargaba (optimista) gana sobre lo leído.
          setDatos((d) => (d && d.id === idUsuario ? { ...d, guardados: new Set([...ids, ...(d.guardados ?? [])]) } : d));
        });

      const { data: temporada } = await supabase.from("temporadas").select("id").eq("activa", true).maybeSingle();
      if (!activo || !temporada) return;
      const { data: filasVotos, error: errorVotos } = await supabase
        .from("votos")
        .select("categoria_id, lugar_id")
        .eq("usuario_id", idUsuario)
        .eq("temporada_id", (temporada as { id: string }).id)
        .eq("anulado", false);
      if (!activo) return;
      if (errorVotos) {
        console.error("[sesion] No se pudieron leer los votos:", errorVotos.message);
        return;
      }
      const mapa = Object.fromEntries((filasVotos as { categoria_id: string; lugar_id: string }[]).map((f) => [f.categoria_id, f.lugar_id]));
      setDatos((d) => (d && d.id === idUsuario ? { ...d, votos: { ...mapa, ...d.votos } } : d));
    })();

    return () => {
      activo = false;
    };
  }, [idUsuario]);

  const vigente = datos && datos.id === idUsuario ? datos : null;
  const perfil = vigente?.perfil ?? null;
  const votos = vigente?.votos ?? SIN_VOTOS;
  const ajustes = vigente?.ajustes ?? SIN_AJUSTES;
  const guardados = vigente?.guardados ?? null;
  const guardadosDisponibles = vigente?.guardadosDisponibles ?? true;

  const sesion = useMemo<Sesion | null>(() => {
    if (!identidad) return null;
    return {
      id: identidad.id,
      email: identidad.email,
      nombre: perfil?.nombre || identidad.nombre,
      avatarUrl: perfil?.avatarUrl ?? identidad.avatarUrl,
      // Mientras no llega el perfil, se asume sin consentimiento: el servidor es el que manda.
      consentimiento: perfil?.consentimiento ?? false,
      baneado: perfil?.baneado ?? false,
    };
  }, [identidad, perfil]);

  const actualizar = useCallback(
    (cambiar: (d: DatosUsuario) => DatosUsuario) => {
      setDatos((d) => (d && d.id === idUsuario ? cambiar(d) : d));
    },
    [idUsuario],
  );

  const aplicarVotoLocal = useCallback<Api["aplicarVotoLocal"]>(
    (categoriaId, lugarId) => {
      const lugarAnteriorId = votos[categoriaId] ?? null;
      actualizar((d) => {
        const actual = d.ajustes[categoriaId] ?? { conteos: null, deltas: {} };
        const deltas = { ...actual.deltas, [lugarId]: (actual.deltas[lugarId] ?? 0) + 1 };
        if (lugarAnteriorId) deltas[lugarAnteriorId] = (deltas[lugarAnteriorId] ?? 0) - 1;
        return { ...d, votos: { ...d.votos, [categoriaId]: lugarId }, ajustes: { ...d.ajustes, [categoriaId]: { ...actual, deltas } } };
      });
      return { lugarAnteriorId };
    },
    [votos, actualizar],
  );

  const revertirVotoLocal = useCallback<Api["revertirVotoLocal"]>(
    (categoriaId, lugarId, lugarAnteriorId) => {
      actualizar((d) => {
        const votosNuevos = { ...d.votos };
        if (lugarAnteriorId) votosNuevos[categoriaId] = lugarAnteriorId;
        else delete votosNuevos[categoriaId];
        const actual = d.ajustes[categoriaId];
        if (!actual) return { ...d, votos: votosNuevos };
        const deltas = { ...actual.deltas, [lugarId]: (actual.deltas[lugarId] ?? 0) - 1 };
        if (lugarAnteriorId) deltas[lugarAnteriorId] = (deltas[lugarAnteriorId] ?? 0) + 1;
        return { ...d, votos: votosNuevos, ajustes: { ...d.ajustes, [categoriaId]: { ...actual, deltas } } };
      });
    },
    [actualizar],
  );

  const confirmarVoto = useCallback<Api["confirmarVoto"]>(
    (categoriaId, conteos) => {
      if (!conteos) return; // Sin números exactos se queda el ajuste local.
      actualizar((d) => ({ ...d, ajustes: { ...d.ajustes, [categoriaId]: { conteos, deltas: {} } } }));
    },
    [actualizar],
  );

  const fijarGuardadoLocal = useCallback<Api["fijarGuardadoLocal"]>(
    (lugarId, guardado) => {
      actualizar((d) => {
        const siguiente = new Set(d.guardados ?? []);
        if (guardado) siguiente.add(lugarId);
        else siguiente.delete(lugarId);
        return { ...d, guardados: siguiente };
      });
    },
    [actualizar],
  );

  const marcarConsentimiento = useCallback(() => {
    actualizar((d) => ({ ...d, perfil: { ...d.perfil, consentimiento: true } }));
  }, [actualizar]);

  const cerrarSesion = useCallback(async () => {
    if (configurado) {
      const { error } = await crearClienteNavegador().auth.signOut();
      if (error) console.error("[sesion] Error al cerrar sesión:", error.message);
    }
    setIdentidad(null);
  }, [configurado]);

  const perfilListo = !identidad || perfil !== null;

  const api = useMemo<Api>(
    () => ({
      listo,
      sinConfigurar: !configurado,
      sesion,
      perfilListo,
      votos,
      ajustes,
      aplicarVotoLocal,
      revertirVotoLocal,
      confirmarVoto,
      marcarConsentimiento,
      cerrarSesion,
      guardados,
      guardadosDisponibles,
      fijarGuardadoLocal,
    }),
    [
      listo,
      configurado,
      sesion,
      perfilListo,
      votos,
      ajustes,
      aplicarVotoLocal,
      revertirVotoLocal,
      confirmarVoto,
      marcarConsentimiento,
      cerrarSesion,
      guardados,
      guardadosDisponibles,
      fijarGuardadoLocal,
    ],
  );

  return <Contexto.Provider value={api}>{children}</Contexto.Provider>;
}
