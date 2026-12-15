"use client";

// "Proponer cambios" del responsable verificado: se envían SOLO los campos que cambiaron y quedan
// pendientes de aprobación. Los errores se muestran en cada campo y el resumen dice qué va a cambiar.

import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParticipacion } from "@/components/participacion/Participacion";
import { Boton } from "@/components/ui/Boton";
import { Aviso, claseCampo, claseEtiquetaCampo, ErrorCampo } from "@/components/ui/Varios";
import { proponerEdicionLugar } from "@/lib/acciones/reclamos";
import type { HorarioTramo } from "@/lib/tipos";
import { DIAS_SEMANA, esquemaCambiosDueno, HORARIO_NOTA_MAX, MAX_TRAMOS, normalizarHorarios } from "@/lib/validacion/reclamo";

const CONTACTOS = [
  { clave: "telefono", etiqueta: "Teléfono", tipo: "tel", ayuda: "Con característica, por ejemplo 343 4567890." },
  { clave: "whatsapp", etiqueta: "WhatsApp", tipo: "tel", ayuda: "Solo el número con código de país, por ejemplo 5493434000000." },
  { clave: "instagram", etiqueta: "Instagram", tipo: "text", ayuda: "El usuario, por ejemplo @tulocal." },
  { clave: "web", etiqueta: "Web", tipo: "url", ayuda: "Tiene que ser segura (https)." },
] as const;

type ClaveContacto = (typeof CONTACTOS)[number]["clave"];
type Clave = ClaveContacto | "horario_nota" | "horarios";
type Errores = Partial<Record<Clave, string>>;
type Tramo = { id: number; dia: HorarioTramo["dia"]; abre: string; cierra: string };

export type ValoresActuales = Record<ClaveContacto | "horario_nota", string> & { horarios: HorarioTramo[] };

const SEMANA: HorarioTramo["dia"][] = [1, 2, 3, 4, 5, 6, 0];
const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
const textoDia = (tramos: { dia: number; abre: string; cierra: string }[], dia: number) =>
  tramos
    .filter((t) => t.dia === dia)
    .map((t) => `${t.abre} a ${t.cierra}`)
    .join(" y ") || "sin horario";

export function FormularioEdicion({ lugarId, slug, actual }: { lugarId: string; slug: string; actual: ValoresActuales }) {
  const { pedirConsentimiento } = useParticipacion();
  const [textos, setTextos] = useState(() => ({
    telefono: actual.telefono,
    whatsapp: actual.whatsapp,
    instagram: actual.instagram,
    web: actual.web,
    horario_nota: actual.horario_nota,
  }));
  const [tramos, setTramos] = useState<Tramo[]>(() => actual.horarios.map((t, i) => ({ id: i, ...t })));
  const [siguienteId, setSiguienteId] = useState(actual.horarios.length);
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState<string | null>(null);

  // Lo que cambió respecto de la ficha: es lo único que viaja.
  const hoy = normalizarHorarios(actual.horarios);
  const nuevos = normalizarHorarios(tramos.map(({ dia, abre, cierra }) => ({ dia, abre, cierra })));
  const cambios: Record<string, unknown> = {};
  for (const { clave } of CONTACTOS) if (textos[clave].trim() !== actual[clave].trim()) cambios[clave] = textos[clave].trim();
  if (textos.horario_nota.trim() !== actual.horario_nota.trim()) cambios.horario_nota = textos.horario_nota.trim();
  if (JSON.stringify(nuevos) !== JSON.stringify(hoy)) cambios.horarios = nuevos;
  const sucio = Object.keys(cambios).length > 0 && !enviada;

  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  function problemas(): Errores {
    const salida: Errores = {};
    const aValidar = { ...cambios };
    // Desde acá el contacto se cambia pero no se borra.
    for (const { clave, etiqueta } of CONTACTOS) {
      if (aValidar[clave] === "") {
        salida[clave] = `No se puede dejar vacío: para borrar ${etiqueta} de la ficha, escribinos desde Contacto.`;
        delete aValidar[clave];
      }
    }
    if (tramos.some((t) => !t.abre || !t.cierra)) {
      salida.horarios = "Completá la hora de apertura y la de cierre, o quitá el horario.";
      delete aValidar.horarios;
    }
    const r = esquemaCambiosDueno.safeParse(aValidar);
    if (!r.success) {
      for (const issue of r.error.issues) salida[String(issue.path[0]) as Clave] ??= issue.message;
    }
    return salida;
  }

  function limpiarError(clave: Clave) {
    setErrorGeneral(null);
    setErrores((e) => (e[clave] ? { ...e, [clave]: undefined } : e));
  }

  function validarCampo(clave: ClaveContacto) {
    if (textos[clave].trim() === actual[clave].trim()) return;
    const problema = problemas()[clave];
    if (problema) setErrores((e) => ({ ...e, [clave]: problema }));
  }

  function editarTramos(nuevo: Tramo[]) {
    setTramos(nuevo);
    limpiarError("horarios");
  }

  function agregar(dia: HorarioTramo["dia"]) {
    editarTramos([...tramos, { id: siguienteId, dia, abre: "", cierra: "" }]);
    setSiguienteId(siguienteId + 1);
  }

  function copiarLunes() {
    const lunes = tramos.filter((t) => t.dia === 1);
    let id = siguienteId;
    const resto = SEMANA.slice(1).flatMap((dia) => lunes.map((t) => ({ ...t, id: id++, dia })));
    setSiguienteId(id);
    editarTramos([...lunes, ...resto]);
  }

  async function enviar() {
    setEnviando(true);
    setErrorGeneral(null);
    try {
      const r = await proponerEdicionLugar(lugarId, cambios);
      if (r.ok) {
        setEnviada(r.mensaje);
        return;
      }
      if (r.codigo === "sin_consentimiento") {
        pedirConsentimiento(() => void enviar());
        return;
      }
      setErrores((r.campos ?? {}) as Errores);
      setErrorGeneral(r.mensaje);
    } catch {
      setErrorGeneral("No pudimos enviar tus cambios. Siguen cargados acá: revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function alEnviar() {
    if (enviando) return;
    const encontrados = problemas();
    setErrores(encontrados);
    const primero = Object.keys(encontrados)[0];
    if (primero) {
      setErrorGeneral(null);
      document.getElementById(`edicion-${primero}`)?.focus();
      return;
    }
    if (Object.keys(cambios).length === 0) {
      setErrorGeneral("Todavía no cambiaste nada respecto de lo que figura en la ficha.");
      return;
    }
    pedirConsentimiento(() => void enviar());
  }

  if (enviada) {
    return (
      <div role="status" className="mt-6">
        <Aviso tono="exito">{enviada}</Aviso>
        <div className="mt-4 flex flex-wrap gap-2">
          <Boton variante="monte" href={`/lugar/${slug}`}>
            Volver a la ficha
          </Boton>
          <Boton variante="suave" href="/mi-cuenta">
            Ir a mi cuenta
          </Boton>
        </div>
      </div>
    );
  }

  const resumen: { nombre: string; antes: string; despues: string }[] = [];
  for (const { clave, etiqueta } of CONTACTOS) if (clave in cambios) resumen.push({ nombre: etiqueta, antes: actual[clave] || "sin dato", despues: textos[clave].trim() || "vacío" });
  if ("horario_nota" in cambios) resumen.push({ nombre: "Nota de horario", antes: actual.horario_nota || "sin nota", despues: textos.horario_nota.trim() || "borrar la nota" });
  if ("horarios" in cambios) {
    for (const dia of SEMANA) {
      const antes = textoDia(hoy, dia);
      const despues = textoDia(nuevos, dia);
      if (antes !== despues) resumen.push({ nombre: mayuscula(DIAS_SEMANA[dia]), antes, despues });
    }
  }
  const hayErrores = Object.values(errores).some(Boolean);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        alEnviar();
      }}
      className="mt-6 flex flex-col gap-8"
    >
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 font-titulo text-[1.25rem] font-extrabold tracking-[-0.03em]">Contacto</legend>
        {CONTACTOS.map(({ clave, etiqueta, tipo, ayuda }) => (
          <div key={clave}>
            <label htmlFor={`edicion-${clave}`} className={claseEtiquetaCampo}>
              {etiqueta}
            </label>
            <input
              id={`edicion-${clave}`}
              type={tipo}
              autoComplete="off"
              value={textos[clave]}
              onChange={(e) => {
                setTextos({ ...textos, [clave]: e.target.value });
                limpiarError(clave);
              }}
              onBlur={() => validarCampo(clave)}
              aria-invalid={errores[clave] ? true : undefined}
              aria-describedby={`edicion-${clave}-ayuda${errores[clave] ? ` edicion-${clave}-error` : ""}`}
              className={claseCampo}
            />
            <p id={`edicion-${clave}-ayuda`} className="mt-1 text-[0.8125rem] text-musgo">
              {ayuda}
            </p>
            <ErrorCampo id={`edicion-${clave}-error`}>{errores[clave]}</ErrorCampo>
          </div>
        ))}
      </fieldset>

      <fieldset id="edicion-horarios" tabIndex={-1} aria-describedby={errores.horarios ? "edicion-horarios-error" : undefined}>
        <legend className="font-titulo text-[1.25rem] font-extrabold tracking-[-0.03em]">Horarios</legend>
        <p className="mt-1 text-[0.9375rem] text-musgo">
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
                {delDia.length === 0 && <p className="text-[0.875rem] text-musgo">Sin horario</p>}
                {delDia.map((t, i) => (
                  <div key={t.id} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-end gap-2">
                    {(["abre", "cierra"] as const).map((campo) => (
                      <label key={campo} className="min-w-0 text-[0.8125rem] text-musgo">
                        {campo === "abre" ? "Abre" : "Cierra"}
                        <span className="sr-only">
                          {" "}
                          el {nombre}, horario {i + 1}
                        </span>
                        <input
                          type="time"
                          value={t[campo]}
                          onChange={(e) => editarTramos(tramos.map((x) => (x.id === t.id ? { ...x, [campo]: e.target.value } : x)))}
                          className={`${claseCampo} num mt-0.5 h-12 min-w-0 appearance-none !px-2.5 !py-2`}
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={() => editarTramos(tramos.filter((x) => x.id !== t.id))}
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
        <ErrorCampo id="edicion-horarios-error">{errores.horarios}</ErrorCampo>

        <div className="mt-4">
          <label htmlFor="edicion-horario_nota" className={claseEtiquetaCampo}>
            Nota de horario <span className="font-normal text-musgo">(opcional)</span>
          </label>
          <input
            id="edicion-horario_nota"
            type="text"
            maxLength={HORARIO_NOTA_MAX}
            value={textos.horario_nota}
            onChange={(e) => {
              setTextos({ ...textos, horario_nota: e.target.value });
              limpiarError("horario_nota");
            }}
            aria-invalid={errores.horario_nota ? true : undefined}
            aria-describedby={`edicion-horario_nota-ayuda${errores.horario_nota ? " edicion-horario_nota-error" : ""}`}
            className={claseCampo}
          />
          <p id="edicion-horario_nota-ayuda" className="mt-1 text-[0.8125rem] text-musgo">
            Por ejemplo: feriados cerrado.
          </p>
          <ErrorCampo id="edicion-horario_nota-error">{errores.horario_nota}</ErrorCampo>
        </div>
      </fieldset>

      <div className="rounded-tarjeta bg-durazno p-4 sm:p-5">
        <h2 className="text-[1.125rem]">Lo que vas a pedir</h2>
        {resumen.length === 0 ? (
          <p className="mt-1 text-[0.9375rem]">Todavía no cambiaste nada.</p>
        ) : (
          <dl className="mt-2 flex flex-col gap-2 text-[0.9375rem]">
            {resumen.map((r) => (
              <div key={r.nombre}>
                <dt className="font-bold">{r.nombre}</dt>
                <dd className="[overflow-wrap:anywhere]">
                  <span className="text-musgo">
                    <span className="sr-only">Antes: </span>
                    <del>{r.antes}</del>
                  </span>{" "}
                  <span className="sr-only">Ahora: </span>
                  {r.despues}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-3 text-[0.875rem]">Se publica cuando lo aprobemos.</p>
        {(errorGeneral || hayErrores) && (
          <p role="alert" className="mt-3 rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
            {errorGeneral ?? "Revisá los datos marcados."}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Boton type="submit" cargando={enviando}>
            {enviando ? "Enviando…" : "Enviar cambios"}
          </Boton>
          <Link href={`/lugar/${slug}`} className="inline-flex h-12 items-center justify-center rounded-full px-5 font-bold hover:bg-hoja">
            Cancelar
          </Link>
        </div>
      </div>
    </form>
  );
}
