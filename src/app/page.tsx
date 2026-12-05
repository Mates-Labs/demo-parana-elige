// Portada: directamente el ranking de la categoría de portada. Quien llega
// desde un link de Instagram o WhatsApp puede votar sin scrollear.

import { VistaRanking } from "@/components/ranking/VistaRanking";
import { categoriaPortada, obtenerRanking } from "@/lib/simulacion/consultas";

export default function Inicio() {
  const ranking = obtenerRanking(categoriaPortada().slug);
  if (!ranking) return null;
  return <VistaRanking ranking={ranking} />;
}
