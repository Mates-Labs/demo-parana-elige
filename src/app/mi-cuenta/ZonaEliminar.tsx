"use client";

// Baja de la cuenta en dos pasos: primero la cuenta clara de qué se borra y qué
// queda (con los números propios) y después la confirmación escrita.

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { BotonGoogle } from "@/components/auth/BotonGoogle";
import { Boton, clasesBoton } from "@/components/ui/Boton";
import { Modal } from "@/components/ui/Modal";
import { Aviso, ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { eliminarMiCuenta } from "@/lib/acciones/eliminar-cuenta";
import { MINUTOS_REAUTENTICACION, PALABRA_CONFIRMACION, type CodigoEliminacion, type ResumenEliminacion } from "@/lib/cuenta";

type Bloqueo = ResumenEliminacion["bloqueo"];
type Falla = { codigo: CodigoEliminacion; mensaje: string };

const EXPLICACION_BLOQUEO = {
  es_admin: "Las cuentas de administración no se borran desde acá. Primero otra persona administradora tiene que quitarte el permiso.",
  cuenta_suspendida: "Tu cuenta está suspendida y no se puede borrar desde acá. Escribinos para pedir la baja.",
} as const;

const enlaceContacto = "inline-flex min-h-11 items-center font-bold underline underline-offset-4";

export function ZonaEliminar({ resumen, bloqueo }: { resumen: ResumenEliminacion | null; bloqueo: Bloqueo }) {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState<1 | 2>(1);
  const [conservar, setConservar] = useState(false);
  const [texto, setTexto] = useState("");
  const [falla, setFalla] = useState<Falla | null>(null);
  const [pendiente, iniciar] = useTransition();

  // Al salir de la ruta (incluida la redirección de la baja) no queda nada abierto.
  useLayoutEffect(() => () => setAbierto(false), []);

  function abrir() {
    setPaso(1);
    setConservar(false);
    setTexto("");
    setFalla(null);
    setAbierto(true);
  }

  function cerrar() {
    if (!pendiente) setAbierto(false);
  }

  function confirmar(e: FormEvent) {
    e.preventDefault();
    if (pendiente || texto !== PALABRA_CONFIRMACION) return;
    setFalla(null);
    iniciar(async () => {
      try {
        // Si sale bien no devuelve: redirige a la portada.
        const r = await eliminarMiCuenta({ confirmacion: texto, conservarFotosAprobadas: conservar });
        if (r && !r.ok) setFalla({ codigo: r.codigo, mensaje: r.mensaje });
      } catch (error) {
        unstable_rethrow(error);
        setFalla({ codigo: "error", mensaje: "No pudimos conectarnos. Revisá tu conexión y probá de nuevo." });
      }
    });
  }

  return (
    <div className="px-4 py-5 sm:px-5">
      <h3 className="text-[1.0625rem]">Eliminar mi cuenta</h3>
      {bloqueo ? (
        <>
          <p className="mt-1 max-w-[52ch] text-[0.9375rem] text-musgo">{EXPLICACION_BLOQUEO[bloqueo]}</p>
          <Link href="/contacto" className={`${enlaceContacto} mt-1 text-[0.9375rem] text-lapacho-oscuro`}>
            Ir a contacto
          </Link>
        </>
      ) : (
        <>
          <p className="mt-1 max-w-[52ch] text-[0.9375rem] text-musgo">Es definitivo. Antes de confirmar te mostramos qué se borra y qué queda.</p>
          <div className="mt-3 flex flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={abrir}
              aria-haspopup="dialog"
              className={`${clasesBoton("contorno")} w-full !text-error !ring-error/40 hover:!ring-error sm:w-auto`}
            >
              Eliminar mi cuenta
            </button>
            <Link href="/privacidad#baja" className="inline-flex min-h-11 items-center self-center text-[0.9375rem] text-musgo underline underline-offset-4 hover:text-monte">
              Cómo funciona
            </Link>
          </div>
        </>
      )}

      <Modal
        abierto={abierto}
        alCerrar={cerrar}
        titulo={paso === 1 ? "¿Qué pasa con tus datos?" : "¿Eliminar tu cuenta?"}
        tituloVisible
        ancho="sm:max-w-lg"
        bloqueado={pendiente}
        cerrarAlTocarFondo={false}
      >
        {paso === 1 ? (
          <PasoResumen resumen={resumen} conservar={conservar} alConservar={setConservar} alCancelar={cerrar} alSeguir={() => setPaso(2)} />
        ) : (
          <PasoConfirmar
            resumen={resumen}
            conservar={conservar}
            texto={texto}
            alEscribir={setTexto}
            falla={falla}
            pendiente={pendiente}
            alVolver={() => {
              setFalla(null);
              setPaso(1);
            }}
            alConfirmar={confirmar}
          />
        )}
      </Modal>
    </div>
  );
}

/** Foco inicial de cada paso. En el próximo cuadro: el <dialog> se abre después de montar. */
function useFocoAlMontar<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(cuadro);
  }, []);
  return ref;
}

function Renglon({ numero, uno, varios, detalle }: { numero: number; uno: string; varios: string; detalle?: string }) {
  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-x-3 py-2">
      <span className="num text-right font-titulo text-[1.75rem] leading-none font-extrabold tracking-[-0.04em]">{numero}</span>
      <span className="leading-snug">
        <span className="font-bold">{numero === 1 ? uno : varios}</span>
        {detalle && <span className="block text-[0.875rem] text-musgo">{detalle}</span>}
      </span>
    </li>
  );
}

function PasoResumen({
  resumen: r,
  conservar,
  alConservar,
  alCancelar,
  alSeguir,
}: {
  resumen: ResumenEliminacion | null;
  conservar: boolean;
  alConservar: (v: boolean) => void;
  alCancelar: () => void;
  alSeguir: () => void;
}) {
  const inicio = useFocoAlMontar<HTMLHeadingElement>();
  const fotosQueSeBorran = r ? r.fotosSinAprobar + (conservar ? 0 : r.fotosAprobadas) : 0;
  const fotosQueQuedan = r && conservar ? r.fotosAprobadas : 0;
  const hayActividad = r ? r.votos + r.guardados + r.resenas + fotosQueSeBorran + r.propuestasPendientes + r.solicitudes + r.lugaresResponsable > 0 : false;

  return (
    <div className="mt-3 motion-safe:animate-[aparecer_200ms_var(--ease-salida)]">
      <h3 ref={inicio} tabIndex={-1} className="text-[1.0625rem] text-error outline-none">
        Se borra para siempre
      </h3>
      <p className="mt-1 text-[0.9375rem]">Tu cuenta y tu perfil: nombre, correo, foto y aceptación de los Términos.</p>

      {r ? (
        hayActividad && (
          <ul className="mt-2 divide-y divide-linea border-y border-linea">
            {r.votos > 0 && <Renglon numero={r.votos} uno="voto" varios="votos" detalle="Con su historial. Los rankings se recalculan sin ellos." />}
            {r.resenas > 0 && <Renglon numero={r.resenas} uno="reseña" varios="reseñas" />}
            {r.guardados > 0 && <Renglon numero={r.guardados} uno="lugar en Quiero ir" varios="lugares en Quiero ir" detalle="Tu lista guardada." />}
            {fotosQueSeBorran > 0 && <Renglon numero={fotosQueSeBorran} uno="foto" varios="fotos" />}
            {r.propuestasPendientes > 0 && <Renglon numero={r.propuestasPendientes} uno="propuesta en revisión" varios="propuestas en revisión" />}
            {r.solicitudes > 0 && <Renglon numero={r.solicitudes} uno="reclamo o pedido de cambios" varios="reclamos o pedidos de cambios" />}
            {r.lugaresResponsable > 0 && (
              <Renglon
                numero={r.lugaresResponsable}
                uno="lugar a tu cargo"
                varios="lugares a tu cargo"
                detalle="Dejás de ser responsable. Si no queda otra persona, pierde la insignia de verificado."
              />
            )}
          </ul>
        )
      ) : (
        <p className="mt-2 text-[0.9375rem]">También tus votos, reseñas, fotos, lugares guardados en Quiero ir, propuestas en revisión y reclamos. Los rankings se recalculan sin tus votos.</p>
      )}

      {(!r || r.fotosAprobadas > 0) && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 rounded-medio border border-linea-2 px-3.5 py-3">
          <input type="checkbox" checked={conservar} onChange={(e) => alConservar(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-lapacho" />
          <span className="leading-snug">
            <span className="font-bold">Dejar publicadas mis fotos aprobadas, sin mi nombre</span>
            <span className="mt-0.5 block text-[0.875rem] text-musgo">
              {r ? `Tenés ${r.fotosAprobadas} ${r.fotosAprobadas === 1 ? "foto aprobada" : "fotos aprobadas"}.` : "Vale si tenés fotos aprobadas."}
            </span>
          </span>
        </label>
      )}

      <div className="mt-4 rounded-medio bg-cal-2 px-3.5 py-3">
        <h3 className="text-[1.0625rem]">Qué queda</h3>
        {(fotosQueQuedan > 0 || (r && r.propuestasRevisadas + r.denuncias > 0)) && (
          <ul className="mt-1">
            {fotosQueQuedan > 0 && <Renglon numero={fotosQueQuedan} uno="foto publicada" varios="fotos publicadas" detalle="Sin tu nombre." />}
            {r && r.propuestasRevisadas > 0 && (
              <Renglon numero={r.propuestasRevisadas} uno="propuesta ya revisada" varios="propuestas ya revisadas" detalle="Sin autor: son datos del comercio." />
            )}
            {r && r.denuncias > 0 && <Renglon numero={r.denuncias} uno="denuncia enviada" varios="denuncias enviadas" detalle="Sin autor y sin tu texto." />}
          </ul>
        )}
        <p className="mt-1 text-[0.875rem] text-musgo">
          El registro de auditoría se conserva con un número interno. Las copias de respaldo anteriores a la baja pueden conservar tus datos.
        </p>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={alCancelar} className={clasesBoton("contorno")}>
          Cancelar
        </button>
        <Boton variante="monte" onClick={alSeguir}>
          Continuar con la baja
        </Boton>
      </div>
    </div>
  );
}

function PasoConfirmar({
  resumen: r,
  conservar,
  texto,
  alEscribir,
  falla,
  pendiente,
  alVolver,
  alConfirmar,
}: {
  resumen: ResumenEliminacion | null;
  conservar: boolean;
  texto: string;
  alEscribir: (v: string) => void;
  falla: Falla | null;
  pendiente: boolean;
  alVolver: () => void;
  alConfirmar: (e: FormEvent) => void;
}) {
  const inicio = useFocoAlMontar<HTMLParagraphElement>();
  const id = useId();
  const codigo = falla?.codigo;
  const bloqueado = codigo === "es_admin" || codigo === "cuenta_suspendida";
  const reingresar = !bloqueado && (codigo === "sesion_antigua" || codigo === "sin_sesion" || (!codigo && r?.sesionReciente === false));
  const errorCampo = codigo === "confirmacion_invalida" ? falla?.mensaje : undefined;
  // Los conteos en cero no se nombran.
  const seBorran = [
    "tu cuenta",
    r && r.votos > 0 ? `${r.votos} ${r.votos === 1 ? "voto" : "votos"}` : null,
    r && r.resenas > 0 ? `${r.resenas} ${r.resenas === 1 ? "reseña" : "reseñas"}` : null,
  ].filter((parte): parte is string => parte !== null);
  const detalleBorrado =
    seBorran.length === 1 ? "tu cuenta y tu perfil" : `${seBorran.slice(0, -1).join(", ")} y ${seBorran[seBorran.length - 1]}`;
  const volver = (
    <button type="button" onClick={alVolver} disabled={pendiente} className={clasesBoton("contorno")}>
      Volver
    </button>
  );

  return (
    <div className="mt-3 motion-safe:animate-[aparecer_200ms_var(--ease-salida)]">
      <p ref={inicio} tabIndex={-1} className="leading-snug outline-none">
        {r
          ? `Se borran ${detalleBorrado}${conservar ? ". Tus fotos aprobadas quedan publicadas sin tu nombre" : ""}. No se puede deshacer.`
          : "Se borran tu cuenta y lo que hiciste con ella. No se puede deshacer."}
      </p>

      {bloqueado ? (
        <>
          <Aviso tono="error" className="mt-4">
            <p className="font-bold">{falla?.mensaje}</p>
            <Link href="/contacto" className={enlaceContacto}>
              Ir a contacto
            </Link>
          </Aviso>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">{volver}</div>
        </>
      ) : reingresar ? (
        <>
          <div role="alert" className="mt-4 rounded-medio bg-aviso-claro px-3.5 py-3 text-[0.9375rem] leading-snug text-aviso">
            <p className="font-bold">Volvé a ingresar para confirmar que sos vos.</p>
            <p className="mt-1">
              La baja se puede hacer hasta {MINUTOS_REAUTENTICACION} minutos después de iniciar sesión. Entrás con Google, volvés a tu cuenta y la confirmás.
            </p>
          </div>
          <div className="mt-4">
            <BotonGoogle siguiente="/mi-cuenta" />
          </div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:justify-end">{volver}</div>
        </>
      ) : (
        <form onSubmit={alConfirmar} noValidate className="mt-4">
          <label htmlFor={id} className={claseEtiquetaCampo}>
            Escribí {PALABRA_CONFIRMACION} para confirmar
          </label>
          <input
            id={id}
            value={texto}
            onChange={(e) => alEscribir(e.target.value)}
            readOnly={pendiente}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={errorCampo ? true : undefined}
            aria-describedby={errorCampo ? `${id}-error` : `${id}-ayuda`}
            className={claseCampo}
          />
          <p id={`${id}-ayuda`} className="mt-1.5 text-[0.875rem] text-musgo">
            En mayúsculas, tal cual.
          </p>
          <ErrorCampo id={`${id}-error`}>{errorCampo}</ErrorCampo>

          {falla && !errorCampo && (
            <Aviso tono="error" className="mt-3">
              <p className="font-bold">{falla.mensaje}</p>
              <Link href="/contacto" className={enlaceContacto}>
                Ir a contacto
              </Link>
            </Aviso>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
            {volver}
            <Boton type="submit" variante="peligro" cargando={pendiente} disabled={texto !== PALABRA_CONFIRMACION || codigo === "limite"}>
              {pendiente ? "Eliminando…" : "Eliminar mi cuenta"}
            </Boton>
          </div>
          <p aria-live="polite" className="sr-only">
            {pendiente ? "Eliminando tu cuenta" : ""}
          </p>
        </form>
      )}
    </div>
  );
}
