"use client";

// "Quiero ir": la lista privada de la persona. Quitar es optimista, con "Deshacer" y aviso de error si falla.

import { Bookmark, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { ChipAbierto } from "@/components/lugares/EstadoAbierto";
import { useToast } from "@/components/ui/Toasts";
import { alternarGuardado } from "@/lib/acciones/guardados";
import type { Guardado } from "@/lib/datos/guardados";

export function ListaGuardados({ inicial }: { inicial: Guardado[] }) {
  const { fijarGuardadoLocal } = useSesion();
  const toast = useToast();
  const [lista, setLista] = useState(inicial);
  const [enCurso, setEnCurso] = useState<ReadonlySet<string>>(new Set());
  const [anuncio, setAnuncio] = useState("");

  function marcar(id: string, activo: boolean) {
    setEnCurso((actual) => {
      const nuevo = new Set(actual);
      if (activo) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });
  }

  async function cambiar(item: Guardado, guardar: boolean): Promise<boolean> {
    marcar(item.lugarId, true);
    try {
      const r = await alternarGuardado(item.lugarId, guardar);
      if (!r.ok) {
        toast.error(r.mensaje);
        return false;
      }
      fijarGuardadoLocal(item.lugarId, guardar);
      return true;
    } catch {
      toast.error("No pudimos actualizar tus guardados. Revisá tu conexión y probá de nuevo.");
      return false;
    } finally {
      marcar(item.lugarId, false);
    }
  }

  async function quitar(item: Guardado) {
    if (enCurso.has(item.lugarId)) return;
    const posicion = lista.findIndex((x) => x.lugarId === item.lugarId);
    setLista((l) => l.filter((x) => x.lugarId !== item.lugarId));
    if (!(await cambiar(item, false))) {
      setLista((l) => (l.some((x) => x.lugarId === item.lugarId) ? l : [...l.slice(0, posicion), item, ...l.slice(posicion)]));
      return;
    }
    setAnuncio(`${item.nombre} quitado de Quiero ir.`);
    toast.info(`${item.nombre} salió de tu lista.`, {
      texto: "Deshacer",
      alHacer: () => {
        void cambiar(item, true).then((ok) => {
          if (!ok) return;
          setLista((l) => (l.some((x) => x.lugarId === item.lugarId) ? l : [...l.slice(0, posicion), item, ...l.slice(posicion)]));
          setAnuncio(`${item.nombre} volvió a Quiero ir.`);
        });
      },
    });
  }

  if (lista.length === 0) {
    return (
      <div className="mt-3 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
        <p className="flex items-center gap-2 font-bold">
          <Bookmark className="size-[1.125rem] text-musgo" aria-hidden="true" />
          Todavía no guardaste lugares.
        </p>
        <p className="mt-1 max-w-[46ch] text-musgo">Tocá “Quiero ir” en un lugar o en un ranking y lo juntamos acá. La lista es solo tuya.</p>
        <Link href="/categorias" className="presionable mt-4 inline-flex h-11 items-center rounded-full bg-monte px-5 font-bold text-white hover:bg-monte-2">
          Explorar rankings
        </Link>
        <span role="status" className="sr-only">
          {anuncio}
        </span>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
        {lista.map((g) => (
          <li key={g.lugarId} className="flex items-center gap-2 py-2 pr-2 pl-4 sm:pl-5">
            <div className="min-w-0 flex-1">
              <Link href={`/lugar/${g.slug}`} className="block truncate py-1 font-bold hover:underline hover:underline-offset-4">
                {g.nombre}
              </Link>
              {g.barrio && <p className="truncate text-[0.875rem] text-musgo">{g.barrio}</p>}
              {g.horarios.length > 0 && <ChipAbierto horarios={g.horarios} className="mt-1" />}
            </div>
            <button
              type="button"
              onClick={() => void quitar(g)}
              aria-label={`Quitar ${g.nombre} de Quiero ir`}
              className="presionable flex size-11 shrink-0 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-error"
            >
              <X className="size-[1.125rem]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <span role="status" className="sr-only">
        {anuncio}
      </span>
    </>
  );
}
