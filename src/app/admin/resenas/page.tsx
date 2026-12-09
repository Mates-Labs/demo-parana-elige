// Reseñas: moderar las pendientes, ocultar publicadas o recuperar rechazadas.

import type { Metadata } from "next";
import { EstadoVacio, Aviso } from "@/components/ui/Varios";
import { obtenerResenasAdmin, type EstadoResena } from "@/lib/datos/admin-revision";
import { MENSAJE_ERROR_CARGA, Pestanas, filtroValido } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { TarjetaResena } from "./Resenas";

export const metadata: Metadata = { title: "Reseñas" };

const ESTADOS = ["pendiente", "publicada", "oculta", "rechazada"] as const satisfies readonly EstadoResena[];
const TEXTOS: Record<EstadoResena, string> = { pendiente: "Pendientes", publicada: "Publicadas", oculta: "Ocultas", rechazada: "Rechazadas" };

export default async function PaginaResenas({ searchParams }: PageProps<"/admin/resenas">) {
  const p = await searchParams;
  const estado = filtroValido(p.estado, ESTADOS, "pendiente");
  const resenas = await obtenerResenasAdmin(estado);
  return (
    <>
      <TituloSeccion titulo="Reseñas" cantidad={resenas?.length} descripcion="El texto de cada reseña se revisa antes de publicarse. Las ocultas por reportes esperan tu decisión." />
      <Pestanas base="/admin/resenas" actual={estado} opciones={ESTADOS.map((e) => ({ valor: e, texto: TEXTOS[e] }))} />
      {resenas === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : resenas.length === 0 ? (
        <EstadoVacio titulo="Nada por acá">No hay reseñas {TEXTOS[estado].toLowerCase()}.</EstadoVacio>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {resenas.map((r) => (
            <li key={r.id}>
              <TarjetaResena resena={r} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
