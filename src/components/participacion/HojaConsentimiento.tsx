"use client";

// Primer voto (o primer ingreso): aceptar los Términos y confirmar que la persona
// tiene 18 años o más. Se guarda en su perfil con la versión de los Términos.

import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";

export function HojaConsentimiento({
  abierto,
  enviando,
  error,
  alAceptar,
  alCerrar,
}: {
  abierto: boolean;
  enviando: boolean;
  error: string | null;
  alAceptar: () => void;
  alCerrar: () => void;
}) {
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo="Antes de votar" tituloVisible ancho="sm:max-w-[26rem]">
      <FormularioConsentimiento enviando={enviando} error={error} alAceptar={alAceptar} alCerrar={alCerrar} />
    </Modal>
  );
}

// Componente aparte: el Modal desmonta su contenido al cerrar, así los checks arrancan vacíos cada vez.
function FormularioConsentimiento({
  enviando,
  error,
  alAceptar,
  alCerrar,
}: {
  enviando: boolean;
  error: string | null;
  alAceptar: () => void;
  alCerrar: () => void;
}) {
  const [mayor, setMayor] = useState(false);
  const [terminos, setTerminos] = useState(false);
  const completo = mayor && terminos;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (completo && !enviando) alAceptar();
      }}
      className="flex flex-col gap-4 pt-1"
    >
      <p className="text-musgo">Necesitamos dos confirmaciones, una sola vez. Después votás en un toque.</p>

      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" checked={mayor} onChange={(e) => setMayor(e.target.checked)} className="mt-1 size-5 shrink-0 accent-lapacho" />
        <span>Tengo 18 años o más.</span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" checked={terminos} onChange={(e) => setTerminos(e.target.checked)} className="mt-1 size-5 shrink-0 accent-lapacho" />
        <span>
          Leí y acepto los{" "}
          <Link href="/terminos" target="_blank" className="font-bold text-lapacho-oscuro underline underline-offset-2">
            Términos y condiciones
          </Link>{" "}
          y la{" "}
          <Link href="/privacidad" target="_blank" className="font-bold text-lapacho-oscuro underline underline-offset-2">
            Política de privacidad
          </Link>
          , incluido el tratamiento de mis datos y su transferencia internacional.
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button
          type="submit"
          disabled={!completo || enviando}
          aria-busy={enviando || undefined}
          className="presionable flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-lapacho px-6 font-bold text-white hover:bg-lapacho-hover disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress"
        >
          {enviando && <span className="size-4 animate-girar rounded-full border-2 border-white border-r-transparent" aria-hidden="true" />}
          {enviando ? "Guardando…" : "Aceptar y continuar"}
        </button>
        <button type="button" onClick={alCerrar} disabled={enviando} className="presionable h-12 rounded-full px-5 font-bold text-musgo hover:bg-cal hover:text-monte">
          Ahora no
        </button>
      </div>
    </form>
  );
}
