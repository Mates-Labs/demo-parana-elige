"use client";

// "¿Es tu lugar?": estado de mi solicitud y formulario de reclamo en una hoja.
// Lo escrito vive acá, no en la hoja: cerrarla sin querer no lo borra.

import { Check, Store } from "lucide-react";
import { useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useParticipacion } from "@/components/participacion/Participacion";
import { Boton } from "@/components/ui/Boton";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { Trampa } from "@/components/ui/Trampa";
import { claseCampo, claseEtiquetaCampo, ErrorCampo } from "@/components/ui/Varios";
import { solicitarReclamo } from "@/lib/acciones/reclamos";
import type { EstadoReclamo } from "@/lib/datos/reclamos";
import { CONTACTO_MAX, esquemaReclamo, MENSAJE_MAX, PRUEBA_MAX, RELACIONES_RECLAMO } from "@/lib/validacion/reclamo";

type Datos = { relacion: string; mensaje: string; contacto: string; prueba: string; trampa: string };
type Errores = Partial<Record<keyof Datos, string>>;
const VACIO: Datos = { relacion: "", mensaje: "", contacto: "", prueba: "", trampa: "" };
const ORDEN = ["relacion", "mensaje", "contacto", "prueba"] as const;

function problemasDe(lugarId: string, d: Datos): Errores {
  const r = esquemaReclamo.safeParse({ lugarId, ...d, relacion: d.relacion || undefined });
  if (r.success) return {};
  const errores: Errores = {};
  for (const issue of r.error.issues) errores[issue.path[0] as keyof Datos] ??= issue.message;
  return errores;
}

export function BotonReclamo({ lugarId, lugarNombre, estado }: { lugarId: string; lugarNombre: string; estado: EstadoReclamo | null }) {
  const { sesion, listo, perfilListo } = useSesion();
  const { pedirIngreso, pedirConsentimiento } = useParticipacion();
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<Datos>(VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState<string | null>(null);

  const enRevision = estado?.estado === "pendiente" || enviada !== null;

  function alTocar() {
    if (!listo) return;
    if (!sesion) {
      pedirIngreso({ para: "reclamo" });
      return;
    }
    if (!perfilListo) return;
    if (sesion.baneado) {
      toast.error("Tu cuenta está suspendida y no puede enviar solicitudes. Si creés que es un error, escribinos.");
      return;
    }
    pedirConsentimiento(() => setAbierto(true));
  }

  function cambiar(campo: keyof Datos, valor: string) {
    const nuevos = { ...datos, [campo]: valor };
    setDatos(nuevos);
    setErrorGeneral(null);
    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: problemasDe(lugarId, nuevos)[campo] }));
  }

  function alSalir(campo: keyof Datos) {
    if (datos[campo].trim() === "") return;
    const problema = problemasDe(lugarId, datos)[campo];
    if (problema) setErrores((e) => ({ ...e, [campo]: problema }));
  }

  async function enviar() {
    setEnviando(true);
    setErrorGeneral(null);
    try {
      const r = await solicitarReclamo({ lugarId, ...datos });
      if (r.ok) {
        setEnviada(r.mensaje);
        setDatos(VACIO);
        return;
      }
      if (r.codigo === "sin_sesion") {
        pedirIngreso({ para: "reclamo" });
        return;
      }
      if (r.codigo === "sin_consentimiento") {
        pedirConsentimiento(() => void enviar());
        return;
      }
      setErrores((r.campos ?? {}) as Errores);
      setErrorGeneral(r.mensaje);
    } catch {
      setErrorGeneral("No pudimos enviar tu solicitud. Lo que escribiste sigue acá: revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function alEnviar() {
    if (enviando) return;
    const problemas = problemasDe(lugarId, datos);
    setErrores(problemas);
    const primero = ORDEN.find((c) => problemas[c]);
    if (primero) {
      document.getElementById(primero === "relacion" ? "reclamo-relacion-duenio" : `reclamo-${primero}`)?.focus();
      return;
    }
    void enviar();
  }

  const aria = (campo: keyof Datos, ayuda?: string) => ({
    "aria-invalid": errores[campo] ? true : undefined,
    "aria-describedby": [ayuda, errores[campo] ? `reclamo-${campo}-error` : null].filter(Boolean).join(" ") || undefined,
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-dashed border-linea-2 px-4 py-3.5 sm:px-5">
        <p className="min-w-0 flex-1 basis-48 text-[0.9375rem]">
          {enRevision ? (
            <>
              <span className="block font-bold">Tu solicitud está en revisión.</span>
              <span className="text-musgo">Te escribimos al contacto que dejaste. También la ves en tu cuenta.</span>
            </>
          ) : estado?.estado === "rechazada" ? (
            <>
              <span className="block font-bold">No pudimos verificar tu solicitud.</span>
              <span className="text-musgo">{estado.notaAdmin ?? "Podés enviarla de nuevo con más datos."}</span>
            </>
          ) : (
            <>
              <span className="block font-bold">Verificá la ficha de tu local</span>
              <span className="text-musgo">Para pedir cambios de contacto y horarios.</span>
            </>
          )}
        </p>
        {!enRevision && (
          <button
            type="button"
            onClick={alTocar}
            className="presionable inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-linea-2 bg-hoja px-4 text-[0.9375rem] font-bold hover:border-monte"
          >
            <Store className="size-4" aria-hidden="true" />
            ¿Es tu lugar?
          </button>
        )}
      </div>

      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={`Reclamar ${lugarNombre}`} tituloVisible ancho="sm:max-w-[30rem]">
        {enviada ? (
          <div role="status" className="flex flex-col items-start gap-3 pt-2 pb-1">
            <span className="flex size-11 items-center justify-center rounded-full bg-ok-claro text-ok">
              <Check className="size-5" aria-hidden="true" />
            </span>
            <h3 className="text-[1.25rem]">Solicitud enviada</h3>
            <p className="text-musgo">{enviada}</p>
            <Boton variante="monte" onClick={() => setAbierto(false)} className="mt-1 w-full">
              Listo
            </Boton>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              alEnviar();
            }}
            className="flex flex-col gap-4 pt-1"
          >
            <fieldset aria-describedby={errores.relacion ? "reclamo-relacion-error" : undefined}>
              <legend className={claseEtiquetaCampo}>¿Qué relación tenés con el lugar?</legend>
              {RELACIONES_RECLAMO.map((r) => (
                <label key={r.valor} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-medio px-2 hover:bg-cal-2">
                  <input
                    id={`reclamo-relacion-${r.valor}`}
                    type="radio"
                    name="reclamo-relacion"
                    checked={datos.relacion === r.valor}
                    onChange={() => cambiar("relacion", r.valor)}
                    className="size-5 shrink-0 accent-[var(--color-lapacho)]"
                  />
                  {r.texto}
                </label>
              ))}
              {(datos.relacion === "empleado" || datos.relacion === "otro") && (
                <p className="px-2 text-[0.8125rem] text-musgo">Solo verificamos a dueños y encargados. Contanos abajo quién puede confirmarlo.</p>
              )}
              <ErrorCampo id="reclamo-relacion-error">{errores.relacion}</ErrorCampo>
            </fieldset>

            <div>
              <label htmlFor="reclamo-mensaje" className={claseEtiquetaCampo}>
                ¿Cómo podemos confirmarlo?
              </label>
              <textarea
                id="reclamo-mensaje"
                rows={3}
                maxLength={MENSAJE_MAX * 2}
                value={datos.mensaje}
                onChange={(e) => cambiar("mensaje", e.target.value)}
                onBlur={() => alSalir("mensaje")}
                className={`${claseCampo} resize-y`}
                {...aria("mensaje")}
              />
              <ErrorCampo id="reclamo-mensaje-error">{errores.mensaje}</ErrorCampo>
            </div>

            <div>
              <label htmlFor="reclamo-contacto" className={claseEtiquetaCampo}>
                Teléfono o correo para verificarte
              </label>
              <input
                id="reclamo-contacto"
                type="text"
                autoComplete="email"
                maxLength={CONTACTO_MAX * 2}
                value={datos.contacto}
                onChange={(e) => cambiar("contacto", e.target.value)}
                onBlur={() => alSalir("contacto")}
                className={claseCampo}
                {...aria("contacto", "reclamo-contacto-ayuda")}
              />
              <p id="reclamo-contacto-ayuda" className="mt-1 text-[0.8125rem] text-musgo">
                Solo lo ve quien administra el sitio. Lo borramos 30 días después de resolver.
              </p>
              <ErrorCampo id="reclamo-contacto-error">{errores.contacto}</ErrorCampo>
            </div>

            <div>
              <label htmlFor="reclamo-prueba" className={claseEtiquetaCampo}>
                Algo que lo respalde <span className="font-normal text-musgo">(opcional)</span>
              </label>
              <input
                id="reclamo-prueba"
                type="text"
                autoComplete="off"
                maxLength={PRUEBA_MAX * 2}
                value={datos.prueba}
                onChange={(e) => cambiar("prueba", e.target.value)}
                className={claseCampo}
                {...aria("prueba", "reclamo-prueba-ayuda")}
              />
              <p id="reclamo-prueba-ayuda" className="mt-1 text-[0.8125rem] text-musgo">
                Por ejemplo, el Instagram o la web del local.
              </p>
              <ErrorCampo id="reclamo-prueba-error">{errores.prueba}</ErrorCampo>
            </div>

            <Trampa valor={datos.trampa} alCambiar={(v) => cambiar("trampa", v)} />

            {(errorGeneral || Object.values(errores).some(Boolean)) && (
              <p role="alert" className="rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
                {errorGeneral ?? "Revisá los datos marcados."}
              </p>
            )}

            <Boton type="submit" cargando={enviando}>
              {enviando ? "Enviando…" : "Enviar solicitud"}
            </Boton>
          </form>
        )}
      </Modal>
    </>
  );
}
