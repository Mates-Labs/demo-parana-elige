"use client";

// "¿Falta tu lugar favorito?": formulario mínimo para proponer un lugar.
// Nombre, ranking, zona y un comentario opcional. Sin sesión, pide ingresar
// y envía al volver.

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { useSesion } from "@/components/auth/SesionProvider";
import { proponerLugar } from "@/lib/acciones/participacion";
import { BARRIOS } from "@/lib/barrios";
import { useParticipacion } from "./Participacion";

export type PrefillPropuesta = { nombre?: string; categoriaSlug?: string };

export function HojaPropuesta({ abierta, prefill, alCerrar }: { abierta: boolean; prefill?: PrefillPropuesta; alCerrar: () => void }) {
  return (
    <Modal abierto={abierta} alCerrar={alCerrar} titulo="Sumá un lugar" tituloVisible ancho="sm:max-w-[30rem]">
      <FormularioPropuesta prefill={prefill} alTerminar={alCerrar} />
    </Modal>
  );
}

export function FormularioPropuesta({ prefill, alTerminar }: { prefill?: PrefillPropuesta; alTerminar?: () => void }) {
  const { sesion } = useSesion();
  const { pedirIngreso, pedirConsentimiento, secciones } = useParticipacion();
  const [nombre, setNombre] = useState(prefill?.nombre ?? "");
  const [categoria, setCategoria] = useState(prefill?.categoriaSlug ?? "");
  const [barrio, setBarrio] = useState("");
  const [comentario, setComentario] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);

  const categoriaElegida = secciones.flatMap((s) => s.categorias).find((c) => c.slug === categoria) ?? null;

  async function enviar() {
    setEnviando(true);
    setErrorGeneral(null);
    try {
      const r = await proponerLugar({
        nombre,
        categoriaIds: categoriaElegida ? [categoriaElegida.id] : [],
        barrio,
        descripcion: comentario.trim() || undefined,
      });
      if (r.ok) {
        setEnviada(r.datos.nombre);
        return;
      }
      if (r.codigo === "sin_sesion") {
        pedirIngreso();
        return;
      }
      if (r.codigo === "sin_consentimiento") {
        pedirConsentimiento(() => void enviar());
        return;
      }
      const campos = r.campos ?? {};
      setErrores({ ...campos, categoria: campos.categoriaIds ?? campos.categoria ?? "" });
      if (!r.campos) setErrorGeneral(r.mensaje);
    } catch {
      setErrorGeneral("No pudimos enviar tu propuesta. Revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function alEnviar(e: FormEvent) {
    e.preventDefault();
    const campos: Record<string, string> = {};
    if (nombre.trim().length < 2) campos.nombre = "Escribí el nombre del lugar.";
    if (!categoria) campos.categoria = "Elegí en qué ranking va.";
    if (!barrio.trim()) campos.barrio = "Contanos en qué zona queda.";
    setErrores(campos);
    const primero = Object.keys(campos)[0];
    if (primero) {
      document.getElementById(`prop-${primero}`)?.focus();
      return;
    }
    if (!sesion) {
      pedirIngreso();
      return;
    }
    void enviar();
  }

  if (enviada) {
    return (
      <div className="flex flex-col items-start gap-3 pt-2 pb-1" role="status">
        <span className="flex size-11 items-center justify-center rounded-full bg-ok-claro text-ok">
          <Check className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-[1.25rem]">Gracias, lo vamos a revisar</h3>
        <p className="text-musgo">
          Si {enviada} cumple con lo básico (que exista y esté en Paraná), aparece en el ranking en unos días.
        </p>
        <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
          <Link
            href="/mi-cuenta"
            onClick={alTerminar}
            className="presionable flex h-12 flex-1 items-center justify-center rounded-full border border-linea-2 px-5 font-bold hover:border-monte"
          >
            Ver mis propuestas
          </Link>
          {alTerminar && (
            <button type="button" onClick={alTerminar} className="presionable h-12 flex-1 rounded-full bg-monte px-5 font-bold text-white hover:bg-monte-2">
              Listo
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4 pt-1">
      <p className="-mt-1 text-musgo">Contanos cuál es y lo sumamos al ranking.</p>

      <div>
        <label htmlFor="prop-nombre" className={claseEtiquetaCampo}>
          Nombre del lugar
        </label>
        <input
          id="prop-nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={80}
          autoComplete="off"
          placeholder="Ej.: Bodegón del Puerto"
          aria-invalid={Boolean(errores.nombre)}
          aria-describedby={errores.nombre ? "prop-nombre-error" : undefined}
          className={claseCampo}
        />
        <ErrorCampo id="prop-nombre-error">{errores.nombre}</ErrorCampo>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="prop-categoria" className={claseEtiquetaCampo}>
            Ranking
          </label>
          <div className="relative">
            <select
              id="prop-categoria"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              aria-invalid={Boolean(errores.categoria)}
              aria-describedby={errores.categoria ? "prop-categoria-error" : undefined}
              className={`${claseCampo} appearance-none pr-10`}
            >
              <option value="">Elegí uno</option>
              {secciones.map((s) => (
                <optgroup key={s.slug} label={s.nombre}>
                  {s.categorias.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nombre}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-musgo" aria-hidden="true" />
          </div>
          <ErrorCampo id="prop-categoria-error">{errores.categoria}</ErrorCampo>
        </div>
        <div>
          <label htmlFor="prop-barrio" className={claseEtiquetaCampo}>
            Zona o barrio
          </label>
          <input
            id="prop-barrio"
            value={barrio}
            onChange={(e) => setBarrio(e.target.value)}
            list="prop-barrios"
            maxLength={60}
            autoComplete="off"
            placeholder="Ej.: Centro"
            aria-invalid={Boolean(errores.barrio)}
            aria-describedby={errores.barrio ? "prop-barrio-error" : undefined}
            className={claseCampo}
          />
          <datalist id="prop-barrios">
            {BARRIOS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
          <ErrorCampo id="prop-barrio-error">{errores.barrio}</ErrorCampo>
        </div>
      </div>

      <div>
        <label htmlFor="prop-comentario" className={claseEtiquetaCampo}>
          ¿Por qué lo recomendás? <span className="font-normal text-musgo">(opcional)</span>
        </label>
        <textarea
          id="prop-comentario"
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          rows={3}
          maxLength={300}
          placeholder="Qué lo hace especial, a quién se lo recomendarías…"
          aria-invalid={Boolean(errores.descripcion)}
          aria-describedby={errores.descripcion ? "prop-comentario-error" : undefined}
          className={`${claseCampo} resize-none`}
        />
        <ErrorCampo id="prop-comentario-error">{errores.descripcion}</ErrorCampo>
      </div>

      {errorGeneral && (
        <p role="alert" className="rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
          {errorGeneral}
        </p>
      )}

      <button
        type="submit"
        aria-busy={enviando || undefined}
        className="presionable mt-1 flex h-12 items-center justify-center gap-2 rounded-full bg-lapacho px-6 font-bold text-white hover:bg-lapacho-hover aria-busy:cursor-progress"
      >
        {enviando && <span className="size-4 animate-girar rounded-full border-2 border-white border-r-transparent" aria-hidden="true" />}
        {enviando ? "Enviando…" : "Enviar propuesta"}
      </button>
    </form>
  );
}
