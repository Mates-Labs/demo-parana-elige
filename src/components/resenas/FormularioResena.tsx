"use client";

// "Contá cómo te fue" y la reseña propia. El borrador se guarda mientras se escribe y sobrevive al
// ingreso con Google; al volver se restaura y la persona confirma con "Publicar" (nunca sale solo).

import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useParticipacion } from "@/components/participacion/Participacion";
import { Boton } from "@/components/ui/Boton";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { Trampa } from "@/components/ui/Trampa";
import { Aviso, claseCampo, claseEtiquetaCampo, ErrorCampo } from "@/components/ui/Varios";
import { borrarMiResena, guardarResena } from "@/lib/acciones/resenas";
import { useBorradorResena, type CamposResena } from "@/lib/cliente/borrador-resena";
import { ASPECTOS, ASPECTOS_MAX, ETIQUETA_ASPECTO, TEXTO_MAX, TEXTO_MIN, type Aspecto, type MiResena } from "@/lib/resenas";
import { esquemaResena, limpiarTextoResena, problemaDeTextoResena } from "@/lib/validacion/resena";
import { useInformarResenaPropia } from "./ContextoResenaPropia";
import { EsqueletoFormularioResena } from "./EsqueletoFormularioResena";
import { ListaAspectos, Veredicto } from "./Veredicto";

type Props = {
  lugarId: string;
  lugarNombre: string;
  miResena: MiResena | null;
  /** Responsable verificado del lugar: no puede reseñarlo. */
  esResponsable?: boolean;
  /** Cantidad de reseñas publicadas (cambia el título de la invitación). */
  cantidad: number;
};

export function FormularioResena(props: Props) {
  const { lugarId, miResena, esResponsable } = props;
  const { borrador, listo } = useBorradorResena(lugarId);
  const [editando, setEditando] = useState(false);
  const [recibida, setRecibida] = useState<string | null>(null);
  const [bloqueo, setBloqueo] = useState<string | null>(null);
  useInformarResenaPropia(miResena?.id ?? null);

  if (bloqueo || esResponsable) {
    return (
      <Aviso tono="info" className="mt-5">
        {bloqueo ?? "Sos responsable de este lugar, así que no podés reseñarlo."}
      </Aviso>
    );
  }
  if (!listo) return <EsqueletoFormularioResena />;

  // Un borrador de una edición a medias reabre la edición.
  const retomaEdicion = Boolean(miResena && miResena.estado !== "oculta" && borrador);
  if (miResena && !editando && !retomaEdicion) {
    return (
      <ResenaPropia
        {...props}
        miResena={miResena}
        alEditar={() => {
          setRecibida(null);
          setEditando(true);
        }}
        alBorrar={() => setRecibida(null)}
      />
    );
  }
  if (!miResena && recibida) {
    return (
      <div role="status">
        <Aviso tono="exito" className="mt-5">
          {recibida}
        </Aviso>
      </div>
    );
  }
  return (
    <Campos
      key={miResena?.id ?? "nueva"}
      {...props}
      alGuardar={(mensaje) => {
        setEditando(false);
        setRecibida(mensaje);
      }}
      alBloquear={setBloqueo}
      alCancelar={miResena ? () => setEditando(false) : undefined}
    />
  );
}

// ---------------------------------------------------------------------------
// Mi reseña (cualquier estado)
// ---------------------------------------------------------------------------
const ESTADOS = {
  pendiente: { tono: "aviso", texto: "En revisión: se publica cuando la revisemos." },
  publicada: { tono: "exito", texto: "Publicada." },
  rechazada: { tono: "error", texto: "Rechazada" },
  oculta: { tono: "error", texto: "Oculta por moderación. No se puede editar." },
} as const;

function ResenaPropia({ lugarId, miResena, alEditar, alBorrar }: Props & { miResena: MiResena; alEditar: () => void; alBorrar: () => void }) {
  const toast = useToast();
  const { limpiar } = useBorradorResena(lugarId);
  const [confirmar, setConfirmar] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const estado = ESTADOS[miResena.estado];

  async function borrar() {
    setBorrando(true);
    setError(null);
    try {
      const r = await borrarMiResena(lugarId);
      if (r.ok) {
        limpiar();
        alBorrar();
        setConfirmar(false);
        toast.exito(r.mensaje);
        return;
      }
      setError(r.mensaje);
    } catch {
      setError("No pudimos borrar tu reseña. Revisá tu conexión y probá de nuevo.");
    } finally {
      setBorrando(false);
    }
  }

  return (
    <section aria-labelledby="tu-resena" className="mt-5 rounded-tarjeta bg-durazno p-4 sm:p-5">
      <h3 id="tu-resena" className="text-[1.125rem]">
        Tu reseña
      </h3>
      <Aviso tono={estado.tono} className="mt-3">
        {miResena.estado === "rechazada"
          ? `Rechazada${miResena.motivoRechazo ? `: ${miResena.motivoRechazo.replace(/\.$/, "")}` : ""}. Editala y la revisamos de nuevo.`
          : estado.texto}
      </Aviso>
      <div className="mt-3 rounded-medio bg-hoja p-4">
        <Veredicto recomienda={miResena.recomienda} />
        <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{miResena.texto}</p>
        {miResena.aspectos.length > 0 && (
          <div className="mt-2.5">
            <ListaAspectos aspectos={miResena.aspectos} />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {miResena.estado !== "oculta" && (
          <Boton variante="monte" onClick={alEditar}>
            Editar
          </Boton>
        )}
        <Boton
          variante="contorno"
          onClick={() => {
            setError(null);
            setConfirmar(true);
          }}
        >
          Borrar
        </Boton>
      </div>

      <Modal abierto={confirmar} alCerrar={() => !borrando && setConfirmar(false)} titulo="¿Borrar tu reseña?" tituloVisible ancho="sm:max-w-[24rem]">
        <p className="pt-1 text-musgo">Se borra para siempre. Después podés escribir una nueva.</p>
        {error && (
          <p role="alert" className="mt-3 rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton variante="suave" onClick={() => setConfirmar(false)} disabled={borrando}>
            Conservarla
          </Boton>
          <Boton variante="peligro" onClick={() => void borrar()} cargando={borrando}>
            Borrar reseña
          </Boton>
        </div>
      </Modal>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Formulario (alta o edición)
// ---------------------------------------------------------------------------
type Errores = Partial<Record<"recomienda" | "texto" | "aspectos", string>>;

function problemasDe(lugarId: string, c: CamposResena): Errores {
  const errores: Errores = {};
  const r = esquemaResena.safeParse({ lugarId, recomienda: c.recomienda ?? undefined, texto: c.texto, aspectos: c.aspectos });
  if (!r.success) {
    for (const issue of r.error.issues) {
      const campo = issue.path[0];
      if (campo === "recomienda" || campo === "texto" || campo === "aspectos") errores[campo] ??= issue.message;
    }
  }
  if (!errores.texto) {
    const problema = problemaDeTextoResena(limpiarTextoResena(c.texto));
    if (problema) errores.texto = problema;
  }
  return errores;
}

function Campos({
  lugarId,
  lugarNombre,
  miResena,
  cantidad,
  alGuardar,
  alBloquear,
  alCancelar,
}: Props & { alGuardar: (mensaje: string) => void; alBloquear: (mensaje: string) => void; alCancelar?: () => void }) {
  const toast = useToast();
  const { sesion, listo, perfilListo } = useSesion();
  const { pedirIngreso, pedirConsentimiento } = useParticipacion();
  const { borrador, guardar, limpiar } = useBorradorResena(lugarId);
  const [campos, setCampos] = useState<CamposResena>(() => ({
    recomienda: borrador?.recomienda ?? miResena?.recomienda ?? null,
    texto: borrador?.texto ?? miResena?.texto ?? "",
    aspectos: borrador?.aspectos ?? miResena?.aspectos ?? [],
  }));
  const [volvio] = useState(() => borrador?.pendiente === true);
  const [trampa, setTrampa] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);

  // Volvió del ingreso: que encuentre lo que había escrito sin buscarlo. El salto es instantáneo a
  // propósito: el `scroll-behavior: smooth` del sitio anima, y durante una carga la animación se
  // puede perder y dejar la página arriba. Si no entra entero, se alinea arriba (respeta scroll-padding).
  useEffect(() => {
    const el = formulario.current;
    if (!volvio || !el) return;
    const entra = el.offsetHeight <= window.innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop || "0");
    el.scrollIntoView({ block: entra ? "center" : "start", behavior: "instant" });
  }, [volvio]);

  function cambiar(parcial: Partial<CamposResena>) {
    const nuevos = { ...campos, ...parcial };
    setCampos(nuevos);
    guardar(nuevos);
    setErrorGeneral(null);
    // Mientras escribe solo se quitan o actualizan errores ya mostrados.
    if (Object.keys(errores).length > 0) {
      const vigentes = problemasDe(lugarId, nuevos);
      setErrores((e) => Object.fromEntries(Object.keys(e).flatMap((k) => (vigentes[k as keyof Errores] ? [[k, vigentes[k as keyof Errores]]] : []))));
    }
  }

  function enfocar(problemas: Errores) {
    const id = problemas.texto ? "resena-texto" : problemas.aspectos ? "resena-aspecto-atencion" : null;
    if (id) document.getElementById(id)?.focus();
  }

  async function enviar() {
    setErrorGeneral(null);
    setEnviando(true);
    try {
      const r = await guardarResena({ lugarId, recomienda: campos.recomienda, texto: campos.texto, aspectos: campos.aspectos, trampa });
      if (r.ok) {
        limpiar();
        toast.exito(r.mensaje);
        alGuardar(r.mensaje);
        return;
      }
      switch (r.codigo) {
        case "sin_sesion":
          guardar(campos, { pendiente: true });
          pedirIngreso({ para: "resena" });
          return;
        case "sin_consentimiento":
          pedirConsentimiento(() => void enviar());
          return;
        case "propio_lugar":
          limpiar();
          alBloquear(r.mensaje);
          return;
        default: {
          const delServidor = (r.campos ?? {}) as Errores;
          setErrores(delServidor);
          setErrorGeneral(r.mensaje);
          enfocar(delServidor);
        }
      }
    } catch {
      setErrorGeneral("No pudimos enviar tu reseña. Lo que escribiste sigue acá: revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function alEnviar() {
    if (enviando || !listo || (sesion && !perfilListo)) return;
    const problemas = problemasDe(lugarId, campos);
    setErrores(problemas);
    if (Object.keys(problemas).length > 0) {
      setErrorGeneral(null);
      enfocar(problemas);
      return;
    }
    if (!sesion) {
      guardar(campos, { pendiente: true });
      pedirIngreso({ para: "resena" });
      return;
    }
    if (sesion.baneado) {
      setErrorGeneral("Tu cuenta está suspendida y no puede publicar reseñas. Si creés que es un error, escribinos desde Contacto.");
      return;
    }
    pedirConsentimiento(() => void enviar());
  }

  const abierto = campos.recomienda !== null || campos.texto !== "" || Boolean(miResena);
  const largo = limpiarTextoResena(campos.texto).length;
  const lleno = campos.aspectos.length >= ASPECTOS_MAX;
  const titulo = miResena ? "Editá tu reseña" : cantidad === 0 ? "Sé el primero en contar cómo te fue" : "Contá cómo te fue";

  return (
    <form
      ref={formulario}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        alEnviar();
      }}
      className="mt-5 rounded-tarjeta bg-durazno p-4 sm:p-5"
      aria-labelledby="titulo-resena"
    >
      <h3 id="titulo-resena" className="text-[1.125rem]">
        {titulo}
      </h3>
      {volvio && sesion && (
        <p role="status" className="mt-2 text-[0.9375rem] font-bold">
          Tu texto quedó guardado. Revisalo y publicalo.
        </p>
      )}

      <fieldset className="mt-3">
        <legend className="sr-only">¿Recomendás {lugarNombre}?</legend>
        <div className="grid grid-cols-2 gap-2">
          {([true, false] as const).map((valor) => {
            const Ic = valor ? ThumbsUp : ThumbsDown;
            return (
              <label key={String(valor)} className="relative flex cursor-pointer">
                <input
                  type="radio"
                  name={`recomienda-${lugarId}`}
                  checked={campos.recomienda === valor}
                  onChange={() => cambiar({ recomienda: valor })}
                  className="peer sr-only"
                />
                <span className="presionable flex min-h-16 w-full flex-col items-center justify-center gap-1.5 rounded-medio text-center min-[420px]:flex-row min-[420px]:gap-2 bg-hoja px-2.5 py-3 text-[0.9375rem] leading-tight font-bold ring-1 ring-linea-2 ring-inset peer-checked:bg-monte peer-checked:text-white peer-checked:ring-monte peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lapacho active:scale-[0.97]">
                  <Ic className="size-5 shrink-0" aria-hidden="true" />
                  {valor ? "Lo recomiendo" : "No lo recomiendo"}
                </span>
              </label>
            );
          })}
        </div>
        <ErrorCampo id="resena-recomienda-error">{errores.recomienda}</ErrorCampo>
      </fieldset>

      {abierto && (
        <div className="motion-safe:animate-[subir_220ms_var(--ease-salida)]">
          <div className="mt-4">
            <label htmlFor="resena-texto" className={claseEtiquetaCampo}>
              Tu experiencia
            </label>
            <textarea
              id="resena-texto"
              value={campos.texto}
              onChange={(e) => cambiar({ texto: e.target.value })}
              onBlur={() => {
                if (campos.texto.trim() === "") return;
                const problema = problemasDe(lugarId, campos).texto;
                if (problema) setErrores((e) => ({ ...e, texto: problema }));
              }}
              rows={4}
              maxLength={TEXTO_MAX * 3}
              aria-invalid={errores.texto ? true : undefined}
              aria-describedby={`resena-texto-ayuda${errores.texto ? " resena-texto-error" : ""}`}
              className={`${claseCampo} resize-y`}
            />
            <div id="resena-texto-ayuda" className="mt-1 flex justify-between gap-3 text-[0.8125rem] text-musgo">
              <span>
                De {TEXTO_MIN} a {TEXTO_MAX} caracteres, sin enlaces ni teléfonos.
              </span>
              <span className={`num shrink-0 ${largo > TEXTO_MAX ? "font-bold text-error" : ""}`}>
                {largo} / {TEXTO_MAX}
              </span>
            </div>
            <ErrorCampo id="resena-texto-error">{errores.texto}</ErrorCampo>
          </div>

          <fieldset className="mt-4" aria-describedby="resena-aspectos-ayuda">
            <legend className="text-[0.9375rem] font-bold">
              ¿Qué se destaca? <span className="font-normal text-musgo">(opcional)</span>
            </legend>
            <p id="resena-aspectos-ayuda" className="mb-2 text-[0.8125rem] text-musgo" aria-live="polite">
              {lleno ? `Elegiste ${ASPECTOS_MAX}. Sacá uno para elegir otro.` : `Hasta ${ASPECTOS_MAX}.`}
            </p>
            <div className="flex flex-wrap gap-2">
              {ASPECTOS.map((a: Aspecto) => {
                const elegido = campos.aspectos.includes(a);
                const bloqueado = lleno && !elegido;
                return (
                  <label key={a} className={`relative ${bloqueado ? "cursor-not-allowed" : "cursor-pointer"}`}>
                    <input
                      id={`resena-aspecto-${a}`}
                      type="checkbox"
                      checked={elegido}
                      aria-disabled={bloqueado || undefined}
                      onChange={() => {
                        if (bloqueado) return;
                        cambiar({ aspectos: elegido ? campos.aspectos.filter((x) => x !== a) : [...campos.aspectos, a] });
                      }}
                      className="peer sr-only"
                    />
                    <span
                      className={`presionable flex h-11 items-center rounded-full bg-hoja px-4 text-[0.9375rem] ring-1 ring-linea-2 ring-inset peer-checked:bg-monte peer-checked:font-bold peer-checked:text-white peer-checked:ring-monte peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lapacho ${bloqueado ? "opacity-50" : "active:scale-[0.97]"}`}
                    >
                      {ETIQUETA_ASPECTO[a]}
                    </span>
                  </label>
                );
              })}
            </div>
            <ErrorCampo id="resena-aspectos-error">{errores.aspectos}</ErrorCampo>
          </fieldset>

          <Trampa valor={trampa} alCambiar={setTrampa} />

          {errorGeneral && (
            <p role="alert" className="mt-4 rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
              {errorGeneral}
            </p>
          )}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Boton type="submit" cargando={enviando} className="w-full sm:w-auto">
              {enviando ? "Enviando…" : miResena ? "Guardar cambios" : "Publicar reseña"}
            </Boton>
            {alCancelar && (
              <Boton
                variante="suave"
                onClick={() => {
                  limpiar();
                  alCancelar();
                }}
                disabled={enviando}
              >
                Descartar cambios
              </Boton>
            )}
          </div>
          <p className="mt-2 text-[0.8125rem] text-musgo">
            Se publica con tu nombre y la inicial del apellido, después de revisarla.{miResena?.estado === "publicada" ? " Al editarla vuelve a revisión." : ""}
          </p>
        </div>
      )}
    </form>
  );
}
