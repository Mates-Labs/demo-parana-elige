"use client";

import { useState, type FormEvent } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { useToast } from "@/components/ui/Toasts";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { cerrarTemporada, guardarTemporada } from "@/lib/acciones/admin";
import type { Temporada } from "@/lib/tipos";
import { fechaHora } from "@/lib/visual";
import { useAccion } from "../_ui/piezas";

/** ISO -> valor de <input type="datetime-local"> en la hora del navegador. */
function aLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Valor de datetime-local (hora del navegador) -> ISO para el servidor. */
function aIso(local: string): string | null {
  return local ? new Date(local).toISOString() : null;
}

export function FormularioTemporada({ temporada, alTerminar }: { temporada: Temporada | null; alTerminar?: () => void }) {
  const { pendiente, ejecutar } = useAccion();
  const toast = useToast();
  const [nombre, setNombre] = useState(temporada?.nombre ?? "");
  const [slug, setSlug] = useState(temporada?.slug ?? "");
  const [inicia, setInicia] = useState(aLocal(temporada?.inicia_en ?? null));
  const [termina, setTermina] = useState(aLocal(temporada?.termina_en ?? null));
  const [activa, setActiva] = useState(temporada?.activa ?? false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const yaActiva = temporada?.activa === true;

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (inicia && Number.isNaN(new Date(inicia).getTime())) {
      setErrores({ inicia_en: "Fecha inválida." });
      return;
    }
    setErrores({});
    // No se usa `ejecutar` directo para poder mostrar los errores por campo.
    ejecutar(
      async () => {
        const r = await guardarTemporada({ id: temporada?.id ?? null, nombre, slug, inicia_en: aIso(inicia), termina_en: aIso(termina), activa });
        if (!r.ok) {
          setErrores(r.campos ?? {});
          if (!r.campos) toast.error(r.mensaje);
        }
        return r;
      },
      () => {
        if (!temporada) {
          setNombre("");
          setSlug("");
          setInicia("");
          setTermina("");
          setActiva(false);
        }
        alTerminar?.();
      },
    );
  }

  const campo = (id: string, etiqueta: string, valor: string, cambiar: (v: string) => void, tipo = "text") => (
    <div>
      <label htmlFor={`${id}-${temporada?.id ?? "nueva"}`} className={claseEtiquetaCampo}>
        {etiqueta}
      </label>
      <input
        id={`${id}-${temporada?.id ?? "nueva"}`}
        type={tipo}
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
        aria-invalid={Boolean(errores[id])}
        className={claseCampo}
      />
      <ErrorCampo id={`${id}-error`}>{errores[id]}</ErrorCampo>
    </div>
  );

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {campo("nombre", "Nombre", nombre, setNombre)}
        {campo("slug", "Identificador (slug)", slug, setSlug)}
        {campo("inicia_en", "Abre el", inicia, setInicia, "datetime-local")}
        {campo("termina_en", "Cierra el", termina, setTermina, "datetime-local")}
      </div>
      <p className="text-[0.8125rem] text-tinta-2">Dejá el cierre vacío para votar sin fecha límite. Las fechas son en tu hora local.</p>
      <label className="flex min-h-11 items-center gap-2 font-semibold">
        <input type="checkbox" checked={activa} disabled={yaActiva} onChange={(e) => setActiva(e.target.checked)} className="size-4 accent-lapacho" />
        Temporada activa (al activarla se desactiva la actual)
      </label>
      {yaActiva && <p className="text-[0.8125rem] text-tinta-2">Es la temporada activa: para cerrarla usá “Cerrar la votación ahora”, o activá otra.</p>}
      <ErrorCampo id="activa-error">{errores.activa}</ErrorCampo>
      <button type="submit" aria-busy={pendiente || undefined} className={`${clasesBoton("monte", "medio")} self-start`}>
        {pendiente && <Spinner />}
        {temporada ? "Guardar cambios" : "Crear temporada"}
      </button>
    </form>
  );
}

export function TarjetaTemporada({ temporada }: { temporada: Temporada }) {
  const { pendiente, ejecutar } = useAccion();
  const [editando, setEditando] = useState(false);
  const ahora = new Date();
  // Misma regla que estaAbierta() del servidor (ese módulo es solo servidor).
  const abierta =
    temporada.activa && !(temporada.inicia_en && new Date(temporada.inicia_en) > ahora) && !(temporada.termina_en && new Date(temporada.termina_en) <= ahora);
  const cerrada = temporada.termina_en !== null && new Date(temporada.termina_en) <= new Date();
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[1.25rem] font-bold">{temporada.nombre}</h3>
        {temporada.activa && <Etiqueta tono="lapacho">Activa</Etiqueta>}
        <Etiqueta tono={abierta ? "isla" : "neutro"}>{abierta ? "Votación abierta" : cerrada ? "Votación cerrada" : "Sin abrir"}</Etiqueta>
      </div>
      <p className="text-[0.9375rem] text-tinta-2">
        {temporada.inicia_en ? `Abre ${fechaHora(temporada.inicia_en)}` : "Abierta desde ya"} · {temporada.termina_en ? `cierra ${fechaHora(temporada.termina_en)}` : "sin fecha de cierre"}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setEditando((v) => !v)} className={clasesBoton("contorno", "medio")}>
          {editando ? "Cerrar editor" : "Editar fechas"}
        </button>
        {temporada.activa && abierta && (
          <button type="button" onClick={() => ejecutar(() => cerrarTemporada(temporada.id))} disabled={pendiente} className={clasesBoton("peligro", "medio")}>
            Cerrar la votación ahora
          </button>
        )}
      </div>
      {editando && <FormularioTemporada temporada={temporada} alTerminar={() => setEditando(false)} />}
    </article>
  );
}
