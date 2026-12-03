// Panel del usuario (DEMOSTRACIÓN): muestra una persona de ejemplo con sus
// votos, propuestas y fotos. En la Fase 4 se arma con la sesión real.

import type { Metadata } from "next";
import { Contenedor } from "@/components/ui/Varios";
import { CATEGORIAS, obtenerCategoria, obtenerLugar, PERSONA_DEMO, TEMPORADA_DEMO } from "@/lib/demo/datos";
import { PanelUsuario, type DatosPanel } from "./PanelUsuario";

export const metadata: Metadata = {
  title: "Mi cuenta",
};

export default function MiCuenta() {
  const p = PERSONA_DEMO;
  const datos: DatosPanel = {
    nombre: p.nombre,
    desde: p.desde,
    temporada: TEMPORADA_DEMO,
    totalCategorias: CATEGORIAS.length,
    votos: p.votos.map((v) => {
      const categoria = obtenerCategoria(v.categoria)!;
      const lugar = obtenerLugar(v.lugar)!;
      return {
        categoria: categoria.titulo,
        slugCategoria: categoria.slug,
        icono: categoria.icono,
        lugar: lugar.nombre,
        fecha: v.fecha,
      };
    }),
    propuestas: p.propuestas.map((x) => ({
      nombre: x.nombre,
      categoria: obtenerCategoria(x.categoria)!.nombre,
      estado: x.estado,
      fecha: x.fecha,
      motivo: "motivo" in x ? x.motivo : undefined,
    })),
    fotos: p.fotos.map((f) => {
      const lugar = obtenerLugar(f.lugar)!;
      return { lugar: lugar.nombre, icono: lugar.icono, estado: f.estado };
    }),
    pendientes: CATEGORIAS.filter((c) => !p.votos.some((v) => v.categoria === c.slug))
      .slice(0, 4)
      .map((c) => ({ slug: c.slug, titulo: c.titulo, icono: c.icono })),
  };

  return (
    <main>
      <Contenedor className="py-8 lg:py-12">
        <PanelUsuario datos={datos} />
      </Contenedor>
    </main>
  );
}
