import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/ui/Icono";
import { obtenerCategoriasAdmin } from "@/lib/datos/admin";
import { EditorLugar } from "../EditorLugar";

export const metadata: Metadata = { title: "Nuevo lugar" };

export default async function PaginaNuevoLugar() {
  const categorias = await obtenerCategoriasAdmin();
  return (
    <>
      <Link href="/admin/lugares" className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-tinta-2 hover:text-monte">
        <Icono nombre="flecha-izquierda" className="size-4" />
        Lugares
      </Link>
      <EditorLugar lugar={null} categorias={(categorias ?? []).map((c) => ({ id: c.id, nombre: c.nombre, seccion: c.seccion?.nombre ?? "Otras", activa: c.activa }))} />
    </>
  );
}
