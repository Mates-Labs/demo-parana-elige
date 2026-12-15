"use client";

// Editor de tramos de horario por día (lunes a domingo). Controlado: quien lo usa guarda los tramos y valida.
// Lo comparten el formulario del responsable y el editor de lugares del admin.
// Un tramo que cierra "antes" de abrir pasa la medianoche (20:00 a 02:00).

import { Plus, Trash2 } from "lucide-react";
import { ErrorCampo, claseCampo } from "@/components/ui/Varios";
import type { HorarioTramo } from "@/lib/tipos";
import { DIAS_SEMANA, MAX_TRAMOS } from "@/lib/validacion/reclamo";

export type TramoEditable = { id: number; dia: HorarioTramo["dia"]; abre: string; cierra: string };

const SEMANA: HorarioTramo["dia"][] = [1, 2, 3, 4, 5, 6, 0];
const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

export function EditorHorarios({
  id,
  tramos,
  alCambiar,
  error,
  tono = "responsable",
}: {
  /** id del fieldset: sirve para llevar el foco cuando hay un error. */
  id: string;
  tramos: TramoEditable[];
  alCambiar: (tramos: TramoEditable[]) => void;
  error?: string;
  /** "admin" usa la paleta del panel. */
  tono?: "responsable" | "admin";
}) {
  const proximoId = () => tramos.reduce((m, t) => Math.max(m, t.id), -1) + 1;
  const textoAyuda = tono === "admin" ? "text-tinta-2" : "text-musgo";

  function agregar(dia: HorarioTramo["dia"]) {
    alCambiar([...tramos, { id: proximoId(), dia, abre: "", cierra: "" }]);
  }

  function copiarLunes() {
    const lunes = tramos.filter((t) => t.dia === 1);
    let siguiente = proximoId();
    const resto = SEMANA.slice(1).flatMap((dia) => lunes.map((t) => ({ ...t, id: siguiente++, dia })));
    alCambiar([...lunes, ...resto]);
  }

  return (
    <fieldset id={id} tabIndex={-1} aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="font-titulo text-[1.25rem] font-extrabold tracking-[-0.03em]">Horarios</legend>
      <p className={`mt-1 text-[0.9375rem] ${textoAyuda}`}>
        Podés cargar hasta {MAX_TRAMOS} horarios en la semana. Un día sin horarios se muestra como cerrado. Si cierra después de medianoche, poné la hora igual (20:00 a 02:00).
      </p>
      <ul className="mt-3 divide-y divide-linea rounded-tarjeta border border-linea bg-hoja">
        {SEMANA.map((dia) => {
          const delDia = tramos.filter((t) => t.dia === dia);
          const nombre = DIAS_SEMANA[dia];
          return (
            <li key={dia} className="px-3 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{mayuscula(nombre)}</span>
                <button
                  type="button"
                  onClick={() => agregar(dia)}
                  disabled={tramos.length >= MAX_TRAMOS}
                  aria-label={`Agregar horario el ${nombre}`}
                  className="presionable -mr-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[0.875rem] font-bold text-lapacho-oscuro hover:bg-cal disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Agregar
                </button>
              </div>
              {delDia.length === 0 && <p className={`text-[0.875rem] ${textoAyuda}`}>Sin horario</p>}
              {delDia.map((t, i) => (
                <div key={t.id} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-end gap-2">
                  {(["abre", "cierra"] as const).map((campo) => (
                    <label key={campo} className={`min-w-0 text-[0.8125rem] ${textoAyuda}`}>
                      {campo === "abre" ? "Abre" : "Cierra"}
                      <span className="sr-only">
                        {" "}
                        el {nombre}, horario {i + 1}
                      </span>
                      <input
                        type="time"
                        value={t[campo]}
                        onChange={(e) => alCambiar(tramos.map((x) => (x.id === t.id ? { ...x, [campo]: e.target.value } : x)))}
                        className={`${claseCampo} num mt-0.5 h-12 min-w-0 appearance-none !px-2.5 !py-2`}
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => alCambiar(tramos.filter((x) => x.id !== t.id))}
                    aria-label={`Quitar horario ${i + 1} del ${nombre}`}
                    className="presionable flex h-12 w-11 items-center justify-center rounded-medio text-musgo hover:bg-cal hover:text-error"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {dia === 1 && delDia.length > 0 && delDia.length * 7 <= MAX_TRAMOS && (
                <button type="button" onClick={copiarLunes} className="presionable mt-1 inline-flex min-h-11 items-center text-[0.875rem] font-bold underline underline-offset-4">
                  Copiar el lunes a toda la semana
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <ErrorCampo id={`${id}-error`}>{error}</ErrorCampo>
    </fieldset>
  );
}
