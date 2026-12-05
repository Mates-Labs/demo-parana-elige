// Ícono monocromo (Lucide) de cada categoría y sección.

import { createElement } from "react";

import {
  Beer,
  Coffee,
  Flame,
  Heart,
  IceCreamCone,
  Landmark,
  MapPin,
  Pizza,
  Sandwich,
  Sunset,
  Trees,
  UtensilsCrossed,
  Waves,
  Wine,
  type LucideIcon,
} from "lucide-react";

const POR_CATEGORIA: Record<string, LucideIcon> = {
  milanesa: UtensilsCrossed,
  pizza: Pizza,
  lomito: Sandwich,
  parrilla: Flame,
  atardecer: Sunset,
  "plazas-y-parques": Trees,
  "rio-y-playas": Waves,
  "para-las-visitas": Landmark,
  bares: Wine,
  cervecerias: Beer,
  "para-una-cita": Heart,
  cafeterias: Coffee,
  heladerias: IceCreamCone,
};

const POR_SECCION: Record<string, LucideIcon> = {
  comer: UtensilsCrossed,
  pasear: Trees,
  salir: Wine,
  cafeterias: Coffee,
  heladerias: IceCreamCone,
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
