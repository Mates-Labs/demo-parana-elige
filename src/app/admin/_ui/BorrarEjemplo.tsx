"use client";

// Borrar datos de ejemplo: confirmación fuerte (hay que escribir BORRAR).

import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";
import { Modal } from "@/components/ui/Modal";
import { claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { borrarDatosEjemplo } from "@/lib/acciones/admin";
import { useAccion } from "./piezas";

export function BorrarEjemplo({ cantidad }: { cantidad: number }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const { pendiente, ejecutar } = useAccion();
  const listo = texto.trim().toUpperCase() === "BORRAR";

  return (
    <>
      <button type="button" disabled={cantidad === 0} onClick={() => setAbierto(true)} className={`${clasesBoton("peligro", "medio")} disabled:opacity-40`}>
        <Icono nombre="basura" className="size-5" />
        Borrar datos de ejemplo
      </button>
      <Modal abierto={abierto} alCerrar={() => !pendiente && setAbierto(false)} titulo="Borrar datos de ejemplo">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!listo) return;
            ejecutar(() => borrarDatosEjemplo(), () => {
              setAbierto(false);
              setTexto("");
            });
          }}
        >
          <h2 className="text-[1.5rem] font-extrabold">¿Borrar {cantidad} lugares de ejemplo?</h2>
          <p className="text-tinta-2">Se borran los lugares marcados como ejemplo, sus votos y sus fotos. Los lugares reales no se tocan. Esto no se puede deshacer.</p>
          <div>
            <label htmlFor="confirmar-borrar" className={claseEtiquetaCampo}>
              Escribí <strong>BORRAR</strong> para confirmar
            </label>
            <input id="confirmar-borrar" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" className={claseCampo} />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setAbierto(false)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="submit" disabled={!listo} aria-busy={pendiente || undefined} className={`${clasesBoton("peligro", "medio")} disabled:opacity-40`}>
              {pendiente && <Spinner />}
              Borrar definitivamente
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
