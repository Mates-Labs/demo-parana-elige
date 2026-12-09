"use client";

import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { cambiarBaneoUsuario } from "@/lib/acciones/admin-revision";
import type { UsuarioAdmin } from "@/lib/datos/admin-revision";
import { fechaCorta } from "@/lib/visual";
import { ModalMotivo } from "../moderacion/Moderacion";
import { useAccion } from "../_ui/piezas";

export function FilaUsuario({ usuario, esYo }: { usuario: UsuarioAdmin; esYo: boolean }) {
  const { pendiente, ejecutar } = useAccion();
  const [modal, setModal] = useState(false);
  const baneado = usuario.baneadoEn !== null;
  return (
    <div className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="truncate">{usuario.nombre ?? "Sin nombre"}</span>
          {usuario.rol === "admin" && <Etiqueta tono="lapacho">Admin</Etiqueta>}
          {baneado && <Etiqueta tono="error">Suspendida</Etiqueta>}
          {esYo && <Etiqueta>Vos</Etiqueta>}
        </p>
        <p className="truncate text-[0.8125rem] text-tinta-2">
          {usuario.email ?? `ID ${usuario.id.slice(0, 8)}`} · desde {fechaCorta(usuario.creadoEn)}
          {baneado && usuario.baneadoMotivo && ` · Motivo: ${usuario.baneadoMotivo}`}
        </p>
      </div>
      {!esYo && usuario.rol !== "admin" && (
        <div>
          {baneado ? (
            <button type="button" onClick={() => ejecutar(() => cambiarBaneoUsuario(usuario.id, false))} aria-busy={pendiente || undefined} className={clasesBoton("monte", "chico")}>
              {pendiente && <Spinner />}
              Reactivar
            </button>
          ) : (
            <button type="button" onClick={() => setModal(true)} disabled={pendiente} className={clasesBoton("peligro", "chico")}>
              Suspender
            </button>
          )}
        </div>
      )}
      <ModalMotivo
        abierto={modal}
        titulo={`Suspender a ${usuario.nombre ?? "esta cuenta"}`}
        confirmar="Suspender"
        etiqueta="Motivo (queda en el registro)"
        motivosSugeridos={["Votos fraudulentos", "Reseñas ofensivas", "Spam", "Cuentas múltiples"]}
        pendiente={pendiente}
        alCerrar={() => setModal(false)}
        alConfirmar={(m) => ejecutar(() => cambiarBaneoUsuario(usuario.id, true, m), () => setModal(false))}
      />
    </div>
  );
}
