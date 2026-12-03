// Prototipo del panel de administración (sólo diseño).
// Vive en /diseno/admin porque /admin real está protegido por el proxy.
// En la Fase 4 este diseño pasa a /admin con datos reales.

import type { Metadata } from "next";
import { CATEGORIAS, obtenerRanking, totalVotos } from "@/lib/demo/datos";
import { PanelAdmin, type DatosAdmin } from "./PanelAdmin";

export const metadata: Metadata = {
  title: "Panel de administración (diseño)",
  robots: { index: false },
};

export default function DisenoAdmin() {
  const datos: DatosAdmin = {
    categorias: CATEGORIAS.map((c) => ({
      slug: c.slug,
      nombre: c.titulo,
      icono: c.icono,
      lugares: obtenerRanking(c.slug).length,
      votos: totalVotos(c.slug),
      activa: c.slug !== "lomito",
    })),
  };
  return <PanelAdmin datos={datos} />;
}
