"use client";

// Editor mínimo de un lugar para el panel admin (crear o editar).
// Usa la Server Action real `guardarLugar`; requiere Supabase configurado.

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/Toasts";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { guardarLugar } from "@/lib/acciones/admin";
import type { LugarAdmin } from "@/lib/datos/admin";

type CategoriaOpcion = { id: string; nombre: string; seccion: string; activa: boolean };

export function EditorLugar({ lugar, categorias }: { lugar: LugarAdmin | null; categorias: CategoriaOpcion[] }) {
  const router = useRouter();
  const toast = useToast();
  const [nombre, setNombre] = useState(lugar?.nombre ?? "");
  const [barrio, setBarrio] = useState(lugar?.barrio ?? "");
  const [direccion, setDireccion] = useState(lugar?.direccion ?? "");
  const [descripcion, setDescripcion] = useState(lugar?.descripcion ?? "");
  const [lat, setLat] = useState(lugar?.lat?.toString() ?? "");
  const [lng, setLng] = useState(lugar?.lng?.toString() ?? "");
  const [elegidas, setElegidas] = useState<string[]>(lugar?.categorias.map((c) => c.id) ?? []);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const r = await guardarLugar({
      id: lugar?.id ?? null,
      nombre,
      barrio: barrio || null,
      direccion: direccion || null,
      descripcion: descripcion || null,
      lat: lat ? Number(lat) : null,
      lng: lng ? Number(lng) : null,
      categoriaIds: elegidas,
    });
    setGuardando(false);
    if (r.ok) {
      toast.exito(r.mensaje);
      router.push("/admin/lugares");
      return;
    }
    setErrores(r.campos ?? {});
    toast.error(r.mensaje);
  }

  const campo = (id: string, etiqueta: string, valor: string, cambiar: (v: string) => void, extra?: { tipo?: string }) => (
    <div>
      <label htmlFor={id} className={claseEtiquetaCampo}>
        {etiqueta}
      </label>
      <input id={id} type={extra?.tipo ?? "text"} value={valor} onChange={(e) => cambiar(e.target.value)} aria-invalid={Boolean(errores[id])} className={claseCampo} />
      <ErrorCampo id={`${id}-error`}>{errores[id]}</ErrorCampo>
    </div>
  );

  return (
    <form onSubmit={enviar} className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-[1.75rem]">{lugar ? `Editar ${lugar.nombre}` : "Nuevo lugar"}</h1>
      {campo("nombre", "Nombre", nombre, setNombre)}
      <div className="grid gap-4 sm:grid-cols-2">
        {campo("barrio", "Barrio", barrio, setBarrio)}
        {campo("direccion", "Dirección", direccion, setDireccion)}
        {campo("lat", "Latitud", lat, setLat, { tipo: "number" })}
        {campo("lng", "Longitud", lng, setLng, { tipo: "number" })}
      </div>
      <div>
        <label htmlFor="descripcion" className={claseEtiquetaCampo}>
          Descripción
        </label>
        <textarea id="descripcion" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={claseCampo} />
      </div>
      <fieldset>
        <legend className={claseEtiquetaCampo}>Categorías</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {categorias.map((c) => (
            <label key={c.id} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={elegidas.includes(c.id)}
                onChange={(e) => setElegidas((x) => (e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id)))}
                className="size-4 accent-lapacho"
              />
              {c.seccion} · {c.nombre}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" aria-busy={guardando || undefined} className="h-12 self-start rounded-full bg-monte px-6 font-bold text-white hover:bg-monte-2">
        {guardando ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
