// Categorías: mostrar u ocultar, destacar en el inicio, elegir la portada y ordenar.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerCategoriasAdmin, type CategoriaAdmin } from "@/lib/datos/admin";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { FilaCategoria } from "./Categorias";

export const metadata: Metadata = { title: "Categorías" };

export default async function PaginaCategorias() {
  const categorias = await obtenerCategoriasAdmin();
  const secciones = new Map<string, { nombre: string; items: CategoriaAdmin[] }>();
  for (const c of categorias ?? []) {
    const clave = c.seccion?.id ?? "sin-seccion";
    const s = secciones.get(clave) ?? { nombre: c.seccion?.nombre ?? "Sin sección", items: [] };
    s.items.push(c);
    secciones.set(clave, s);
  }
  return (
    <>
      <TituloSeccion titulo="Categorías" cantidad={categorias?.length} descripcion="Una categoría oculta no se ve ni se puede votar. Solo una puede ser la portada del inicio." />
      {categorias === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : categorias.length === 0 ? (
        <EstadoVacio titulo="No hay categorías">Cargalas en la base (migración y seed) y aparecen acá.</EstadoVacio>
      ) : (
        [...secciones.entries()].map(([clave, s]) => (
          <section key={clave} aria-labelledby={`seccion-${clave}`} className="flex flex-col gap-2">
            <h2 id={`seccion-${clave}`} className="text-[1.25rem] font-bold">
              {s.nombre}
            </h2>
            <ul className="flex flex-col gap-2">
              {s.items.map((c, i) => (
                <li key={c.id}>
                  <FilaCategoria categoria={c} primera={i === 0} ultima={i === s.items.length - 1} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
