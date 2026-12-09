"use client";

// Editor de un lugar para el panel admin (crear o editar), con la Server Action `guardarLugar`.

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { useToast } from "@/components/ui/Toasts";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { guardarLugar } from "@/lib/acciones/admin";
import type { LugarAdmin } from "@/lib/datos/admin";
import { ETIQUETAS, type EstadoModeracion } from "@/lib/tipos";

type CategoriaOpcion = { id: string; nombre: string; seccion: string; activa: boolean };

export function EditorLugar({ lugar, categorias }: { lugar: LugarAdmin | null; categorias: CategoriaOpcion[] }) {
  const router = useRouter();
  const toast = useToast();
  const [valores, setValores] = useState({
    nombre: lugar?.nombre ?? "",
    rubro: lugar?.rubro ?? "",
    barrio: lugar?.barrio ?? "",
    direccion: lugar?.direccion ?? "",
    lat: lugar?.lat?.toString() ?? "",
    lng: lugar?.lng?.toString() ?? "",
    telefono: lugar?.telefono ?? "",
    whatsapp: lugar?.whatsapp ?? "",
    instagram: lugar?.instagram ?? "",
    web: lugar?.web ?? "",
    descripcion: lugar?.descripcion ?? "",
  });
  const [estado, setEstado] = useState<EstadoModeracion>(lugar?.estado ?? "aprobado");
  const [etiquetas, setEtiquetas] = useState<string[]>(lugar?.etiquetas ?? []);
  const [elegidas, setElegidas] = useState<string[]>(lugar?.categorias.map((c) => c.id) ?? []);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const cambiar = (clave: keyof typeof valores) => (v: string) => setValores((x) => ({ ...x, [clave]: v }));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setErrores({});
    try {
      const r = await guardarLugar({
        id: lugar?.id ?? null,
        nombre: valores.nombre,
        rubro: valores.rubro,
        barrio: valores.barrio,
        direccion: valores.direccion,
        descripcion: valores.descripcion,
        lat: valores.lat.trim() ? Number(valores.lat) : null,
        lng: valores.lng.trim() ? Number(valores.lng) : null,
        telefono: valores.telefono,
        whatsapp: valores.whatsapp,
        instagram: valores.instagram,
        web: valores.web,
        etiquetas,
        categoriaIds: elegidas,
        estado,
      });
      if (r.ok) {
        toast.exito(r.mensaje);
        router.push("/admin/lugares");
        router.refresh();
        return;
      }
      setErrores(r.campos ?? {});
      toast.error(r.mensaje);
    } catch {
      toast.error("No se pudo guardar. Revisá la conexión y probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  const campo = (id: keyof typeof valores, etiqueta: string, tipo = "text", errorEn: string = id) => (
    <div>
      <label htmlFor={id} className={claseEtiquetaCampo}>
        {etiqueta}
      </label>
      <input
        id={id}
        type={tipo}
        step={tipo === "number" ? "any" : undefined}
        inputMode={tipo === "number" ? "decimal" : undefined}
        value={valores[id]}
        onChange={(e) => cambiar(id)(e.target.value)}
        aria-invalid={Boolean(errores[errorEn])}
        aria-describedby={errores[errorEn] ? `${id}-error` : undefined}
        className={claseCampo}
      />
      <ErrorCampo id={`${id}-error`}>{errores[errorEn]}</ErrorCampo>
    </div>
  );

  return (
    <form onSubmit={enviar} className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-[1.75rem]">{lugar ? `Editar ${lugar.nombre}` : "Nuevo lugar"}</h1>
      {campo("nombre", "Nombre")}
      <div className="grid gap-4 sm:grid-cols-2">
        {campo("rubro", "Rubro")}
        {campo("barrio", "Barrio")}
        {campo("direccion", "Dirección")}
        <div>
          <label htmlFor="estado" className={claseEtiquetaCampo}>
            Estado
          </label>
          <select id="estado" value={estado} onChange={(e) => setEstado(e.target.value as EstadoModeracion)} className={claseCampo}>
            <option value="aprobado">Publicado</option>
            <option value="pendiente">En revisión</option>
            <option value="rechazado">No publicado</option>
          </select>
        </div>
        {campo("lat", "Latitud", "number", "ubicacion")}
        {campo("lng", "Longitud", "number", "ubicacion")}
        {campo("telefono", "Teléfono")}
        {campo("whatsapp", "WhatsApp (solo dígitos con código de país)")}
        {campo("instagram", "Instagram (sin @)")}
        {campo("web", "Web (https://…)")}
      </div>
      <div>
        <label htmlFor="descripcion" className={claseEtiquetaCampo}>
          Descripción
        </label>
        <textarea id="descripcion" rows={3} maxLength={1000} value={valores.descripcion} onChange={(e) => cambiar("descripcion")(e.target.value)} className={claseCampo} />
      </div>
      <fieldset>
        <legend className={claseEtiquetaCampo}>Etiquetas</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {ETIQUETAS.map((t) => (
            <label key={t} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={etiquetas.includes(t)}
                onChange={(e) => setEtiquetas((x) => (e.target.checked ? [...x, t] : x.filter((y) => y !== t)))}
                className="size-4 accent-lapacho"
              />
              {t}
            </label>
          ))}
        </div>
        <ErrorCampo id="etiquetas-error">{errores.etiquetas}</ErrorCampo>
      </fieldset>
      <fieldset>
        <legend className={claseEtiquetaCampo}>Categorías en las que compite</legend>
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
              {!c.activa && <span className="text-[0.8125rem] text-tinta-2">(oculta)</span>}
            </label>
          ))}
        </div>
        <ErrorCampo id="categorias-error">{errores.categoriaIds}</ErrorCampo>
      </fieldset>
      <button type="submit" aria-busy={guardando || undefined} className={`${clasesBoton("monte", "grande")} self-start`}>
        {guardando && <Spinner />}
        {guardando ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
