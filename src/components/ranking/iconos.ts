// Ícono monocromo (Lucide) de cada categoría y sección.

import { createElement } from "react";

import {
  Beef,
  Clapperboard,
  Coffee,
  Croissant,
  Drumstick,
  Hamburger,
  Heart,
  IceCreamCone,
  Landmark,
  MapPin,
  Mountain,
  Pizza,
  Sunset,
  Trees,
  UtensilsCrossed,
  Waves,
  Wine,
  type LucideIcon,
} from "lucide-react";

const POR_CATEGORIA: Record<string, LucideIcon> = {
  restaurantes: UtensilsCrossed,
  parrillas: Beef,
  pizzerias: Pizza,
  hamburgueserias: Hamburger,
  rotiserias: Drumstick,
  panaderias: Croissant,
  cafeterias: Coffee,
  heladerias: IceCreamCone,
  atardeceres: Sunset,
  "rio-y-playas": Waves,
  miradores: Mountain,
  "plazas-y-parques": Trees,
  "para-las-visitas": Landmark,
  patrimonio: Landmark,
  bares: Wine,
  "teatro-y-cine": Clapperboard,
  "para-una-cita": Heart,
};

const POR_SECCION: Record<string, LucideIcon> = {
  comidas: UtensilsCrossed,
  paisajes: Sunset,
  lugares: Trees,
  salidas: Wine,
};

export function iconoDeCategoria(slug: string | undefined): LucideIcon {
  return (slug && POR_CATEGORIA[slug]) || MapPin;
}

export function iconoDeSeccion(slug: string | undefined): LucideIcon {
  return (slug && POR_SECCION[slug]) || MapPin;
}

/** Ícono de categoría listo para usar (decorativo). */
export function IconoCategoria({ slug, className = "size-5" }: { slug: string | undefined; className?: string }) {
  return createElement(iconoDeCategoria(slug), { className, "aria-hidden": true });
}

/** Ícono de sección listo para usar (decorativo). */
export function IconoSeccion({ slug, className = "size-5" }: { slug: string | undefined; className?: string }) {
  return createElement(iconoDeSeccion(slug), { className, "aria-hidden": true });
}
