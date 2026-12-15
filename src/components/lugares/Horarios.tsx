// Horarios informados por el responsable: la semana de lunes a domingo, juntando los días iguales.

import { Clock } from "lucide-react";
import type { HorarioTramo } from "@/lib/tipos";

/** Lunes primero (dia: 0 = domingo). */
const SEMANA = [1, 2, 3, 4, 5, 6, 0] as const;
const NOMBRE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function filas(tramos: HorarioTramo[]) {
  const salida: { desde: number; hasta: number; dias: number; texto: string }[] = [];
  for (const dia of SEMANA) {
    const texto =
      tramos
        .filter((t) => t.dia === dia)
        .map((t) => `${t.abre} a ${t.cierra}`)
        .join(" y ") || "Cerrado";
    const ultima = salida[salida.length - 1];
    if (ultima && ultima.texto === texto) {
      ultima.hasta = dia;
      ultima.dias++;
    } else salida.push({ desde: dia, hasta: dia, dias: 1, texto });
  }
  return salida;
}

function etiqueta({ desde, hasta, dias }: { desde: number; hasta: number; dias: number }): string {
  if (dias === 7) return "Todos los días";
  if (dias === 1) return NOMBRE[desde];
  return `${NOMBRE[desde]} ${dias === 2 ? "y" : "a"} ${NOMBRE[hasta].toLowerCase()}`;
}

export function Horarios({ tramos, nota }: { tramos: HorarioTramo[]; nota: string | null }) {
  if (tramos.length === 0 && !nota) return null;
  return (
    <section aria-labelledby="titulo-horarios" className="rounded-tarjeta border border-linea bg-hoja px-4 py-4 sm:px-5">
      <h2 id="titulo-horarios" className="flex items-center gap-2 text-[1.0625rem]">
        <Clock className="size-4 text-musgo" aria-hidden="true" />
        Horarios
      </h2>
      {tramos.length > 0 && (
        <dl className="num mt-2 divide-y divide-linea text-[0.9375rem]">
          {filas(tramos).map((f) => (
            <div key={f.desde} className="flex flex-wrap justify-between gap-x-4 py-1.5">
              <dt className="font-bold">{etiqueta(f)}</dt>
              <dd className={f.texto === "Cerrado" ? "text-musgo" : ""}>{f.texto}</dd>
            </div>
          ))}
        </dl>
      )}
      {nota && <p className="mt-2 text-[0.9375rem] [overflow-wrap:anywhere]">{nota}</p>}
    </section>
  );
}
