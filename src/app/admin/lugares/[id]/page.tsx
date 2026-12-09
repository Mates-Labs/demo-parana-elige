import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icono } from "@/components/ui/Icono";
import { obtenerCategoriasAdmin, obtenerLugarAdmin } from "@/lib/datos/admin";
import { EditorLugar } from "../EditorLugar";

export const metadata: Metadata = { title: "Editar lugar" };

export default async function PaginaEditarLugar({ params }: PageProps<"/admin/lugares/[id]">) {
  const { id } = await params;
  const [lugar, categorias] = await Promise.all([obtenerLugarAdmin(id), obtenerCategoriasAdmin()]);
  if (!lugar) notFound();
  return (
    <>
      <Link href="/admin/lugares" className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-tinta-2 hover:text-monte">
        <Icono nombre="flecha-izquierda" className="size-4" />
        Lugares
      </Link>
      <EditorLugar lugar={lugar} categorias={(categorias ?? []).map((c) => ({ id: c.id, nombre: c.nombre, seccion: c.seccion?.nombre ?? "Otras", activa: c.activa }))} />
    </>
  );
}
