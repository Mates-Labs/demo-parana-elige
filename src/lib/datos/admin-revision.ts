// Lecturas del panel admin para reseñas, reportes, solicitudes, usuarios y auditoría
// (NO cacheadas, con la sesión del admin: la RLS vuelve a chequear es_admin()).
// Devuelven null si quien llama no es admin o si la consulta falla (la página muestra un error).

import "server-only";
import { clienteAdmin, firmarPendientes } from "@/lib/datos/admin";
import { uno, urlFotoPublica } from "@/lib/datos/mapeos";
import { crearClienteAdmin as crearClienteSecreto } from "@/lib/supabase/admin";
import type { EstadoModeracion } from "@/lib/tipos";

type Persona = { id: string; nombre: string | null };

// ---------------------------------------------------------------------------
// Reseñas
// ---------------------------------------------------------------------------
export type EstadoResena = "pendiente" | "publicada" | "rechazada" | "oculta";

export type ResenaAdmin = {
  id: string;
  /** Recomienda / no recomienda (reseñas por recomendación, migración 15). */
  recomienda: boolean;
  /** Hasta 3 aspectos (atencion, precio, ambiente, calidad, limpieza, rapidez). */
  aspectos: string[];
  /** @deprecated Ya no se piden estrellas: 0 si la reseña no tiene (todas las nuevas). La UI debe usar `recomienda`. */
  estrellas: number;
  texto: string | null;
  estado: EstadoResena;
  motivoRechazo: string | null;
  creadoEn: string;
  lugar: { id: string; slug: string; nombre: string } | null;
  autor: Persona | null;
};

export async function obtenerResenasAdmin(estado: EstadoResena = "pendiente"): Promise<ResenaAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("resenas")
    .select("id, recomienda, aspectos, estrellas, texto, estado, motivo_rechazo, creado_en, lugares (id, slug, nombre), perfiles!resenas_usuario_id_fkey (id, nombre)")
    .eq("estado", estado)
    .order("creado_en", { ascending: estado === "pendiente" })
    .limit(200);
  if (error) {
    console.error("[datos/admin] reseñas:", error.message);
    return null;
  }
  type Lug = { id: string; slug: string; nombre: string };
  type Fila = {
    id: string;
    recomienda: boolean;
    aspectos: string[] | null;
    estrellas: number | null;
    texto: string | null;
    estado: EstadoResena;
    motivo_rechazo: string | null;
    creado_en: string;
    lugares: Lug | Lug[] | null;
    perfiles: Persona | Persona[] | null;
  };
  return (data as unknown as Fila[]).map((f) => ({
    id: f.id,
    recomienda: f.recomienda,
    aspectos: f.aspectos ?? [],
    estrellas: f.estrellas ?? 0,
    texto: f.texto,
    estado: f.estado,
    motivoRechazo: f.motivo_rechazo,
    creadoEn: f.creado_en,
    lugar: uno(f.lugares),
    autor: uno(f.perfiles),
  }));
}

// ---------------------------------------------------------------------------
// Reportes de contenido
// ---------------------------------------------------------------------------
export type EstadoReporte = "abierto" | "resuelto" | "descartado";

export type ReporteAdmin = {
  id: string;
  tipo: "resena" | "foto" | "lugar";
  objetivoId: string;
  motivo: string;
  detalle: string | null;
  estado: EstadoReporte;
  notaAdmin: string | null;
  creadoEn: string;
  reportadoPor: Persona | null;
  /** Lo reportado, para decidir sin salir de la página. null = ya no existe. */
  objetivo: {
    titulo: string;
    texto: string | null;
    estadoActual: string;
    url: string | null;
    enlace: string | null;
  } | null;
  /** Cuántos reportes abiertos tiene el mismo contenido. */
  reportesDelObjetivo: number;
};

export async function obtenerReportesAdmin(estado: EstadoReporte = "abierto"): Promise<ReporteAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("reportes")
    .select("id, tipo, objetivo_id, motivo, detalle, estado, nota_admin, creado_en, perfiles!reportes_usuario_id_fkey (id, nombre)")
    .eq("estado", estado)
    .order("creado_en", { ascending: estado === "abierto" })
    .limit(200);
  if (error) {
    console.error("[datos/admin] reportes:", error.message);
    return null;
  }
  type Fila = {
    id: string;
    tipo: ReporteAdmin["tipo"];
    objetivo_id: string;
    motivo: string;
    detalle: string | null;
    estado: EstadoReporte;
    nota_admin: string | null;
    creado_en: string;
    perfiles: Persona | Persona[] | null;
  };
  const filas = data as unknown as Fila[];
  const idsDe = (tipo: Fila["tipo"]) => [...new Set(filas.filter((f) => f.tipo === tipo).map((f) => f.objetivo_id))];

  type Rel = { nombre: string; slug: string };
  const idsResenas = idsDe("resena");
  const idsFotos = idsDe("foto");
  const idsLugares = idsDe("lugar");
  const [resenas, fotos, lugares] = await Promise.all([
    idsResenas.length
      ? supabase.from("resenas").select("id, texto, recomienda, estado, lugares (nombre, slug)").in("id", idsResenas)
      : Promise.resolve({ data: [] }),
    idsFotos.length ? supabase.from("fotos").select("id, ruta, estado, lugares (nombre, slug)").in("id", idsFotos) : Promise.resolve({ data: [] }),
    idsLugares.length ? supabase.from("lugares").select("id, nombre, slug, estado").in("id", idsLugares) : Promise.resolve({ data: [] }),
  ]);

  const mapa = new Map<string, NonNullable<ReporteAdmin["objetivo"]>>();
  for (const r of (resenas.data ?? []) as unknown as { id: string; texto: string | null; recomienda: boolean; estado: string; lugares: Rel | Rel[] | null }[]) {
    const l = uno(r.lugares);
    mapa.set(`resena:${r.id}`, {
      titulo: `Reseña (${r.recomienda ? "lo recomienda" : "no lo recomienda"}) en ${l?.nombre ?? "un lugar"}`,
      texto: r.texto,
      estadoActual: r.estado,
      url: null,
      enlace: l ? `/lugar/${l.slug}` : null,
    });
  }
  type FilaFoto = { id: string; ruta: string; estado: string; lugares: Rel | Rel[] | null };
  const filasFotos = (fotos.data ?? []) as unknown as FilaFoto[];
  const firmadas = await firmarPendientes(
    supabase,
    filasFotos.filter((f) => f.estado !== "aprobado").map((f) => f.ruta),
  );
  for (const f of filasFotos) {
    const l = uno(f.lugares);
    mapa.set(`foto:${f.id}`, {
      titulo: `Foto de ${l?.nombre ?? "un lugar"}`,
      texto: null,
      estadoActual: f.estado,
      url: f.estado === "aprobado" ? urlFotoPublica(f.ruta) : (firmadas.get(f.ruta) ?? null),
      enlace: l ? `/lugar/${l.slug}` : null,
    });
  }
  for (const l of (lugares.data ?? []) as unknown as { id: string; nombre: string; estado: string }[]) {
    mapa.set(`lugar:${l.id}`, { titulo: l.nombre, texto: null, estadoActual: l.estado, url: null, enlace: `/admin/lugares/${l.id}` });
  }

  const abiertos = new Map<string, number>();
  for (const f of filas) {
    if (f.estado === "abierto") abiertos.set(`${f.tipo}:${f.objetivo_id}`, (abiertos.get(`${f.tipo}:${f.objetivo_id}`) ?? 0) + 1);
  }

  return filas.map((f) => ({
    id: f.id,
    tipo: f.tipo,
    objetivoId: f.objetivo_id,
    motivo: f.motivo,
    detalle: f.detalle,
    estado: f.estado,
    notaAdmin: f.nota_admin,
    creadoEn: f.creado_en,
    reportadoPor: uno(f.perfiles),
    objetivo: mapa.get(`${f.tipo}:${f.objetivo_id}`) ?? null,
    reportesDelObjetivo: abiertos.get(`${f.tipo}:${f.objetivo_id}`) ?? 0,
  }));
}

// ---------------------------------------------------------------------------
// Solicitudes de dueños (reclamo, corrección, baja)
// ---------------------------------------------------------------------------
export type EstadoSolicitud = "pendiente" | "aprobada" | "rechazada";

export type SolicitudAdmin = {
  id: string;
  tipo: "reclamo" | "correccion" | "baja";
  /** Relación declarada en el reclamo (duenio, encargado, empleado, otro). Es el rol público si se aprueba (empleado y otro quedan como encargado). */
  relacion: string | null;
  mensaje: string;
  prueba: string | null;
  /** Teléfono o correo para verificar el reclamo (solo reclamos; se anula 30 días después de resolver). Dato personal: no se muestra fuera del admin. */
  contacto: string | null;
  /** Valores en texto; "horarios" viene resumido ("Lun 09:00-13:00; ...") y vacío = borrar todos los tramos. */
  cambios: Record<string, string>;
  estado: EstadoSolicitud;
  notaAdmin: string | null;
  creadoEn: string;
  lugar: { id: string; slug: string; nombre: string; estado: EstadoModeracion } | null;
  /** Valores actuales de los campos que piden cambiar (para ver el antes y el después). */
  lugarActual: Record<string, string | null>;
  solicitante: Persona | null;
  /** La persona ya es responsable verificada de ese lugar (una corrección suya con horarios es una "edición del dueño"). */
  solicitanteEsResponsable: boolean;
  /** El lugar ya tiene la insignia: rol público actual (null si no está verificado). */
  lugarVerificadoPor: "duenio" | "encargado" | null;
  /** Otros reclamos del mismo lugar del mismo listado (disputas), para decidir con contexto. */
  otrosReclamos: { id: string; solicitante: string | null; relacion: string | null; estado: EstadoSolicitud }[];
};

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** "Lun 09:00-13:00; Lun 17:00-21:00" (vacío si no hay tramos). */
function resumenHorarios(tramos: { dia: number; abre: string; cierra: string }[]): string {
  return [...tramos]
    .sort((a, b) => a.dia - b.dia || a.abre.localeCompare(b.abre))
    .map((t) => `${DIAS[t.dia] ?? t.dia} ${t.abre.slice(0, 5)}-${t.cierra.slice(0, 5)}`)
    .join("; ");
}

export async function obtenerSolicitudesAdmin(estado: EstadoSolicitud = "pendiente"): Promise<SolicitudAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("solicitudes_lugar")
    .select(
      "id, tipo, relacion, mensaje, prueba, contacto, cambios, estado, nota_admin, creado_en, lugares (id, slug, nombre, estado, direccion, barrio, telefono, whatsapp, instagram, web, horario_nota, verificado_por_rol, verificado_en, horarios_lugar (dia, abre, cierra)), perfiles!solicitudes_lugar_usuario_id_fkey (id, nombre)",
    )
    .eq("estado", estado)
    .order("creado_en", { ascending: estado === "pendiente" })
    .limit(200);
  if (error) {
    console.error("[datos/admin] solicitudes:", error.message);
    return null;
  }
  type Tramo = { dia: number; abre: string; cierra: string };
  type Lug = { id: string; slug: string; nombre: string; estado: EstadoModeracion; horarios_lugar: Tramo[] | null; verificado_en: string | null } & Record<string, unknown>;
  type Fila = {
    id: string;
    tipo: SolicitudAdmin["tipo"];
    relacion: string | null;
    mensaje: string;
    prueba: string | null;
    contacto: string | null;
    cambios: Record<string, unknown> | null;
    estado: EstadoSolicitud;
    nota_admin: string | null;
    creado_en: string;
    lugares: Lug | Lug[] | null;
    perfiles: Persona | Persona[] | null;
  };
  const filas = data as unknown as Fila[];

  // ¿Quién ya es responsable de los lugares del listado? (una sola consulta)
  const idsLugares = [...new Set(filas.map((f) => uno(f.lugares)?.id).filter((x): x is string => Boolean(x)))];
  const responsables = new Set<string>();
  if (idsLugares.length > 0) {
    const { data: filasResp } = await supabase.from("lugar_responsables").select("lugar_id, usuario_id").in("lugar_id", idsLugares);
    for (const r of (filasResp ?? []) as { lugar_id: string; usuario_id: string }[]) responsables.add(`${r.lugar_id}:${r.usuario_id}`);
  }

  return filas.map((f) => {
    const l = uno(f.lugares);
    const p = uno(f.perfiles);
    const crudos = f.cambios ?? {};
    const cambios: Record<string, string> = {};
    for (const [k, v] of Object.entries(crudos)) {
      cambios[k] = k === "horarios" && Array.isArray(v) ? resumenHorarios(v as Tramo[]) : typeof v === "string" ? v : String(v ?? "");
    }
    const valorActual = (k: string): string | null => {
      if (!l) return null;
      if (k === "horarios") return resumenHorarios(l.horarios_lugar ?? []) || null;
      const v = l[k];
      return typeof v === "string" ? v : null;
    };
    const rolVerificado = l?.verificado_en ? (l.verificado_por_rol === "duenio" ? "duenio" : "encargado") : null;
    return {
      id: f.id,
      tipo: f.tipo,
      relacion: f.relacion,
      mensaje: f.mensaje,
      prueba: f.prueba,
      contacto: f.contacto,
      cambios,
      estado: f.estado,
      notaAdmin: f.nota_admin,
      creadoEn: f.creado_en,
      lugar: l ? { id: l.id, slug: l.slug, nombre: l.nombre, estado: l.estado } : null,
      lugarActual: l ? Object.fromEntries(Object.keys(cambios).map((k) => [k, valorActual(k)])) : {},
      solicitante: p,
      solicitanteEsResponsable: Boolean(l && p && responsables.has(`${l.id}:${p.id}`)),
      lugarVerificadoPor: rolVerificado as "duenio" | "encargado" | null,
      otrosReclamos:
        f.tipo === "reclamo" && l
          ? filas
              .filter((o) => o.id !== f.id && o.tipo === "reclamo" && uno(o.lugares)?.id === l.id)
              .map((o) => ({ id: o.id, solicitante: uno(o.perfiles)?.nombre ?? null, relacion: o.relacion, estado: o.estado }))
          : [],
    };
  });
}

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------
export type UsuarioAdmin = {
  id: string;
  nombre: string | null;
  email: string | null;
  rol: "usuario" | "admin";
  creadoEn: string;
  baneadoEn: string | null;
  baneadoMotivo: string | null;
};

export async function obtenerUsuariosAdmin(opciones: { busqueda?: string; soloBaneados?: boolean } = {}): Promise<UsuarioAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  let consulta = supabase
    .from("perfiles")
    .select("id, nombre, rol, creado_en, baneado_en, baneado_motivo")
    .order("creado_en", { ascending: false })
    .limit(100);
  const q = opciones.busqueda?.trim().slice(0, 60).replace(/[%,()]/g, "");
  if (q) consulta = consulta.ilike("nombre", `%${q}%`);
  if (opciones.soloBaneados) consulta = consulta.not("baneado_en", "is", null);
  const { data, error } = await consulta;
  if (error) {
    console.error("[datos/admin] usuarios:", error.message);
    return null;
  }
  type Fila = { id: string; nombre: string | null; rol: "usuario" | "admin"; creado_en: string; baneado_en: string | null; baneado_motivo: string | null };
  const filas = data as unknown as Fila[];

  // El email vive en auth.users: solo se lee con la clave secreta del servidor (quien llama ya es admin).
  const emails = new Map<string, string>();
  if (process.env.SUPABASE_SECRET_KEY && filas.length > 0) {
    try {
      const ids = new Set(filas.map((f) => f.id));
      const { data: lista } = await crearClienteSecreto().auth.admin.listUsers({ perPage: 1000 });
      for (const u of lista?.users ?? []) if (ids.has(u.id) && u.email) emails.set(u.id, u.email);
    } catch (e) {
      console.error("[datos/admin] emails de usuarios:", e instanceof Error ? e.message : e);
    }
  }
  return filas.map((f) => ({
    id: f.id,
    nombre: f.nombre,
    email: emails.get(f.id) ?? null,
    rol: f.rol,
    creadoEn: f.creado_en,
    baneadoEn: f.baneado_en,
    baneadoMotivo: f.baneado_motivo,
  }));
}

// ---------------------------------------------------------------------------
// Auditoría
// ---------------------------------------------------------------------------
export type RegistroAuditoria = {
  id: number;
  accion: string;
  entidad: string;
  entidadId: string | null;
  detalle: Record<string, unknown>;
  creadoEn: string;
  actor: Persona | null;
};

export async function obtenerAuditoria(opciones: { entidad?: string; limite?: number } = {}): Promise<RegistroAuditoria[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  let consulta = supabase
    .from("auditoria")
    .select("id, actor_id, accion, entidad, entidad_id, detalle, creado_en")
    .order("id", { ascending: false })
    .limit(Math.min(opciones.limite ?? 200, 500));
  if (opciones.entidad) consulta = consulta.eq("entidad", opciones.entidad);
  const { data, error } = await consulta;
  if (error) {
    console.error("[datos/admin] auditoría:", error.message);
    return null;
  }
  type Fila = { id: number; actor_id: string | null; accion: string; entidad: string; entidad_id: string | null; detalle: Record<string, unknown> | null; creado_en: string };
  const filas = data as unknown as Fila[];
  const actores = [...new Set(filas.map((f) => f.actor_id).filter((x): x is string => Boolean(x)))];
  const nombres = new Map<string, string | null>();
  if (actores.length > 0) {
    const { data: perfiles } = await supabase.from("perfiles").select("id, nombre").in("id", actores);
    for (const p of (perfiles ?? []) as Persona[]) nombres.set(p.id, p.nombre);
  }
  return filas.map((f) => ({
    id: f.id,
    accion: f.accion,
    entidad: f.entidad,
    entidadId: f.entidad_id,
    detalle: f.detalle ?? {},
    creadoEn: f.creado_en,
    actor: f.actor_id ? { id: f.actor_id, nombre: nombres.get(f.actor_id) ?? null } : null,
  }));
}
