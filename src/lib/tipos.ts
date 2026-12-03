// Tipos del dominio, con los mismos nombres que las tablas de Supabase.
// (Si más adelante generan los tipos con `supabase gen types`, pueden reemplazarlos.)

export type EstadoModeracion = "pendiente" | "aprobado" | "rechazado";

export type Seccion = {
  id: string;
  slug: string;
  nombre: string;
  emoji: string | null;
  orden: number;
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
};

export type SeccionConCategorias = Seccion & { categorias: Categoria[] };

export type Temporada = {
  id: string;
  slug: string;
  nombre: string;
  inicia_en: string | null;
  termina_en: string | null;
  activa: boolean;
};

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
  estado: EstadoModeracion;
  es_ejemplo: boolean;
};
