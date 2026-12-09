"use client";

// "Subí una foto": elegir, encuadrar (recorte 4:3) y subir. La foto se comprime
// en el navegador a ~150 KB antes de salir; queda pendiente hasta que un admin la apruebe.
// El texto del botón de envío incluye la aceptación de la licencia de uso.

import { Camera, Check, ImagePlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useParticipacion } from "@/components/participacion/Participacion";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import {
  cargarFoto,
  dibujarRecorte,
  ejeDeRecorte,
  ErrorFoto,
  liberarFoto,
  prepararFoto,
  subirFoto,
  type FotoCargada,
} from "@/lib/cliente/fotos";
import { abreviarNombre } from "@/lib/texto";
import { FOTOS_POR_DIA } from "@/lib/validacion/foto";

export const claseAccionFoto =
  "presionable inline-flex h-11 items-center justify-center gap-2 rounded-full border border-linea-2 bg-hoja px-4 text-[0.9375rem] font-bold hover:border-monte";

export function BotonSubirFoto({ lugarId, lugarNombre }: { lugarId: string; lugarNombre: string }) {
  const { sesion, listo } = useSesion();
  const { pedirIngreso, pedirConsentimiento } = useParticipacion();
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);

  function alTocar() {
    if (!listo) return;
    if (!sesion) {
      pedirIngreso();
      return;
    }
    if (sesion.baneado) {
      toast.error("Tu cuenta está suspendida y no puede subir fotos. Si creés que es un error, escribinos.");
      return;
    }
    pedirConsentimiento(() => setAbierto(true));
  }

  return (
    <>
      <button type="button" onClick={alTocar} className={claseAccionFoto}>
        <Camera className="size-4" aria-hidden="true" />
        Subí una foto
      </button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={`Subí una foto de ${lugarNombre}`} tituloVisible ancho="sm:max-w-[30rem]">
        <FormularioFoto lugarId={lugarId} alTerminar={() => setAbierto(false)} />
      </Modal>
    </>
  );
}

function FormularioFoto({ lugarId, alTerminar }: { lugarId: string; alTerminar: () => void }) {
  const { sesion } = useSesion();
  const { pedirIngreso, pedirConsentimiento } = useParticipacion();
  const [foto, setFoto] = useState<FotoCargada | null>(null);
  const [foco, setFoco] = useState(0.5);
  const [leyendo, setLeyendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviada, setEnviada] = useState(false);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const fotoActual = useRef<FotoCargada | null>(null);

  // Libera la imagen decodificada al cambiar de foto o cerrar.
  useEffect(() => {
    fotoActual.current = foto;
  }, [foto]);
  useEffect(
    () => () => {
      if (fotoActual.current) liberarFoto(fotoActual.current);
    },
    [],
  );

  // Vista previa del recorte: lo mismo que se va a publicar.
  useEffect(() => {
    if (foto && lienzo.current) dibujarRecorte(foto, foco, lienzo.current, 720);
  }, [foto, foco]);

  async function alElegir(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    setLeyendo(true);
    try {
      const nueva = await cargarFoto(archivo);
      setFoto((anterior) => {
        if (anterior) liberarFoto(anterior);
        return nueva;
      });
      setFoco(0.5);
    } catch (e) {
      setError(e instanceof ErrorFoto ? e.message : "No pudimos leer esa foto. Probá con otra.");
    } finally {
      setLeyendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  const enviar = useCallback(async () => {
    if (!foto) return;
    setEnviando(true);
    setError(null);
    try {
      const lista = await prepararFoto(foto, foco);
      const r = await subirFoto(lugarId, lista);
      if (r.ok) {
        setEnviada(true);
        return;
      }
      if (r.codigo === "sin_sesion") {
        pedirIngreso();
        return;
      }
      if (r.codigo === "sin_consentimiento") {
        pedirConsentimiento(() => void enviar());
        return;
      }
      setError(r.mensaje);
    } catch (e) {
      setError(e instanceof ErrorFoto ? e.message : "No pudimos subir la foto. Revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }, [foto, foco, lugarId, pedirIngreso, pedirConsentimiento]);

  if (enviada) {
    return (
      <div className="flex flex-col items-start gap-3 pt-2 pb-1" role="status">
        <span className="flex size-11 items-center justify-center rounded-full bg-ok-claro text-ok">
          <Check className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-[1.25rem]">Gracias, la vamos a revisar</h3>
        <p className="text-musgo">Si cumple con lo básico, aparece en la ficha en unos días. Podés seguir el estado en tu cuenta.</p>
        <button type="button" onClick={alTerminar} className="presionable mt-1 h-12 w-full rounded-full bg-monte px-5 font-bold text-white hover:bg-monte-2">
          Listo
        </button>
      </div>
    );
  }

  const eje = foto ? ejeDeRecorte(foto) : null;
  const nombreCredito = sesion ? abreviarNombre(sesion.nombre) : "tu nombre";

  return (
    <div className="flex flex-col gap-4 pt-1">
      <p className="-mt-1 text-musgo">
        Solo fotos que hayas sacado vos, sin personas reconocibles. Hasta {FOTOS_POR_DIA} por día; una por lugar a la vez.
      </p>

      <input
        ref={entrada}
        id="foto-archivo"
        type="file"
        accept="image/*"
        onChange={(e) => void alElegir(e.target.files?.[0])}
        className="sr-only"
        aria-describedby={error ? "foto-error" : undefined}
      />

      {foto ? (
        <div className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-tarjeta bg-durazno foto-borde">
            <canvas ref={lienzo} className="block aspect-[4/3] w-full object-cover" aria-label="Vista previa de la foto recortada" role="img" />
          </div>
          {eje && (
            <div>
              <label htmlFor="foto-encuadre" className="mb-1 block text-[0.9375rem] font-bold">
                Encuadre
              </label>
              <input
                id="foto-encuadre"
                type="range"
                min={0}
                max={100}
                value={Math.round(foco * 100)}
                onChange={(e) => setFoco(Number(e.target.value) / 100)}
                className="h-11 w-full accent-[var(--color-lapacho)]"
                aria-valuetext={eje === "horizontal" ? "Mover a izquierda o derecha" : "Mover hacia arriba o abajo"}
              />
              <p className="text-[0.8125rem] text-musgo">Se recorta a formato 4:3. Deslizá para elegir qué parte queda.</p>
            </div>
          )}
          <label htmlFor="foto-archivo" className="presionable flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-linea-2 px-4 font-bold hover:border-monte focus-within:outline-2">
            <ImagePlus className="size-4" aria-hidden="true" />
            Elegir otra
          </label>
        </div>
      ) : (
        <label
          htmlFor="foto-archivo"
          aria-busy={leyendo || undefined}
          className="presionable flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-tarjeta border-[1.5px] border-dashed border-linea-2 bg-cal-2/40 px-4 py-8 text-center hover:border-monte"
        >
          <ImagePlus className="size-7 text-musgo" aria-hidden="true" />
          <span className="font-bold">{leyendo ? "Leyendo la foto…" : "Elegir una foto"}</span>
          <span className="text-[0.8125rem] text-musgo">JPG, PNG o WebP, hasta 12 MB. La achicamos antes de subirla.</span>
        </label>
      )}

      {error && (
        <p id="foto-error" role="alert" className="rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void enviar()}
          disabled={!foto || enviando}
          aria-busy={enviando || undefined}
          className="presionable flex min-h-12 items-center justify-center gap-2 rounded-full bg-lapacho px-6 py-2 text-center font-bold text-white hover:bg-lapacho-hover disabled:cursor-not-allowed disabled:opacity-45 aria-busy:cursor-progress aria-busy:opacity-100"
        >
          {enviando && <span className="size-4 animate-girar rounded-full border-2 border-white border-r-transparent" aria-hidden="true" />}
          {enviando ? "Subiendo…" : "Subir foto y aceptar la licencia"}
        </button>
        <p className="text-[0.8125rem] text-musgo">
          Seguís siendo autor/a. Le das a Paraná Elige una licencia gratuita para mostrarla en el sitio (
          <Link href="/terminos#contenido" target="_blank" className="underline underline-offset-2 hover:text-monte">
            Términos, sección 5
          </Link>
          ). Se publica como “Foto de {nombreCredito}”.
        </p>
      </div>
    </div>
  );
}
