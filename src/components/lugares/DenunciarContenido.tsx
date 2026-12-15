"use client";

// Denuncia de una foto o de una reseña publicada. Va a /admin/reportes (tabla reportes).

import { Flag } from "lucide-react";
import { useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useParticipacion } from "@/components/participacion/Participacion";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { denunciarFoto } from "@/lib/acciones/participacion";
import { denunciarResena } from "@/lib/acciones/resenas";
import { MOTIVOS_DENUNCIA, type MotivoDenuncia } from "@/lib/validacion/foto";
import { MOTIVOS_DENUNCIA_RESENA, type MotivoDenunciaResena } from "@/lib/validacion/resena";

type Tipo = "foto" | "resena";

const COPIA = {
  foto: { boton: "Denunciar foto", titulo: "Denunciar esta foto", pregunta: "¿Qué pasa con la foto?", motivos: MOTIVOS_DENUNCIA },
  resena: { boton: "Denunciar", titulo: "Denunciar esta reseña", pregunta: "¿Qué pasa con la reseña?", motivos: MOTIVOS_DENUNCIA_RESENA },
} as const;

export function BotonDenunciar({ tipo, id, etiqueta }: { tipo: Tipo; id: string; etiqueta?: string }) {
  const { sesion, listo, perfilListo } = useSesion();
  const { pedirIngreso, pedirConsentimiento } = useParticipacion();
  const [abierto, setAbierto] = useState(false);
  const copia = COPIA[tipo];

  function alTocar() {
    if (!listo) return;
    if (!sesion) {
      pedirIngreso({ para: "denunciar" });
      return;
    }
    if (!perfilListo) return;
    pedirConsentimiento(() => setAbierto(true));
  }

  return (
    <>
      <button
        type="button"
        onClick={alTocar}
        aria-label={etiqueta}
        className="presionable inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[0.875rem] text-musgo hover:bg-cal-2 hover:text-monte"
      >
        <Flag className="size-4" aria-hidden="true" />
        {copia.boton}
      </button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={copia.titulo} tituloVisible ancho="sm:max-w-[26rem]">
        <FormularioDenuncia tipo={tipo} id={id} alTerminar={() => setAbierto(false)} />
      </Modal>
    </>
  );
}

function FormularioDenuncia({ tipo, id, alTerminar }: { tipo: Tipo; id: string; alTerminar: () => void }) {
  const toast = useToast();
  const copia = COPIA[tipo];
  const [motivo, setMotivo] = useState("");
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar() {
    if (!motivo) {
      setError("Elegí un motivo.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const r =
        tipo === "foto"
          ? await denunciarFoto(id, motivo as MotivoDenuncia, detalle)
          : await denunciarResena(id, motivo as MotivoDenunciaResena, detalle);
      if (r.ok) {
        toast.exito(r.mensaje);
        alTerminar();
        return;
      }
      setError(r.mensaje);
    } catch {
      setError("No pudimos enviar la denuncia. Revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!enviando) void enviar();
      }}
      className="flex flex-col gap-4 pt-1"
    >
      <fieldset>
        <legend className={claseEtiquetaCampo}>{copia.pregunta}</legend>
        <div className="flex flex-col gap-1">
          {copia.motivos.map((m) => (
            <label key={m.valor} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-medio px-2 hover:bg-cal-2">
              <input
                type="radio"
                name={`motivo-denuncia-${id}`}
                value={m.valor}
                checked={motivo === m.valor}
                onChange={() => {
                  setMotivo(m.valor);
                  setError(null);
                }}
                className="size-5 shrink-0 accent-[var(--color-lapacho)]"
              />
              {m.texto}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`denuncia-detalle-${id}`} className={claseEtiquetaCampo}>
          Más detalle <span className="font-normal text-musgo">(opcional)</span>
        </label>
        <textarea id={`denuncia-detalle-${id}`} value={detalle} onChange={(e) => setDetalle(e.target.value)} rows={3} maxLength={300} className={`${claseCampo} resize-none`} />
      </div>
      {error && (
        <p role="alert" className="rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-busy={enviando || undefined}
        className="presionable flex h-12 items-center justify-center gap-2 rounded-full bg-monte px-6 font-bold text-white hover:bg-monte-2 aria-busy:cursor-progress"
      >
        {enviando && <span className="size-4 animate-girar rounded-full border-2 border-white border-r-transparent" aria-hidden="true" />}
        {enviando ? "Enviando…" : "Enviar denuncia"}
      </button>
    </form>
  );
}
