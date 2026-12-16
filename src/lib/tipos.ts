// Tipos del dominio, con los mismos nombres que las tablas de Supabase.
// (Si más adelante generan los tipos con `supabase gen types`, pueden reemplazarlos.)

import type { TramoCompacto } from "@/lib/horarios";

/** Etiquetas de contexto (chips) que ayudan a decidir sin leer. Misma lista cerrada que el check de la base. */
export const ETIQUETAS = [
  "Ideal en pareja",
  "Con amigos",
  "Con chicos",
  "Al aire libre",
  "Precio accesible",
  "Abre tarde",
  "Vista al río",
  "Acepta mascotas",
] as const;
export type Etiqueta = (typeof ETIQUETAS)[number];

export function esEtiqueta(valor: string): valor is Etiqueta {
  return (ETIQUETAS as readonly string[]).includes(valor);
}

export type EstadoModeracion = "pendiente" | "aprobado" | "rechazado";
export type EstadoAlerta = "abierta" | "revisada" | "descartada";

/** Crédito de una imagen de licencia libre (Wikimedia Commons, etc.). */
export type CreditoImagen = {
  autor: string | null;
  licencia: string | null;
  fuenteUrl: string | null;
};

/** Imagen de portada de una sección o categoría. `url` puede ser "/ruta/local" o "https://...". */
export type ImagenPortada = CreditoImagen & { url: string };

export type Seccion = {
  id: string;
  slug: string;
  nombre: string;
  emoji: string | null;
  orden: number;
  descripcion: string | null;
  imagen: ImagenPortada | null;
};

export type Categoria = {
  id: string;
  seccion_id: string;
  slug: string;
  nombre: string;
  titulo: string;
  descripcion: string | null;
  emoji: string | null;
  activa: boolean;
  destacada: boolean;
  es_portada: boolean;
  orden: number;
  imagen: ImagenPortada | null;
};

export type SeccionConCategorias = Seccion & { categorias: Categoria[] };

/** Categoría con el slug de su sección (para listados planos y filtros). */
export type CategoriaConSeccion = Categoria & { seccion_slug: string; seccion_nombre: string };

export type Temporada = {
  id: string;
  slug: string;
  nombre: string;
  inicia_en: string | null;
  termina_en: string | null;
  activa: boolean;
};

/** Temporada activa + si en este momento se puede votar. */
export type TemporadaActual = Temporada & { abierta: boolean };

export type Lugar = {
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
  /** Teléfono y web públicos (los usa el JSON-LD de la ficha). */
  telefono: string | null;
  web: string | null;
  estado: EstadoModeracion;
  es_ejemplo: boolean;
  /** Rubro corto en español natural ("Hamburguesería"). null = sin dato. */
  rubro: string | null;
};

/** Foto pública (bucket "fotos"). `url` ya es la URL pública lista para <Image>. */
export type Foto = CreditoImagen & {
  id: string;
  url: string;
  ancho: number | null;
  alto: number | null;
  textoAlt: string | null;
  esPortada: boolean;
  /** La subió una persona (el crédito es "Foto de Nombre A."), no es de licencia libre. */
  deUsuario: boolean;
};

/** Lugar resumido para tarjetas, rankings y mapa. */
export type LugarResumen = {
  id: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  es_ejemplo: boolean;
  /** Foto de portada aprobada (o la primera aprobada). null = usar ilustración / foto de ejemplo. */
  foto: Foto | null;
  /** Horarios compactos para "Abierto ahora" (vacío = sin horario cargado, nunca "cerrado"). */
  horarios: TramoCompacto[];
};

export type PuestoRanking = {
  lugar: LugarResumen;
  votos: number;
  /** Puesto con empates (rank): dos lugares con los mismos votos comparten puesto. */
  posicion: number;
  /** Porcentaje entero sobre el total de la categoría (0 si no hay votos). */
  porcentaje: number;
  /** Votos vigentes de los últimos 7 días (tendencia). */
  votosSemana: number;
  etiquetas: Etiqueta[];
};

export type RankingCategoria = {
  categoria: CategoriaConSeccion;
  temporada: TemporadaActual | null;
  puestos: PuestoRanking[];
  totalVotos: number;
};

/** En qué rankings participa un lugar y en qué puesto. */
export type RankingDeLugar = {
  categoria: CategoriaConSeccion;
  posicion: number;
  votos: number;
  porcentaje: number;
  /** Cantidad de lugares en ese ranking. */
  total: number;
};

/** Tramo de horario de un lugar. `dia`: 0 = domingo. Si `cierra` < `abre` el tramo pasa de medianoche. Horas "HH:MM". */
export type HorarioTramo = { dia: 0 | 1 | 2 | 3 | 4 | 5 | 6; abre: string; cierra: string };

/** Quién verificó la ficha (insignia "Verificado por el dueño / el encargado"). */
export type VerificadoLugar = { rol: "duenio" | "encargado"; desde: string };

export type LugarDetalle = Lugar & {
  etiquetas: Etiqueta[];
  fotos: Foto[];
  rankings: RankingDeLugar[];
  /** null = la ficha no está verificada por un responsable. */
  verificado: VerificadoLugar | null;
  /** true = es un comercio: se puede ofrecer "¿Es tu lugar?". false en espacios públicos. */
  reclamable: boolean;
  /** Tramos de horario ordenados por día y hora de apertura (vacío = sin datos). */
  horarios: HorarioTramo[];
  /** Nota libre de horario ("Cerrado feriados"). */
  horarioNota: string | null;
};

/** Punto del mapa: un lugar aprobado con coordenadas y sus categorías. */
export type LugarMapa = LugarResumen & {
  lat: number;
  lng: number;
  categorias: { slug: string; nombre: string; seccion_slug: string }[];
  /** Mejor puesto que tiene en cualquier ranking de la temporada activa (null si no compite). */
  mejorPosicion: number | null;
  /** Nombre de la categoría donde tiene ese mejor puesto. */
  mejorCategoria: string | null;
};

// -----------------------------------------------------------------------------
// Búsqueda global (GET /api/buscar, RPC public.buscar)
// -----------------------------------------------------------------------------

/** Un lugar encontrado. `detalle` es "barrio · rubro" listo para mostrar (null si no hay ninguno). */
export type ResultadoBusquedaLugar = {
  tipo: "lugar";
  slug: string;
  nombre: string;
  barrio: string | null;
  rubro: string | null;
  detalle: string | null;
  /** Categoría principal activa donde compite (la de más votos); null si no compite en ninguna. */
  categoria: { slug: string; nombre: string } | null;
};

/** Una categoría activa (ranking) encontrada. `seccion` y `detalle` son el nombre de su sección. */
export type ResultadoBusquedaCategoria = {
  tipo: "categoria";
  slug: string;
  nombre: string;
  seccion: string;
  detalle: string | null;
};

export type ResultadoBusqueda = {
  /** Hasta 8, ordenados por relevancia. */
  lugares: ResultadoBusquedaLugar[];
  /** Hasta 4, ordenadas por relevancia. */
  categorias: ResultadoBusquedaCategoria[];
};

/** Largo permitido de la consulta (se valida en la API y en la base). */
export const BUSQUEDA_MIN = 2;
export const BUSQUEDA_MAX = 60;

// ---------------------------------------------------------------------------
// Fase 3 · T6: antifraude de votos y cupones por votar
// ---------------------------------------------------------------------------

/** Tipos de alerta de la cola de revisión (migración 21). */
export type TipoAlerta = "pico_lugar" | "ip_repetida" | "cuentas_nuevas" | "cambios_repetidos" | "ritmo_imposible";

/** Señales de un voto sospechoso. "con_cupon" es informativa (0 puntos) y la agrega el servidor. */
export type Senal = "cuenta_nueva" | "voto_inmediato" | "ip_compartida" | "ritmo_rapido" | "solo_este_lugar" | "con_cupon";

/** Puntos de cada señal (los mismos que calcula obtener_votos_alerta). Solo para explicarlas en pantalla. */
export const PUNTOS_SENAL: Record<Senal, number> = {
  cuenta_nueva: 2,
  voto_inmediato: 2,
  ip_compartida: 2,
  ritmo_rapido: 2,
  solo_este_lugar: 1,
  con_cupon: 0,
};

export type VotoSospechoso = {
  votoId: string;
  /** "Cuenta 1", "Cuenta 2"…: nunca el id ni el correo. Estable dentro de una alerta. */
  alias: string;
  puntos: number;
  senales: Senal[];
  votadoEn: string;
  anulado: boolean;
  /** Lote que lo anuló (null si nunca se anuló). Con anulado=false y lote presente: fue restaurado. */
  anulacionId: string | null;
  lugarId: string;
  categoriaId: string;
  edadCuentaHoras: number;
  /** puntos >= umbral de revisión (ajustes_antifraude.revision_puntos): viene preseleccionado en la pantalla. */
  sugerido: boolean;
};

export type LoteAnulacion = {
  id: string;
  alertaId: string | null;
  /** Solo lo ve un admin. */
  motivo: string;
  /** Votos del lote. */
  cantidad: number;
  /** Cuántos siguen anulados hoy. 0 = lote restaurado por completo. */
  anuladosVigentes: number;
  creadoEn: string;
  creadoPorNombre: string | null;
  revertidaEn: string | null;
};

export type EstadoCupon = "borrador" | "activo" | "pausado" | "finalizado";
/** "vencido" no se guarda: se calcula cuando un código vigente pasó su fecha de canje. */
export type EstadoCodigoCupon = "vigente" | "usado" | "suspendido" | "anulado" | "vencido";

/** Lo que ve el público de un beneficio que se está entregando hoy (nunca códigos ni quién lo pidió). */
export type CuponPublico = {
  lugarId: string;
  titulo: string;
  condiciones: string;
  desde: string;
  hasta: string;
  canjeHasta: string;
  /** Códigos que quedan por entregar. */
  restantes: number;
  tope: number;
  /** Siempre true mientras la fila aparezca (la vista solo trae lo que hoy se entrega). */
  disponible: boolean;
};

/** Un código de la persona (solo ve los suyos). */
export type MiCupon = {
  /** Sin formato: 8 caracteres. Mostrar con formatearCodigo(). */
  codigo: string;
  lugar: { slug: string; nombre: string };
  titulo: string;
  condiciones: string;
  canjeHasta: string;
  estado: EstadoCodigoCupon;
  entregadoEn: string | null;
  usadoEn: string | null;
};

export type CuponAdmin = {
  id: string;
  lugar: { id: string; slug: string; nombre: string };
  titulo: string;
  condiciones: string;
  desde: string;
  hasta: string;
  canjeHasta: string;
  tope: number;
  entregados: number;
  canjeados: number;
  estado: EstadoCupon;
  pedidoPor: string;
  creadoEn: string;
};

export type CodigoCuponAdmin = {
  id: string;
  /** Sin formato: 8 caracteres. */
  codigo: string;
  estado: EstadoCodigoCupon;
  entregadoEn: string;
  usadoEn: string | null;
};

// ---------------------------------------------------------------------------
// Portada: "Los más votados de Paraná"
// ---------------------------------------------------------------------------

/** "sin_votos": nadie votó. "pocos_votos": hay votos, pero no alcanzan para hablar de un top. */
export type EstadoMasVotados = "sin_votos" | "pocos_votos" | "con_votos";

export type CategoriaBreve = { slug: string; nombre: string };

export type LugarMasVotado = {
  lugar: LugarResumen;
  /** Puesto general (con empates: mismos votos, mismo puesto). */
  puesto: number;
  /** Votos vigentes del lugar sumando todas las categorías activas. */
  votos: number;
  /** Categoría donde más votos tiene. */
  categoria: CategoriaBreve;
  posicionEnCategoria: number;
  votosEnCategoria: number;
};

/** Lugar real con foto para invitar a votar cuando todavía hay pocos votos. */
export type LugarSugerido = { lugar: LugarResumen; categoria: CategoriaBreve };

export type MasVotados = {
  estado: EstadoMasVotados;
  temporada: { nombre: string; abierta: boolean };
  /** Total de votos vigentes de la temporada (categorías activas). */
  totalVotos: number;
  /** Solo lugares con al menos un voto, ordenados. */
  items: LugarMasVotado[];
  /** Vacío cuando estado es "con_votos". No repite lugares de `items`. */
  sugeridos: LugarSugerido[];
};
