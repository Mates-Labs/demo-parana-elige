// Moderación: lugares propuestos, categorías sugeridas y fotos subidas.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { obtenerCategoriasPendientes, obtenerFotosAdmin, obtenerLugaresAdmin } from "@/lib/datos/admin";
import { TituloSeccion } from "../_ui/piezas";
import { FilaCategoriaPendiente, TarjetaFotoPendiente, TarjetaLugarPendiente } from "./Moderacion";

export const metadata: Metadata = { title: "Moderación" };

export default async function PaginaModeracion() {
  const [lugares, categorias, fotos] = await Promise.all([obtenerLugaresAdmin({ estado: "pendiente" }), obtenerCategoriasPendientes(), obtenerFotosAdmin("pendiente")]);
  // Las categorías de lugares todavía pendientes se moderan junto con el lugar.
  const categoriasSueltas = (categorias ?? []).filter((c) => c.lugar.estado === "aprobado");

  return (
    <>
      {(!lugares || !categorias || !fotos) && <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>}
      <section id="lugares" className="flex scroll-mt-24 flex-col gap-4">
        <TituloSeccion titulo="Lugares propuestos" cantidad={lugares?.length ?? 0} descripcion="Al aprobar, el lugar se publica y entra a competir en las categorías elegidas." />
        {!lugares || lugares.length === 0 ? (
          <EstadoVacio titulo="Nada pendiente">No hay lugares propuestos para revisar.</EstadoVacio>
        ) : (
          <ul className="grid gap-3 xl:grid-cols-2">
            {lugares.map((l) => (
              <li key={l.id}>
                <TarjetaLugarPendiente lugar={l} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="categorias" className="flex scroll-mt-24 flex-col gap-4">
        <TituloSeccion titulo="Categorías sugeridas" cantidad={categoriasSueltas.length} descripcion="Lugares ya publicados a los que alguien sumó una categoría." />
        {categoriasSueltas.length === 0 ? (
          <EstadoVacio titulo="Nada pendiente">No hay categorías sugeridas para revisar.</EstadoVacio>
        ) : (
          <ul className="flex flex-col gap-2">
            {categoriasSueltas.map((c) => (
              <li key={`${c.lugar.id}-${c.categoria.id}`}>
                <FilaCategoriaPendiente item={c} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="fotos" className="flex scroll-mt-24 flex-col gap-4">
        <TituloSeccion titulo="Fotos subidas" cantidad={fotos?.length ?? 0} descripcion="Al aprobar, la foto pasa al perfil del lugar con el nombre de quien la subió." />
        {!fotos || fotos.length === 0 ? (
          <EstadoVacio titulo="Nada pendiente">No hay fotos para revisar.</EstadoVacio>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fotos.map((f) => (
              <li key={f.id}>
                <TarjetaFotoPendiente foto={f} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
