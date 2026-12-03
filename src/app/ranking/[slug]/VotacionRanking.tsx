"use client";

// Podio, lista y botones de voto del ranking.
// DEMOSTRACIÓN: el voto vive en el estado de la pantalla y no se envía a
// ningún lado. En la Fase 2 `votar()` llama a una Server Action que usa
// emitir_voto() en la base. El selector "Ver como" sólo existe en la demo
// para mostrar los distintos estados.

import Link from "next/link";
import { useCallback, useState } from "react";
import { BotonGoogleVisual } from "@/components/auth/BotonGoogle";
import { PanelIngreso } from "@/components/auth/PanelIngreso";
import { IlustracionPodioVacio } from "@/components/ilustraciones/Pequenas";
import { Boton } from "@/components/ui/Boton";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono } from "@/components/ui/Icono";
import { Medalla } from "@/components/ui/Medalla";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import { EstadoVacio, formatearNumero } from "@/components/ui/Varios";
import type { CategoriaDemo, PuestoRanking } from "@/lib/demo/datos";

type Vista = "visitante" | "sesion";
type EstadoVoto = "votar" | "cambiar" | "tu-voto" | "enviando";

export function VotacionRanking({ categoria, ranking }: { categoria: CategoriaDemo; ranking: PuestoRanking[] }) {
  const [vista, setVista] = useState<Vista>("sesion");
  const [miVoto, setMiVoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [modal, setModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const cerrarToast = useCallback(() => setToast(null), []);

  if (ranking.length === 0) {
    return (
      <EstadoVacio
        ilustracion={<IlustracionPodioVacio className="h-auto w-full" />}
        titulo="No hay resultados todavía"
        accion={
          <Boton href="/proponer" variante="primario" icono="mas">
            Proponer un lugar
          </Boton>
        }
      >
        Todavía no hay lugares en {categoria.titulo.toLowerCase()}. Si conocés uno, proponelo y puede ser
        el primero del ranking.
      </EstadoVacio>
    );
  }

  const conSesion = vista === "sesion";

  function estadoDe(slug: string): EstadoVoto {
    if (enviando === slug) return "enviando";
    if (conSesion && miVoto === slug) return "tu-voto";
    if (conSesion && miVoto) return "cambiar";
    return "votar";
  }

  function votar(slug: string) {
    if (!conSesion) {
      setModal(true);
      return;
    }
    if (miVoto === slug || enviando) return;
    const esCambio = miVoto !== null;
    setEnviando(slug);
    // Simula la ida y vuelta al servidor.
    window.setTimeout(() => {
      setMiVoto(slug);
      setEnviando(null);
      setToast(esCambio ? "Cambiaste tu voto" : "Tu voto está registrado");
    }, 700);
  }

  // Suma el voto de la demo al conteo, sin reordenar (para no mover la lista bajo el dedo).
  const puestos = ranking.map((p) => ({
    ...p,
    votos: p.votos + (conSesion && miVoto === p.lugar.slug ? 1 : 0),
  }));
  const [primero, segundo, tercero] = puestos;
  const resto = puestos.slice(3);
  const lugarVotado = puestos.find((p) => p.lugar.slug === miVoto)?.lugar;

  return (
    <>
      {/* ---------------------------------------- Estado y selector de demo */}
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <EstadoParticipacion
          vista={vista}
          lugarVotado={lugarVotado?.nombre ?? null}
          alIngresar={() => setModal(true)}
        />
        <div className="flex items-center gap-2 self-start text-[0.8125rem] lg:self-auto">
          <span className="font-semibold text-gris">Ver como</span>
          <div role="group" aria-label="Ver la página como" className="flex rounded-full bg-arena p-1">
            {(
              [
                ["visitante", "Visitante"],
                ["sesion", "Con sesión"],
              ] as const
            ).map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={vista === valor}
                onClick={() => setVista(valor)}
                className={`rounded-full px-3 py-1.5 font-semibold transition-colors ${
                  vista === valor ? "bg-white text-marino shadow-sm" : "text-gris hover:text-marino"
                }`}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------ Podio */}
      <h2 className="sr-only">Podio</h2>
      <ol className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-[1fr_1.25fr_1fr] lg:items-end">
        {primero && (
          <li className="col-span-2 lg:order-2 lg:col-span-1">
            <TarjetaPodio puesto={primero} destacado estado={estadoDe(primero.lugar.slug)} alVotar={votar} />
          </li>
        )}
        {segundo && (
          <li className="lg:order-1">
            <TarjetaPodio puesto={segundo} estado={estadoDe(segundo.lugar.slug)} alVotar={votar} />
          </li>
        )}
        {tercero && (
          <li className="lg:order-3">
            <TarjetaPodio puesto={tercero} estado={estadoDe(tercero.lugar.slug)} alVotar={votar} />
          </li>
        )}
      </ol>

      {/* ------------------------------------------------------------ Resto */}
      {resto.length > 0 && (
        <section className="mt-10" aria-labelledby="t-resto">
          <h2 id="t-resto" className="mb-4 text-[1.375rem] font-black">
            El resto del ranking
          </h2>
          <ol className="flex flex-col gap-2.5" start={4}>
            {resto.map((p) => (
              <li key={p.lugar.slug}>
                <FilaRanking puesto={p} estado={estadoDe(p.lugar.slug)} alVotar={votar} />
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="mt-10 flex flex-col items-start gap-3 rounded-tarjeta bg-white p-5 ring-1 ring-linea sm:flex-row sm:items-center sm:justify-between">
        <p className="text-gris">¿Falta tu favorito en {categoria.titulo.toLowerCase()}?</p>
        <Boton href="/proponer" variante="contorno" tamano="chico" icono="mas">
          Proponer un lugar
        </Boton>
      </div>

      <Modal abierto={modal} alCerrar={() => setModal(false)} titulo="Iniciar sesión">
        <PanelIngreso>
          <BotonGoogleVisual href={`/ingresar?siguiente=/ranking/${categoria.slug}`} />
        </PanelIngreso>
      </Modal>

      <Toast mensaje={toast} alCerrar={cerrarToast} />
    </>
  );
}

// ---------------------------------------------------------------------------

function EstadoParticipacion({
  vista,
  lugarVotado,
  alIngresar,
}: {
  vista: Vista;
  lugarVotado: string | null;
  alIngresar: () => void;
}) {
  if (vista === "visitante") {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-tarjeta bg-white py-2.5 pr-2.5 pl-4 ring-1 ring-linea">
        <Icono nombre="usuario" className="size-5 text-gris" />
        <p className="font-semibold">Iniciá sesión para votar en esta categoría.</p>
        <button
          type="button"
          onClick={alIngresar}
          className="rounded-full bg-marino px-4 py-2 text-[0.9375rem] font-bold text-white hover:bg-marino-suave"
        >
          Iniciar sesión
        </button>
      </div>
    );
  }
  if (!lugarVotado) {
    return (
      <div className="flex items-center gap-3 rounded-tarjeta bg-amarillo-claro px-4 py-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amarillo text-marino">
          <Icono nombre="voto" className="size-4" />
        </span>
        <p>
          <strong className="font-bold">Todavía no votaste.</strong>{" "}
          <span className="text-marino/80">Elegí tu favorito: tenés un voto en esta categoría.</span>
        </p>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-tarjeta bg-verde-claro px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-verde text-marino">
        <Icono nombre="check" className="size-4" />
      </span>
      <p>
        <strong className="font-bold">Ya votaste por {lugarVotado}.</strong>{" "}
        <span className="text-marino/80">Podés cambiar tu voto mientras dure la temporada.</span>
      </p>
    </div>
  );
}

function BotonVoto({
  estado,
  nombre,
  alVotar,
  enfasis,
  className = "",
}: {
  estado: EstadoVoto;
  nombre: string;
  alVotar: () => void;
  /** En el podio el botón es naranja; en la lista, con contorno. */
  enfasis: boolean;
  className?: string;
}) {
  if (estado === "tu-voto") {
    return (
      <button
        type="button"
        aria-pressed="true"
        aria-label={`Tu voto: ${nombre}`}
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-full bg-verde px-5 font-bold text-marino motion-safe:animate-[latido_420ms_ease-out] ${className}`}
      >
        <Icono nombre="check" className="size-5" />
        Tu voto
      </button>
    );
  }
  const texto = estado === "cambiar" ? "Votar este" : "Votar";
  return (
    <Boton
      variante={enfasis && estado !== "cambiar" ? "primario" : "contorno"}
      tamano="medio"
      cargando={estado === "enviando"}
      onClick={alVotar}
      aria-label={`${texto}: ${nombre}`}
      className={`${enfasis || estado === "enviando" ? "" : "!h-12 !text-base"} ${className}`}
    >
      {estado === "enviando" ? "Votando…" : texto}
    </Boton>
  );
}

function TarjetaPodio({
  puesto,
  destacado = false,
  estado,
  alVotar,
}: {
  puesto: PuestoRanking;
  destacado?: boolean;
  estado: EstadoVoto;
  alVotar: (slug: string) => void;
}) {
  const { lugar, votos, posicion, porcentaje } = puesto;
  const esMiVoto = estado === "tu-voto";
  return (
    <article
      className={`relative flex h-full flex-col overflow-hidden rounded-tarjeta bg-white transition-shadow ${
        esMiVoto ? "ring-[3px] ring-verde" : destacado ? "shadow-tarjeta ring-[3px] ring-amarillo" : "ring-1 ring-linea"
      }`}
    >
      {destacado && (
        <p className="flex items-center justify-center gap-1.5 bg-amarillo py-1.5 text-[0.8125rem] font-extrabold">
          <Icono nombre="corona" className="size-4" />
          Va primero
        </p>
      )}
      <Link href={`/lugar/${lugar.slug}`} className="group relative block">
        <FotoEjemplo
          icono={lugar.icono}
          variante={posicion}
          className={`w-full ${destacado ? "aspect-[16/10] lg:aspect-[4/3]" : "aspect-[4/3]"}`}
        />
        <Medalla
          posicion={posicion as 1 | 2 | 3}
          tamano={destacado ? "grande" : "media"}
          className="absolute top-2.5 left-2.5 drop-shadow-sm"
        />
      </Link>
      <div className={`flex flex-1 flex-col gap-1 ${destacado ? "p-4 sm:p-5" : "p-3 sm:p-4"}`}>
        <h3 className={`leading-tight font-extrabold ${destacado ? "text-[1.5rem]" : "text-[1.0625rem] sm:text-[1.1875rem]"}`}>
          <Link href={`/lugar/${lugar.slug}`} className="hover:underline hover:decoration-2 hover:underline-offset-4">
            {lugar.nombre}
          </Link>
        </h3>
        <p className="flex items-center gap-1 text-[0.875rem] text-gris">
          <Icono nombre="ubicacion" className="size-4" />
          {lugar.barrio}
        </p>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className={`font-titulo font-black ${destacado ? "text-[1.75rem]" : "text-[1.25rem]"}`}>
            {formatearNumero(votos)}
            <span className="ml-1 font-sans text-[0.8125rem] font-semibold text-gris">votos</span>
          </span>
          <span className="text-[0.875rem] font-semibold text-gris">{porcentaje}%</span>
        </div>
        <BarraPorcentaje porcentaje={porcentaje} tono={destacado ? "bg-amarillo" : "bg-celeste"} />
        <div className="mt-auto pt-4">
          <BotonVoto
            estado={estado}
            nombre={lugar.nombre}
            alVotar={() => alVotar(lugar.slug)}
            enfasis={destacado}
            className="w-full"
          />
        </div>
      </div>
    </article>
  );
}

function FilaRanking({
  puesto,
  estado,
  alVotar,
}: {
  puesto: PuestoRanking;
  estado: EstadoVoto;
  alVotar: (slug: string) => void;
}) {
  const { lugar, votos, posicion, porcentaje } = puesto;
  return (
    <article
      className={`flex items-center gap-3 rounded-tarjeta bg-white p-2.5 pr-3 transition-shadow sm:gap-4 sm:p-3 sm:pr-4 ${
        estado === "tu-voto" ? "ring-[3px] ring-verde" : "ring-1 ring-linea"
      }`}
    >
      <span className="w-7 shrink-0 text-center font-titulo text-[1.25rem] font-black text-gris sm:w-9 sm:text-[1.5rem]">
        {posicion}
      </span>
      <Link href={`/lugar/${lugar.slug}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
        <FotoEjemplo icono={lugar.icono} variante={posicion} etiqueta={false} className="size-14 rounded-medio sm:size-16" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="truncate text-[1rem] leading-tight font-extrabold sm:text-[1.0625rem]">
          <Link href={`/lugar/${lugar.slug}`} className="hover:underline hover:underline-offset-4">
            {lugar.nombre}
          </Link>
        </h3>
        <p className="flex items-center gap-2 text-[0.8125rem] text-gris">
          <span className="truncate">{lugar.barrio}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 font-semibold text-marino">{formatearNumero(votos)} votos</span>
        </p>
        <BarraPorcentaje porcentaje={porcentaje} tono="bg-celeste" className="hidden sm:block" />
      </div>
      <BotonVoto estado={estado} nombre={lugar.nombre} alVotar={() => alVotar(lugar.slug)} enfasis={false} className="!h-11 !px-4" />
    </article>
  );
}

function BarraPorcentaje({ porcentaje, tono, className = "" }: { porcentaje: number; tono: string; className?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-arena ${className}`} aria-hidden="true">
      <div className={`h-full rounded-full ${tono} transition-[width] duration-500`} style={{ width: `${Math.max(porcentaje, 3)}%` }} />
    </div>
  );
}
