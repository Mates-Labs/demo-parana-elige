// Armazón de las páginas legales: título, versión, aviso del titular (mientras falten
// datos de registro), índice con anclas y secciones numeradas. Lectura cómoda a 16px+.

import Link from "next/link";
import type { ReactNode } from "react";
import { Contenedor } from "@/components/ui/Varios";
import { AVISO_TITULAR_PENDIENTE, LEGAL, datosTitularCompletos } from "@/lib/legal";

export type SeccionIndice = { id: string; titulo: string };

export function PaginaLegal({
  titulo,
  introduccion,
  secciones,
  mostrarVersion = true,
  children,
}: {
  titulo: string;
  introduccion: string;
  secciones: SeccionIndice[];
  mostrarVersion?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="flex-1 pb-20">
      <Contenedor className="pt-6 sm:pt-10">
        <div className="max-w-[33rem]">
        <h1 className="text-[1.875rem] leading-tight sm:text-[2.5rem]">{titulo}</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-musgo">{introduccion}</p>
        <p className="mt-3 text-[0.9375rem] text-musgo">
          Última actualización: <time dateTime={LEGAL.actualizadoISO}>{LEGAL.actualizado}</time>
          {mostrarVersion && <> · Versión {LEGAL.version}</>}
        </p>

        {!datosTitularCompletos() && (
          <p role="note" className="mt-5 rounded-tarjeta bg-aviso-claro px-5 py-4 text-[0.9375rem] font-semibold text-aviso">
            {AVISO_TITULAR_PENDIENTE}
          </p>
        )}

        <nav aria-label="En esta página" className="mt-6 rounded-tarjeta border border-linea bg-hoja px-5 py-4">
          <p className="text-[0.9375rem] font-bold text-monte">En esta página</p>
          <ol className="mt-2 grid gap-x-6 gap-y-0.5 text-[1rem] sm:grid-cols-2">
            {secciones.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex min-h-11 items-center gap-2 text-lapacho-oscuro underline-offset-4 hover:underline">
                  <span className="w-6 shrink-0 text-musgo">{i + 1}.</span>
                  <span>{s.titulo}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 flex flex-col gap-10">{children}</div>

        <p className="mt-12 border-t border-linea pt-6 text-[0.9375rem] leading-relaxed text-musgo">
          Documentos relacionados: <Enlace href="/terminos">Términos y condiciones</Enlace>, <Enlace href="/privacidad">Privacidad</Enlace>,{" "}
          <Enlace href="/cookies">Cookies</Enlace>, <Enlace href="/bases-del-ranking">Bases del ranking</Enlace> y <Enlace href="/contacto">Contacto</Enlace>.
        </p>
        </div>
      </Contenedor>
    </main>
  );
}

export function Seccion({ id, numero, titulo, children }: { id: string; numero: number; titulo: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-24">
      <h2 id={`${id}-t`} className="text-[1.375rem] leading-snug sm:text-[1.625rem]">
        <span className="mr-2 text-musgo">{numero}.</span>
        {titulo}
      </h2>
      <div className="mt-3 flex flex-col gap-3 text-[1.0625rem] leading-[1.7]">{children}</div>
    </section>
  );
}

export function Lista({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-1.5 pl-6 marker:text-musgo-2">{children}</ul>;
}

export function Enlace({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-bold text-lapacho-oscuro underline underline-offset-4 hover:text-monte">
      {children}
    </Link>
  );
}

export function EnlaceExterno({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-bold text-lapacho-oscuro underline underline-offset-4 hover:text-monte">
      {children}
    </a>
  );
}

/** Correo de contacto del titular; mientras no esté cargado, se remite a /contacto. */
export function CorreoContacto({ conA = false }: { conA?: boolean }) {
  if (LEGAL.email)
    return (
      <>
        {conA && "a "}
        <EnlaceExterno href={`mailto:${LEGAL.email}`}>{LEGAL.email}</EnlaceExterno>
      </>
    );
  return (
    <>
      {conA ? "al" : "el"} correo de contacto del titular (se publica en <Enlace href="/contacto">Contacto</Enlace> al completar los datos de registro)
    </>
  );
}

/** Bloque destacado para avisos dentro de una sección. */
export function Destacado({ children }: { children: ReactNode }) {
  return <p className="rounded-tarjeta border border-linea bg-hoja px-5 py-4 text-[1rem]">{children}</p>;
}
