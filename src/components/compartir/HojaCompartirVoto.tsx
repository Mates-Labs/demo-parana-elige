"use client";

// Festejo después de votar: vista previa de la historia y las formas de compartirla.
// El voto ya está hecho: cerrar esta hoja (o el menú del teléfono) no cambia nada.

import { Download, Link2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Modal } from "@/components/ui/Modal";
import { copiarEnlace, esWebShareDisponible } from "@/lib/compartir";
import { nombreArchivoHistoria, textoCompartirVoto, urlCompartirVoto, urlImagenHistoria } from "@/lib/historia";
import { olvidarImagenHistoria, useImagenHistoria } from "./imagenHistoria";

export type VotoCompartible = { lugarNombre: string; lugarSlug: string; categoriaNombre: string; categoriaSlug: string };

export function HojaCompartirVoto({ voto, alCerrar }: { voto: VotoCompartible | null; alCerrar: () => void }) {
  return (
    <Modal abierto={voto !== null} alCerrar={alCerrar} titulo={voto ? `Voté por ${voto.lugarNombre}` : "Compartir mi voto"} tituloVisible ancho="sm:max-w-[42rem]">
      {voto && <Contenido voto={voto} alCerrar={alCerrar} />}
    </Modal>
  );
}

function Contenido({ voto, alCerrar }: { voto: VotoCompartible; alCerrar: () => void }) {
  const url = urlImagenHistoria(voto.lugarSlug, voto.categoriaSlug);
  const nombreArchivo = nombreArchivoHistoria(voto.lugarSlug);
  const imagen = useImagenHistoria(url, nombreArchivo);
  const enlace = urlCompartirVoto(voto.categoriaSlug);
  const [aviso, setAviso] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [manual, setManual] = useState(false);
  const [compartiendo, setCompartiendo] = useState(false);

  // Al cerrar se descarta: la próxima vez se pide la imagen con el puesto actualizado.
  useEffect(() => () => olvidarImagenHistoria(url), [url]);

  const lista = imagen.estado === "lista" ? imagen : null;
  const puedeCompartir = lista !== null && esWebShareDisponible() && navigator.canShare?.({ files: [lista.archivo] }) === true;
  // Mientras carga se asume que el celular puede compartir, para que el botón principal no cambie de nombre.
  const ofreceCompartir = puedeCompartir || (imagen.estado === "cargando" && esWebShareDisponible());

  async function compartirHistoria() {
    if (!lista || compartiendo) return;
    setAviso(null);
    setCompartiendo(true);
    try {
      // Sin awaits antes de share(): el gesto tiene que seguir vigente (iOS).
      await navigator.share({ files: [lista.archivo], text: `${textoCompartirVoto({ nombre: voto.lugarNombre, categoria: voto.categoriaNombre })} ${enlace}` });
    } catch (e) {
      // Cerrar el menú del teléfono no es un error.
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setAviso("No pudimos abrir el menú para compartir. Descargá la imagen y subila desde Instagram.");
      }
    } finally {
      setCompartiendo(false);
    }
  }

  async function copiar() {
    if (await copiarEnlace(enlace)) {
      setCopiado(true);
      setManual(false);
    } else {
      setManual(true);
    }
  }

  const descarga = (principal: boolean) => {
    const clases = `${clasesBoton(principal ? "primario" : "contorno", principal ? "grande" : "medio")} w-full`;
    const contenido = (
      <>
        <Download className="size-[1.125rem]" aria-hidden="true" />
        Descargar imagen
      </>
    );
    return lista ? (
      <a href={lista.vista} download={nombreArchivo} className={clases}>
        {contenido}
      </a>
    ) : (
      <button type="button" disabled className={clases}>
        {contenido}
      </button>
    );
  };

  return (
    <div className="grid gap-x-7 gap-y-4 pt-1 sm:grid-cols-[auto_minmax(0,1fr)]">
      <p className="text-musgo sm:hidden">Tu voto ya cuenta. Subilo a tu historia e invitá a votar.</p>

      {/* Con error no hay imagen: la caja deja el 9:16 para que el botón tenga aire. */}
      <div
        className={`mx-auto overflow-hidden rounded-medio bg-durazno sm:row-span-2 ${
          imagen.estado === "error" ? "w-full py-6 sm:h-[26rem] sm:w-[14.625rem]" : "aspect-[9/16] h-[min(33dvh,22rem)] shadow-flotante sm:h-[26rem]"
        }`}
      >
        {lista ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob local: no pasa por el optimizador
          <img src={lista.vista} alt={`Imagen para tu historia: voté por ${voto.lugarNombre} en ${voto.categoriaNombre}`} className="size-full object-cover foto-borde motion-safe:animate-[aparecer_240ms_var(--ease-salida)]" />
        ) : imagen.estado === "error" ? (
          <div className="flex size-full flex-col items-center justify-center gap-3 px-5 text-center">
            <p role="alert" className="text-[0.875rem] font-bold text-monte">No pudimos armar la imagen.</p>
            <button type="button" onClick={imagen.reintentar} className={clasesBoton("monte", "medio")}>
              Probar de nuevo
            </button>
          </div>
        ) : (
          <div role="status" className="esqueleto flex size-full flex-col items-center justify-center gap-2 !bg-durazno text-monte">
            <Spinner className="size-6" />
            <span className="text-[0.875rem] font-bold">Armando tu historia</span>
          </div>
        )}
      </div>

      <p className="hidden self-end text-[1.0625rem] text-musgo sm:block">Tu voto ya cuenta. Subilo a tu historia e invitá a votar.</p>

      <div className="flex flex-col gap-2">
        {ofreceCompartir ? (
          <>
            <button type="button" onClick={compartirHistoria} disabled={!lista} className={`${clasesBoton("primario", "grande")} w-full`}>
              <Share2 className="size-[1.125rem]" aria-hidden="true" />
              Compartir en mi historia
            </button>
            {descarga(false)}
          </>
        ) : (
          descarga(true)
        )}
        <button type="button" onClick={copiar} className={`${clasesBoton("contorno", "medio")} w-full`}>
          <Link2 className="size-[1.125rem]" aria-hidden="true" />
          {copiado ? "Enlace copiado" : "Copiar enlace"}
        </button>
        <p role="status" className="text-center text-[0.875rem] leading-snug text-musgo">
          {copiado ? "Listo. Pegalo en el sticker de enlace de Instagram." : "Pegá el enlace en el sticker de enlace de Instagram."}
        </p>
        {manual && (
          <label className="text-[0.875rem] font-bold">
            Copialo acá:
            <input readOnly value={enlace} onFocus={(e) => e.currentTarget.select()} className="mt-1 h-12 w-full rounded-medio border border-linea-2 bg-cal px-3 text-base font-normal text-monte" />
          </label>
        )}
        {aviso && (
          <p role="alert" className="rounded-medio bg-aviso-claro px-3 py-2 text-[0.875rem] text-aviso">
            {aviso}
          </p>
        )}
        <button type="button" onClick={alCerrar} className="presionable h-11 rounded-full font-bold text-musgo hover:bg-cal hover:text-monte">
          Ahora no
        </button>
      </div>
    </div>
  );
}
