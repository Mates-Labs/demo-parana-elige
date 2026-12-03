// Secciones principales del sitio, compartidas por el encabezado, la barra
// del celular y el pie.

import type { NombreIcono } from "@/components/ui/Icono";

export type EnlaceNav = { href: string; texto: string; corto: string; icono: NombreIcono };

export const ENLACES_NAV: EnlaceNav[] = [
  { href: "/", texto: "Inicio", corto: "Inicio", icono: "inicio" },
  { href: "/categorias", texto: "Categorías", corto: "Categorías", icono: "categorias" },
  { href: "/mapa", texto: "Mapa", corto: "Mapa", icono: "mapa" },
  { href: "/proponer", texto: "Proponer un lugar", corto: "Proponer", icono: "mas" },
  { href: "/sobre", texto: "Sobre el proyecto", corto: "Sobre", icono: "info" },
];

/** ¿El link corresponde a la ruta actual? (rankings y lugares cuentan como Categorías). */
export function estaActivo(href: string, ruta: string) {
  if (href === "/") return ruta === "/";
  if (href === "/categorias") return ruta.startsWith("/categorias") || ruta.startsWith("/ranking") || ruta.startsWith("/lugar");
  return ruta.startsWith(href);
}
