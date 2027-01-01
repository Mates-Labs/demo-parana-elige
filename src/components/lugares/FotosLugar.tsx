"use client";

// Galería de la ficha: escenario de proporción fija con las fotos apiladas (cambiar de foto
// no remonta nada ni deja el recuadro vacío), flechas, swipe, teclado, miniaturas y crédito.
// Solo la foto activa y sus vecinas (anterior y siguiente) tienen imagen montada: las demás
// se montan cuando se acercan y quedan, así no se bajan todas al abrir la ficha.

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FotoPortada, useFotoPortada } from "@/components/portada/FotoPortada";
import { CreditosFotos } from "@/components/ui/CreditosFotos";
import { creditoDeFoto } from "@/lib/creditos-fotos";
import { fotoDePortada, rutaFotoPortada } from "@/lib/fotos-portada";
import { BotonDenunciar } from "./DenunciarContenido";
import { BotonSubirFoto } from "./SubirFoto";
import type { Foto } from "@/lib/tipos";

const SIZES = "(min-width: 1024px) 600px, 100vw";
const ENLACE =
  "relative underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3.5 after:content-[''] hover:text-monte";

/** Entre 1,2 y 1,9 de proporción la foto llena el recuadro 4:3 recortando poco; fuera de ahí se muestra entera. */
function seMuestraEntera(f: Foto) {
  if (!f.ancho || !f.alto) return false;
  const r = f.ancho / f.alto;
  return r < 1.2 || r > 1.9;
}

function Enlace({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={ENLACE}>
      {children}
    </a>
  );
}

function Credito({ foto }: { foto: Foto }) {
  const c = creditoDeFoto(foto);
  if (!c) return null;
  if (c.tipo === "usuario") return <>Foto de {c.autor}</>;
  return (
    <>
      Foto: {c.fuenteUrl ? <Enlace href={c.fuenteUrl}>{c.autor}</Enlace> : c.autor}
      {c.licencia && (
        <>
          {" · "}
          {c.licenciaUrl ? <Enlace href={c.licenciaUrl}>{c.licencia}</Enlace> : c.licencia}
        </>
      )}
      {c.commons && " · vía Wikimedia Commons · Recortada y reducida"}
    </>
  );
}

export function FotosLugar({
  lugarId,
  nombre,
  fotos,
  ilustracion,
  seccion,
}: {
  lugarId: string;
  nombre: string;
  fotos: Foto[];
  ilustracion: string;
  seccion?: string;
}) {
  const total = fotos.length;
  const [indice, setIndice] = useState(0);
  // Foto que se ve ahora: queda la anterior hasta que la nueva termina de bajar.
  const [visible, setVisible] = useState(0);
  // Foto que se veía antes: queda opaca debajo mientras la nueva aparece encima.
  const [previa, setPrevia] = useState<number | null>(null);
  const [listas, setListas] = useState<ReadonlySet<number>>(new Set());
  const [fallan, setFallan] = useState<ReadonlySet<number>>(new Set());
  // Las miniaturas fallan por su cuenta (otro tamaño, otro pedido): no afectan a la foto grande.
  const [fallanMini, setFallanMini] = useState<ReadonlySet<number>>(new Set());
  // Fotos con imagen montada: la activa y sus vecinas; una vez montada queda (no se vuelve a pedir).
  const [montadas, setMontadas] = useState<ReadonlySet<number>>(() => new Set(total > 1 ? [0, 1, total - 1] : [0]));
  const [desborde, setDesborde] = useState({ izq: false, der: false });
  const miniaturas = useRef<HTMLUListElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  // Respaldo cuando el lugar no tiene foto o la suya no carga.
  const ilustrativa = fotoDePortada(ilustracion, seccion);
  const sinFoto = useFotoPortada(null, ilustracion, seccion);

  // Si la foto elegida ya bajó se muestra; si no, sigue la anterior hasta que baje.
  const mostrar = listas.has(indice) ? indice : visible;
  if (mostrar !== visible) {
    setPrevia(visible);
    setVisible(mostrar);
  }

  const ir = useCallback(
    (destino: number) => {
      if (total > 1) setIndice(((destino % total) + total) % total);
    },
    [total],
  );

  // next/image vuelve a disparar onLoad y onError de lo que terminó antes de hidratar.
  const sumar = (i: number) => (s: ReadonlySet<number>) => (s.has(i) ? s : new Set(s).add(i));
  const marcarLista = (i: number) => setListas(sumar(i));

  // Al cambiar de foto se montan la nueva y sus vecinas (con vuelta al principio y al final).
  const vecinas = [indice, (indice + 1) % total, (indice - 1 + total) % total];
  if (total > 0 && vecinas.some((v) => !montadas.has(v))) setMontadas((m) => new Set([...m, ...vecinas]));

  // Qué lado de la tira de miniaturas tiene más fotos fuera de la vista (para los fundidos de borde).
  const medirTira = useCallback(() => {
    const ul = miniaturas.current;
    if (!ul) return;
    const izq = ul.scrollLeft > 2;
    const der = ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 2;
    setDesborde((d) => (d.izq === izq && d.der === der ? d : { izq, der }));
  }, []);
  useEffect(() => {
    const ul = miniaturas.current;
    if (!ul) return;
    medirTira();
    const ro = new ResizeObserver(medirTira);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [medirTira, total]);

  // La miniatura activa queda a la vista dentro de su tira (sin mover la página).
  useEffect(() => {
    const ul = miniaturas.current;
    const btn = ul?.querySelectorAll("button")[indice];
    if (!ul || !btn) return;
    const izq = btn.offsetLeft; // relativo a la tira, que es `relative`
    const objetivo = izq - (ul.clientWidth - btn.offsetWidth) / 2;
    ul.scrollTo({ left: objetivo, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [indice]);

  if (total === 0) {
    return (
      <figure className="min-w-0">
        <div className="relative aspect-[4/3] overflow-hidden rounded-tarjeta bg-durazno foto-borde">
          <FotoPortada foto={sinFoto} alt={`Foto ilustrativa: ${ilustrativa.descripcion}`} sizes={SIZES} />
        </div>
        <figcaption className="mt-2 text-[0.8125rem] leading-snug text-musgo">
          <strong className="text-monte">Foto ilustrativa.</strong> Todavía no hay foto de este lugar. ¿Tenés una?
        </figcaption>
        <CreditosFotos className="mt-1" fotos={[ilustrativa]} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <BotonSubirFoto lugarId={lugarId} lugarNombre={nombre} />
        </div>
      </figure>
    );
  }

  const actual = fotos[mostrar] ?? fotos[0];
  const alt = (f: Foto) => f.textoAlt ?? nombre;

  function alTeclear(e: KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      ir(indice - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      ir(indice + 1);
    }
  }
  function alBajar(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    toque.current = { x: e.clientX, y: e.clientY };
  }
  function alSoltar(e: PointerEvent) {
    const t = toque.current;
    toque.current = null;
    if (!t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) ir(indice + (dx < 0 ? 1 : -1));
  }

  return (
    <figure className="min-w-0" role="group" aria-roledescription="galería" aria-label={`Fotos de ${nombre}`} onKeyDown={alTeclear}>
      <div
        className="relative aspect-[4/3] touch-pan-y overflow-hidden rounded-tarjeta bg-durazno foto-borde select-none"
        onPointerDown={alBajar}
        onPointerUp={alSoltar}
        onPointerCancel={() => (toque.current = null)}
      >
        {fotos.map((f, i) => {
          const entera = seMuestraEntera(f);
          const activa = i === mostrar;
          const montada = montadas.has(i) || activa;
          return (
            <div
              key={f.id}
              aria-hidden={!activa || undefined}
              className={`absolute inset-0 bg-durazno ${activa || i === previa ? "opacity-100" : "opacity-0"} ${activa ? "z-[1]" : ""} ${activa && previa !== null ? "foto-aparece" : ""}`}
            >
              {fallan.has(i) ? (
                <Image src={rutaFotoPortada(ilustrativa)} alt={`Foto ilustrativa: ${ilustrativa.descripcion}`} fill sizes={SIZES} className="object-cover" />
              ) : !montada ? null : (
                <>
                  {entera && (
                    <Image src={f.url} alt="" fill sizes="120px" aria-hidden="true" className="scale-125 object-cover opacity-40 blur-2xl" />
                  )}
                  <Image
                    src={f.url}
                    alt={alt(f)}
                    fill
                    sizes={SIZES}
                    priority={i === 0}
                    onLoad={() => marcarLista(i)}
                    onError={() => {
                      setFallan(sumar(i));
                      marcarLista(i);
                    }}
                    className={entera ? "object-contain" : "object-cover"}
                  />
                </>
              )}
            </div>
          );
        })}

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => ir(indice - 1)}
              aria-label="Foto anterior"
              className="presionable absolute top-1/2 left-2 z-[2] flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-monte/65 text-white backdrop-blur-sm transition-colors hover:bg-monte/85"
            >
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => ir(indice + 1)}
              aria-label="Foto siguiente"
              className="presionable absolute top-1/2 right-2 z-[2] flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-monte/65 text-white backdrop-blur-sm transition-colors hover:bg-monte/85"
            >
              <ChevronRight className="size-6" aria-hidden="true" />
            </button>
            <p
              aria-hidden="true"
              className="absolute right-2 bottom-2 z-[2] rounded-full bg-monte/65 px-2.5 py-1 text-[0.8125rem] leading-none font-medium text-white tabular-nums"
            >
              {indice + 1} / {total}
            </p>
          </>
        )}
      </div>

      {total > 1 && (
        <>
          <p className="sr-only" aria-live="polite">
            Foto {indice + 1} de {total}
          </p>
          <ul
            ref={miniaturas}
            onScroll={medirTira}
            aria-label="Fotos del lugar"
            data-izq={desborde.izq || undefined}
            data-der={desborde.der || undefined}
            className="miniaturas-tira relative -mx-1 mt-1 flex scroll-px-10 gap-2 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {fotos.map((f, i) => (
              <li key={f.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => ir(i)}
                  aria-label={`Ver foto ${i + 1} de ${total}: ${alt(f)}`}
                  aria-current={i === indice || undefined}
                  className="presionable relative block size-16 overflow-hidden rounded-medio ring-2 ring-transparent transition-shadow aria-[current=true]:ring-lapacho"
                >
                  {fallanMini.has(i) ? (
                    <Image src={rutaFotoPortada(ilustrativa)} alt="" fill sizes="64px" className="object-cover" />
                  ) : (
                    <Image src={f.url} alt="" fill sizes="64px" onError={() => setFallanMini(sumar(i))} className="object-cover" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <figcaption className="mt-2 min-h-[3lh] text-[0.8125rem] leading-snug text-musgo sm:min-h-[2lh]">
        {fallan.has(mostrar) ? "Foto ilustrativa" : <Credito foto={actual} />}
      </figcaption>
      {(fallan.size > 0 || fallanMini.size > 0) && <CreditosFotos className="mt-1" fotos={[ilustrativa]} />}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <BotonSubirFoto lugarId={lugarId} lugarNombre={nombre} />
        <BotonDenunciar tipo="foto" id={actual.id} />
      </div>
    </figure>
  );
}
