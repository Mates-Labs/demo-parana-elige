// Lecturas del panel admin (NO cacheadas, con la sesión del admin: la RLS
// vuelve a chequear es_admin() en la base). Usarlas dentro de <Suspense> en
// páginas bajo /admin (el layout ya exige admin). Si quien llama no es admin,
// devuelven null.

import "server-only";
import { obtenerUsuarioActual } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { correoActivo } from "@/lib/correo/proveedor";
import { normalizarHorarios } from "@/lib/validacion/reclamo";
import { BUCKET_FOTOS_PENDIENTES, uno, urlFotoPublica } from "@/lib/datos/mapeos";
import type { EstadoAlerta, EstadoModeracion, HorarioTramo, Temporada, TipoAlerta } from "@/lib/tipos";

export async function clienteAdmin() {
  const usuario = await obtenerUsuarioActual();
  if (!usuario?.esAdmin) return null;
  return crearClienteServidor();
}

export type ClienteAdminSesion = NonNullable<Awaited<ReturnType<typeof clienteAdmin>>>;
type Cliente = ClienteAdminSesion;

export async function firmarPendientes(supabase: Cliente, rutas: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  if (rutas.length === 0) return mapa;
  const { data } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).createSignedUrls(rutas, 3600);
  for (const u of data ?? []) if (u.path && u.signedUrl) mapa.set(u.path, u.signedUrl);
  return mapa;
}

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------
export type ResumenAdmin = {
  temporada_id: string | null;
  votos_temporada: number;
  votos_anulados: number;
  votos_ultimas_24h: number;
  personas_votaron: number;
  personas_registradas: number;
  lugares_aprobados: number;
  lugares_pendientes: number;
  categorias_pendientes: number;
  fotos_pendientes: number;
  alertas_abiertas: number;
  resenas_pendientes: number;
  reportes_abiertos: number;
  solicitudes_pendientes: number;
  /** Errores de la app sin revisar en las últimas 24 h (resumen_admin_fase2, migración 13). */
  errores_nuevos: number;
  /** Ediciones de horarios y contacto pendientes de responsables verificados (resumen_admin_fase2, migración 16). */
  ediciones_pendientes: number;
  /** Reclamos de lugar pendientes (ya cuentan dentro de solicitudes_pendientes). */
  reclamos_pendientes: number;
  /** Avisos por correo que no se pudieron enviar (resumen_admin_fase2, migración 20). */
  avisos_fallidos: number;
  /** false: no hay proveedor de correo configurado, los avisos no salen. */
  correo_activo: boolean;
};

export async function obtenerResumenAdmin(): Promise<ResumenAdmin | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("resumen_admin");
  if (error) {
    console.error("[datos/admin] resumen:", error.message);
    return null;
  }
  // resumen_admin_fase2 suma los contadores de la fase 2; si todavía no está aplicada, esos quedan en 0.
  const { data: fase2, error: errorFase2 } = await supabase.rpc("resumen_admin_fase2");
  if (errorFase2) console.warn("[datos/admin] resumen_admin_fase2:", errorFase2.message);
  const r = { ...(data as Partial<ResumenAdmin>), ...((fase2 as Partial<ResumenAdmin> | null) ?? {}) };
  // Si la base todavía no tiene la migración 8, los contadores nuevos faltan: se muestran en 0.
  return {
    temporada_id: r.temporada_id ?? null,
    votos_temporada: r.votos_temporada ?? 0,
    votos_anulados: r.votos_anulados ?? 0,
    votos_ultimas_24h: r.votos_ultimas_24h ?? 0,
    personas_votaron: r.personas_votaron ?? 0,
    personas_registradas: r.personas_registradas ?? 0,
    lugares_aprobados: r.lugares_aprobados ?? 0,
    lugares_pendientes: r.lugares_pendientes ?? 0,
    categorias_pendientes: r.categorias_pendientes ?? 0,
    fotos_pendientes: r.fotos_pendientes ?? 0,
    alertas_abiertas: r.alertas_abiertas ?? 0,
    resenas_pendientes: r.resenas_pendientes ?? 0,
    reportes_abiertos: r.reportes_abiertos ?? 0,
    solicitudes_pendientes: r.solicitudes_pendientes ?? 0,
    errores_nuevos: r.errores_nuevos ?? 0,
    ediciones_pendientes: r.ediciones_pendientes ?? 0,
    reclamos_pendientes: r.reclamos_pendientes ?? 0,
    avisos_fallidos: r.avisos_fallidos ?? 0,
    correo_activo: correoActivo(),
  };
}

export type UsoAlmacenamiento = {
  storageBytes: number;
  dbBytes: number;
  storageLimiteBytes: number;
  dbLimiteBytes: number;
  avisoStorageBytes: number;
  porBucket: { bucket: string; bytes: number; archivos: number }[];
};

/** Uso de Storage y de la base (RPC uso_almacenamiento, migración 11). null si falta la migración o falla. */
export async function obtenerUsoAlmacenamiento(): Promise<UsoAlmacenamiento | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("uso_almacenamiento");
  if (error || !data) {
    console.error("[datos/admin] uso de almacenamiento:", error?.message);
    return null;
  }
  const d = data as {
    storage_bytes?: number;
    db_bytes?: number;
    storage_limite_bytes?: number;
    db_limite_bytes?: number;
    aviso_storage_bytes?: number;
    por_bucket?: Record<string, { bytes?: number; archivos?: number }>;
  };
  return {
    storageBytes: Number(d.storage_bytes ?? 0),
    dbBytes: Number(d.db_bytes ?? 0),
    storageLimiteBytes: Number(d.storage_limite_bytes ?? 1073741824),
    dbLimiteBytes: Number(d.db_limite_bytes ?? 536870912),
    avisoStorageBytes: Number(d.aviso_storage_bytes ?? 734003200),
    porBucket: Object.entries(d.por_bucket ?? {}).map(([bucket, v]) => ({ bucket, bytes: Number(v.bytes ?? 0), archivos: Number(v.archivos ?? 0) })),
  };
}

/** Cantidad de lugares marcados como ejemplo (consulta liviana, sin traer filas). */
export async function contarLugaresEjemplo(): Promise<number> {
  const supabase = await clienteAdmin();
  if (!supabase) return 0;
  const { count, error } = await supabase.from("lugares").select("id", { count: "exact", head: true }).eq("es_ejemplo", true);
  if (error) {
    console.error("[datos/admin] ejemplos:", error.message);
    return 0;
  }
  return count ?? 0;
}

// ---------------------------------------------------------------------------
// Lugares
// ---------------------------------------------------------------------------
export type LugarAdmin = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  direccion: string | null;
  barrio: string | null;
  lat: number | null;
  lng: number | null;
  whatsapp: string | null;
  instagram: string | null;
  rubro: string | null;
  telefono: string | null;
  web: string | null;
  horarioNota: string | null;
  /** Tramos cargados, ordenados por día y apertura. */
  horarios: HorarioTramo[];
  etiquetas: string[];
  origen: string;
  estado: EstadoModeracion;
  motivoRechazo: string | null;
  esEjemplo: boolean;
  creadoEn: string;
  propuestoPor: { id: string; nombre: string | null } | null;
  categorias: { id: string; slug: string; nombre: string; estado: EstadoModeracion }[];
  fotos: { id: string; url: string | null; estado: EstadoModeracion; esPortada: boolean }[];
};

type FilaLugarAdmin = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  direccion: string | null;
  barrio: string | null;
  lat: number | null;
  lng: number | null;
  whatsapp: string | null;
  instagram: string | null;
  rubro: string | null;
  telefono: string | null;
  web: string | null;
  horario_nota: string | null;
  horarios_lugar: { dia: number; abre: string; cierra: string }[] | null;
  etiquetas: string[] | null;
  origen: string;
  estado: EstadoModeracion;
  motivo_rechazo: string | null;
  es_ejemplo: boolean;
  creado_en: string;
  propuesto_por: string | null;
  perfiles: { id: string; nombre: string | null } | { id: string; nombre: string | null }[] | null;
  lugar_categorias: {
    estado: EstadoModeracion;
    categorias: { id: string; slug: string; nombre: string } | { id: string; slug: string; nombre: string }[] | null;
  }[] | null;
  fotos: { id: string; ruta: string; estado: EstadoModeracion; es_portada: boolean }[] | null;
};

const SELECT_LUGAR_ADMIN =
  "id, slug, nombre, descripcion, direccion, barrio, lat, lng, whatsapp, instagram, rubro, telefono, web, horario_nota, etiquetas, origen, estado, motivo_rechazo, es_ejemplo, creado_en, propuesto_por, perfiles!lugares_propuesto_por_fkey (id, nombre), lugar_categorias (estado, categorias (id, slug, nombre)), fotos (id, ruta, estado, es_portada), horarios_lugar (dia, abre, cierra)";

async function mapearLugares(supabase: Cliente, filas: FilaLugarAdmin[]): Promise<LugarAdmin[]> {
  const pendientes = filas.flatMap((f) => (f.fotos ?? []).filter((x) => x.estado !== "aprobado").map((x) => x.ruta));
  const firmadas = await firmarPendientes(supabase, pendientes);
  return filas.map((f) => ({
    id: f.id,
    slug: f.slug,
    nombre: f.nombre,
    descripcion: f.descripcion,
    direccion: f.direccion,
    barrio: f.barrio,
    lat: f.lat,
    lng: f.lng,
    whatsapp: f.whatsapp,
    instagram: f.instagram,
    rubro: f.rubro,
    telefono: f.telefono,
    web: f.web,
    horarioNota: f.horario_nota,
    horarios: normalizarHorarios(
      (f.horarios_lugar ?? []).map((t) => ({ dia: t.dia as HorarioTramo["dia"], abre: t.abre.slice(0, 5), cierra: t.cierra.slice(0, 5) })),
    ),
    etiquetas: f.etiquetas ?? [],
    origen: f.origen,
    estado: f.estado,
    motivoRechazo: f.motivo_rechazo,
    esEjemplo: f.es_ejemplo,
    creadoEn: f.creado_en,
    propuestoPor: uno(f.perfiles),
    categorias: (f.lugar_categorias ?? []).flatMap((lc) => {
      const c = uno(lc.categorias);
      return c ? [{ ...c, estado: lc.estado }] : [];
    }),
    fotos: (f.fotos ?? []).map((x) => ({
      id: x.id,
      url: x.estado === "aprobado" ? urlFotoPublica(x.ruta) : (firmadas.get(x.ruta) ?? null),
      estado: x.estado,
      esPortada: x.es_portada,
    })),
  }));
}

/** Lugares por estado (por defecto, los pendientes, del más viejo al más nuevo). */
export async function obtenerLugaresAdmin(opciones: {
  estado?: EstadoModeracion | "todos";
  busqueda?: string;
  limite?: number;
} = {}): Promise<LugarAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const estado = opciones.estado ?? "pendiente";
  let consulta = supabase
    .from("lugares")
    .select(SELECT_LUGAR_ADMIN)
    .order("creado_en", { ascending: estado === "pendiente" })
    .limit(Math.min(opciones.limite ?? 200, 500));
  if (estado !== "todos") consulta = consulta.eq("estado", estado);
  const busqueda = opciones.busqueda?.trim().slice(0, 60).replace(/[%,()]/g, "");
  if (busqueda) consulta = consulta.ilike("nombre", `%${busqueda}%`);
  const { data, error } = await consulta;
  if (error) {
    console.error("[datos/admin] lugares:", error.message);
    return null;
  }
  return mapearLugares(supabase, data as unknown as FilaLugarAdmin[]);
}

/** Un lugar cualquiera (cualquier estado) por id, para el formulario de edición. */
export async function obtenerLugarAdmin(id: string): Promise<LugarAdmin | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.from("lugares").select(SELECT_LUGAR_ADMIN).eq("id", id).maybeSingle();
  if (error || !data) return null;
  const [lugar] = await mapearLugares(supabase, [data as unknown as FilaLugarAdmin]);
  return lugar ?? null;
}

// ---------------------------------------------------------------------------
// Pedidos de sumar un lugar YA aprobado a otra categoría
// ---------------------------------------------------------------------------
export type CategoriaPendiente = {
  lugar: { id: string; slug: string; nombre: string; estado: EstadoModeracion };
  categoria: { id: string; slug: string; nombre: string };
  creadoEn: string;
};

export async function obtenerCategoriasPendientes(): Promise<CategoriaPendiente[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("lugar_categorias")
    .select("creado_en, lugares!inner (id, slug, nombre, estado), categorias (id, slug, nombre)")
    .eq("estado", "pendiente")
    .eq("lugares.estado", "aprobado")
    .order("creado_en");
  if (error) {
    console.error("[datos/admin] categorías pendientes:", error.message);
    return null;
  }
  type Fila = {
    creado_en: string;
    lugares: CategoriaPendiente["lugar"] | CategoriaPendiente["lugar"][];
    categorias: CategoriaPendiente["categoria"] | CategoriaPendiente["categoria"][] | null;
  };
  return (data as unknown as Fila[]).flatMap((f) => {
    const lugar = uno(f.lugares);
    const categoria = uno(f.categorias);
    return lugar && categoria ? [{ lugar, categoria, creadoEn: f.creado_en }] : [];
  });
}

// ---------------------------------------------------------------------------
// Fotos pendientes
// ---------------------------------------------------------------------------
export type FotoAdmin = {
  id: string;
  ruta: string;
  url: string | null;
  ancho: number | null;
  alto: number | null;
  pesoBytes: number | null;
  textoAlt: string | null;
  estado: EstadoModeracion;
  creadoEn: string;
  lugar: { id: string; slug: string; nombre: string; estado: EstadoModeracion } | null;
  subidaPor: { id: string; nombre: string | null } | null;
};

export async function obtenerFotosAdmin(estado: EstadoModeracion = "pendiente"): Promise<FotoAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("fotos")
    .select(
      "id, ruta, ancho, alto, peso_bytes, texto_alt, estado, creado_en, lugares (id, slug, nombre, estado), perfiles!fotos_subida_por_fkey (id, nombre)",
    )
    .eq("estado", estado)
    .order("creado_en", { ascending: estado === "pendiente" })
    .limit(200);
  if (error) {
    console.error("[datos/admin] fotos:", error.message);
    return null;
  }
  type Fila = {
    id: string;
    ruta: string;
    ancho: number | null;
    alto: number | null;
    peso_bytes: number | null;
    texto_alt: string | null;
    estado: EstadoModeracion;
    creado_en: string;
    lugares: FotoAdmin["lugar"] | NonNullable<FotoAdmin["lugar"]>[];
    perfiles: FotoAdmin["subidaPor"] | NonNullable<FotoAdmin["subidaPor"]>[];
  };
  const filas = data as unknown as Fila[];
  const firmadas = await firmarPendientes(
    supabase,
    filas.filter((f) => f.estado !== "aprobado").map((f) => f.ruta),
  );
  return filas.map((f) => ({
    id: f.id,
    ruta: f.ruta,
    url: f.estado === "aprobado" ? urlFotoPublica(f.ruta) : (firmadas.get(f.ruta) ?? null),
    ancho: f.ancho,
    alto: f.alto,
    pesoBytes: f.peso_bytes,
    textoAlt: f.texto_alt,
    estado: f.estado,
    creadoEn: f.creado_en,
    lugar: uno(f.lugares),
    subidaPor: uno(f.perfiles),
  }));
}

// ---------------------------------------------------------------------------
// Categorías (incluye las ocultas) y temporadas
// ---------------------------------------------------------------------------
export type CategoriaAdmin = {
  id: string;
  slug: string;
  nombre: string;
  titulo: string;
  descripcion: string | null;
  emoji: string | null;
  activa: boolean;
  destacada: boolean;
  esPortada: boolean;
  orden: number;
  imagenUrl: string | null;
  seccion: { id: string; slug: string; nombre: string } | null;
  totalVotos: number;
  totalLugares: number;
};

export async function obtenerCategoriasAdmin(): Promise<CategoriaAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const [{ data, error }, { data: temporada }] = await Promise.all([
    supabase
      .from("categorias")
      .select("id, slug, nombre, titulo, descripcion, emoji, activa, destacada, es_portada, orden, imagen_url, secciones (id, slug, nombre, orden)")
      .order("orden"),
    supabase.from("temporadas").select("id").eq("activa", true).maybeSingle(),
  ]);
  if (error) {
    console.error("[datos/admin] categorías:", error.message);
    return null;
  }
  const totales = new Map<string, { votos: number; lugares: number }>();
  if (temporada) {
    const { data: filas } = await supabase
      .from("ranking")
      .select("categoria_id, votos")
      .eq("temporada_id", (temporada as { id: string }).id);
    for (const f of (filas ?? []) as { categoria_id: string; votos: number }[]) {
      const t = totales.get(f.categoria_id) ?? { votos: 0, lugares: 0 };
      t.votos += f.votos;
      t.lugares += 1;
      totales.set(f.categoria_id, t);
    }
  }
  type Seccion = { id: string; slug: string; nombre: string; orden: number };
  type Fila = Omit<CategoriaAdmin, "esPortada" | "imagenUrl" | "seccion" | "totalVotos" | "totalLugares"> & {
    es_portada: boolean;
    imagen_url: string | null;
    secciones: Seccion | Seccion[] | null;
  };
  return (data as unknown as Fila[])
    .map((f) => ({ f, s: uno(f.secciones) }))
    .sort((a, b) => (a.s?.orden ?? 0) - (b.s?.orden ?? 0) || a.f.orden - b.f.orden)
    .map(({ f, s }) => ({
      id: f.id,
      slug: f.slug,
      nombre: f.nombre,
      titulo: f.titulo,
      descripcion: f.descripcion,
      emoji: f.emoji,
      activa: f.activa,
      destacada: f.destacada,
      esPortada: f.es_portada,
      orden: f.orden,
      imagenUrl: f.imagen_url,
      seccion: s ? { id: s.id, slug: s.slug, nombre: s.nombre } : null,
      totalVotos: totales.get(f.id)?.votos ?? 0,
      totalLugares: totales.get(f.id)?.lugares ?? 0,
    }));
}

export async function obtenerTemporadasAdmin(): Promise<Temporada[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("temporadas")
    .select("id, slug, nombre, inicia_en, termina_en, activa")
    .order("creado_en", { ascending: false });
  if (error) {
    console.error("[datos/admin] temporadas:", error.message);
    return null;
  }
  return data as Temporada[];
}

// ---------------------------------------------------------------------------
// Alertas de votos sospechosos
// ---------------------------------------------------------------------------
export type AlertaAdmin = {
  id: string;
  tipo: TipoAlerta;
  estado: EstadoAlerta;
  cantidad: number;
  ventanaDesde: string;
  ventanaHasta: string;
  detalle: Record<string, unknown>;
  nota: string | null;
  creadoEn: string;
  categoria: { slug: string; nombre: string } | null;
  lugar: { slug: string; nombre: string } | null;
  /** Primeros 8 caracteres del hash, solo para distinguir alertas (nunca la IP). */
  ipHashCorto: string | null;
};

const COLUMNAS_ALERTA =
  "id, tipo, estado, cantidad, ventana_desde, ventana_hasta, detalle, nota, creado_en, ip_hash, categorias (slug, nombre), lugares (slug, nombre)";

type RefAlerta = { slug: string; nombre: string };
type FilaAlerta = {
  id: string;
  tipo: AlertaAdmin["tipo"];
  estado: EstadoAlerta;
  cantidad: number;
  ventana_desde: string;
  ventana_hasta: string;
  detalle: Record<string, unknown> | null;
  nota: string | null;
  creado_en: string;
  ip_hash: string | null;
  categorias: RefAlerta | RefAlerta[] | null;
  lugares: RefAlerta | RefAlerta[] | null;
};

function aAlerta(f: FilaAlerta): AlertaAdmin {
  return {
    id: f.id,
    tipo: f.tipo,
    estado: f.estado,
    cantidad: f.cantidad,
    ventanaDesde: f.ventana_desde,
    ventanaHasta: f.ventana_hasta,
    detalle: f.detalle ?? {},
    nota: f.nota,
    creadoEn: f.creado_en,
    // Las alertas por cuenta (cambios repetidos, ritmo imposible) no tienen lugar ni categoría.
    categoria: uno(f.categorias),
    lugar: uno(f.lugares),
    ipHashCorto: f.ip_hash ? f.ip_hash.slice(0, 8) : null,
  };
}

export async function obtenerAlertasAdmin(estado: EstadoAlerta | "todas" = "abierta"): Promise<AlertaAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  let consulta = supabase.from("alertas_votos").select(COLUMNAS_ALERTA).order("creado_en", { ascending: false }).limit(200);
  if (estado !== "todas") consulta = consulta.eq("estado", estado);
  const { data, error } = await consulta;
  if (error) {
    console.error("[datos/admin] alertas:", error.message);
    return null;
  }
  return (data as unknown as FilaAlerta[]).map(aAlerta);
}

/** Una alerta por id. undefined si no existe; null si no hay permiso o falla la lectura. */
export async function obtenerAlertaAdmin(id: string): Promise<AlertaAdmin | null | undefined> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase.from("alertas_votos").select(COLUMNAS_ALERTA).eq("id", id).maybeSingle();
  if (error) {
    console.error("[datos/admin] alerta:", error.message);
    return null;
  }
  return data ? aAlerta(data as unknown as FilaAlerta) : undefined;
}

/** Secciones (para el selector al editar categorías o lugares). */
export async function obtenerSeccionesAdmin(): Promise<{ id: string; slug: string; nombre: string }[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data } = await supabase.from("secciones").select("id, slug, nombre").order("orden");
  return (data ?? []) as { id: string; slug: string; nombre: string }[];
}
