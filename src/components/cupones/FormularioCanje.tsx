"use client";

// El responsable verificado de un lugar marca un código como usado. Nunca se muestran datos de otras personas:
// solo el título del beneficio y si el código sirve.

import { Check } from "lucide-react";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { canjearCupon, type CodigoErrorCanje } from "@/lib/acciones/cupones";
import { formatearCodigo, normalizarCodigo } from "@/lib/cupones";
import { fechaConHora } from "./formato";

const MENSAJES: Record<CodigoErrorCanje, string> = {
  no_existe: "Ese código no existe para este lugar. Revisá que esté bien escrito: tiene 8 letras y números.",
  ya_usado: "Ese código ya fue canjeado. No se entrega otra vez.",
  vencido: "Ese código venció. No corresponde entregar el beneficio.",
  suspendido: "Ese código no se puede canjear ahora. Pedile a la persona que escriba a Paraná Elige.",
  no_responsable: "Solo el responsable verificado del lugar puede canjear códigos.",
  limite: "Hiciste demasiados intentos hoy. Probá de nuevo mañana.",
  sin_sesion: "Tu sesión venció. Volvé a ingresar.",
  sin_consentimiento: "Tenés que aceptar los Términos para seguir.",
  baneado: "Tu cuenta está suspendida.",
  no_autorizado: "No tenés permiso para canjear códigos acá.",
  datos_invalidos: "Revisá el código e intentá de nuevo.",
  no_encontrado: "Ese código no existe para este lugar.",
  sin_configurar: "El canje no está disponible por ahora. Probá más tarde.",
  error: "No pudimos comprobar el código. Probá de nuevo en un rato.",
};

type Resultado = { tipo: "ok"; titulo: string; usadoEn: string; codigo: string } | { tipo: "error"; mensaje: string } | null;

export function FormularioCanje({ lugarId, lugarNombre }: { lugarId: string; lugarNombre: string }) {
  const [codigo, setCodigo] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado>(null);
  const [pendiente, iniciar] = useTransition();
  const entrada = useRef<HTMLInputElement>(null);
  const idCampo = useId();

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (pendiente) return;
    setResultado(null);
    const normalizado = normalizarCodigo(codigo);
    if (!normalizado) {
      setErrorCampo("Un código tiene 8 letras y números, por ejemplo PE-ABCD-2345. No lleva 0, O, 1 ni I.");
      entrada.current?.focus();
      return;
    }
    setErrorCampo(null);
    iniciar(async () => {
      try {
        const r = await canjearCupon(normalizado, lugarId);
        if (r.ok) {
          setResultado({ tipo: "ok", titulo: r.datos.titulo, usadoEn: r.datos.usadoEn, codigo: normalizado });
          setCodigo("");
        } else {
          setResultado({ tipo: "error", mensaje: MENSAJES[r.codigo as CodigoErrorCanje] ?? r.mensaje });
        }
      } catch {
        setResultado({ tipo: "error", mensaje: "No pudimos comprobar el código. Revisá tu conexión y probá de nuevo." });
      }
      entrada.current?.focus();
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      <div>
        <label htmlFor={idCampo} className={claseEtiquetaCampo}>
          Código de la persona
        </label>
        <input
          ref={entrada}
          id={idCampo}
          value={codigo}
          onChange={(e) => {
            setCodigo(e.target.value.toUpperCase());
            if (errorCampo) setErrorCampo(null);
          }}
          onBlur={() => {
            if (codigo.trim() && !normalizarCodigo(codigo)) setErrorCampo("Un código tiene 8 letras y números, por ejemplo PE-ABCD-2345. No lleva 0, O, 1 ni I.");
          }}
          maxLength={20}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="PE-ABCD-2345"
          aria-invalid={Boolean(errorCampo)}
          aria-describedby={`${idCampo}-ayuda${errorCampo ? ` ${idCampo}-error` : ""}`}
          className={`${claseCampo} num font-titulo font-bold tracking-[0.06em]`}
        />
        <p id={`${idCampo}-ayuda`} className="mt-1.5 text-[0.875rem] text-musgo">
          Se canjea una sola vez y queda marcado como usado: desde acá no se puede deshacer. Podés escribirlo con o sin guiones.
        </p>
        <ErrorCampo id={`${idCampo}-error`}>{errorCampo}</ErrorCampo>
      </div>
      <button type="submit" aria-busy={pendiente || undefined} className={`${clasesBoton("monte", "medio")} self-start`}>
        {pendiente && <Spinner />}
        Canjear código
      </button>

      <div aria-live="polite" className="empty:hidden">
        {resultado?.tipo === "ok" && (
          <div className="flex items-start gap-3 rounded-medio bg-ok-claro px-4 py-3.5 text-ok">
            <Check className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">Código {formatearCodigo(resultado.codigo)} canjeado.</p>
              <p className="mt-0.5 text-[0.9375rem] [overflow-wrap:anywhere]">
                Entregá en {lugarNombre}: {resultado.titulo}
              </p>
              <p className="num mt-0.5 text-[0.875rem]">Marcado como usado el {fechaConHora(resultado.usadoEn)}.</p>
            </div>
          </div>
        )}
        {resultado?.tipo === "error" && (
          <p role="alert" className="rounded-medio bg-error-claro px-4 py-3.5 text-[0.9375rem] font-semibold text-error">
            {resultado.mensaje}
          </p>
        )}
      </div>
    </form>
  );
}
