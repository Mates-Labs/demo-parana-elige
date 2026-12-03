"use client";

// Formulario de propuesta (DEMOSTRACIÓN): valida en el navegador, simula el
// envío y muestra la confirmación. No guarda ni sube nada.

import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { IlustracionProponer } from "@/components/ilustraciones/Pequenas";
import { Boton } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";
import { AvisoDemo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";

type Grupo = { seccion: string; opciones: { valor: string; texto: string }[] };
type Errores = Partial<Record<"nombre" | "categoria" | "barrio" | "descripcion", string>>;

const BARRIOS = ["Centro", "Parque Urquiza", "Bajada Grande", "Puerto Sánchez", "San Agustín", "Otro"];

export function FormularioPropuesta({ categorias }: { categorias: Grupo[] }) {
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [largo, setLargo] = useState(0);

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const nuevos: Errores = {};
    if (!String(datos.get("nombre") ?? "").trim()) nuevos.nombre = "Escribí el nombre del lugar.";
    if (!datos.get("categoria")) nuevos.categoria = "Elegí una categoría.";
    if (!datos.get("barrio")) nuevos.barrio = "Elegí el barrio.";
    if (String(datos.get("descripcion") ?? "").trim().length < 20)
      nuevos.descripcion = "Contanos un poco más (al menos 20 caracteres).";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      // Lleva el foco al primer campo con error.
      const primero = Object.keys(nuevos)[0];
      e.currentTarget.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus();
      return;
    }
    setEnviando(true);
    window.setTimeout(() => {
      setEnviando(false);
      setEnviado(String(datos.get("nombre")));
    }, 900);
  }

  if (enviado) {
    return (
      <div className="flex flex-col items-center gap-4 self-start rounded-grande bg-white px-6 py-12 text-center ring-1 ring-linea">
        <IlustracionProponer className="h-auto w-44" />
        <h2 className="text-[1.75rem] leading-tight font-black">¡Gracias! Recibimos tu propuesta</h2>
        <p className="max-w-[40ch] text-gris">
          Vamos a revisar <strong className="text-marino">{enviado}</strong> en los próximos días. Podés seguir el
          estado desde Mi cuenta.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Boton href="/mi-cuenta" variante="marino" tamano="chico">
            Ver mis propuestas
          </Boton>
          <button
            type="button"
            onClick={() => {
              setEnviado(null);
              setFoto(null);
              setLargo(0);
            }}
            className="h-10 rounded-full px-4 font-bold text-marino underline-offset-4 hover:underline"
          >
            Proponer otro
          </button>
        </div>
      </div>
    );
  }

  const campo = (nombre: keyof Errores) => ({
    "aria-invalid": Boolean(errores[nombre]) || undefined,
    "aria-describedby": errores[nombre] ? `error-${nombre}` : undefined,
  });

  return (
    <form
      noValidate
      onSubmit={enviar}
      className="flex flex-col gap-6 rounded-grande bg-white p-5 ring-1 ring-linea sm:p-8"
    >
      <AvisoDemo>Formulario de demostración: no se envía ni se guarda nada.</AvisoDemo>

      <Campo etiqueta="Nombre del lugar" id="nombre" error={errores.nombre}>
        <input id="nombre" name="nombre" type="text" autoComplete="off" placeholder="Ej.: Bodegón Ejemplo" className={claseCampo} {...campo("nombre")} />
      </Campo>

      <div className="grid gap-6 sm:grid-cols-2">
        <Campo etiqueta="Categoría" id="categoria" error={errores.categoria}>
          <Selector id="categoria" {...campo("categoria")}>
            <option value="">Elegí una</option>
            {categorias.map((g) => (
              <optgroup key={g.seccion} label={g.seccion}>
                {g.opciones.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </optgroup>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Barrio" id="barrio" error={errores.barrio}>
          <Selector id="barrio" {...campo("barrio")}>
            <option value="">Elegí uno</option>
            {BARRIOS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </Selector>
        </Campo>
      </div>

      <Campo etiqueta="Dirección" id="direccion" opcional ayuda="Calle y número, o una referencia: “frente a la plaza”.">
        <input id="direccion" name="direccion" type="text" className={claseCampo} />
      </Campo>

      <Campo etiqueta="¿Por qué lo recomendás?" id="descripcion" error={errores.descripcion}>
        <textarea
          id="descripcion"
          name="descripcion"
          rows={4}
          maxLength={400}
          onChange={(e) => setLargo(e.target.value.length)}
          placeholder="Qué tiene de especial, qué conviene pedir, a qué hora ir…"
          className={`${claseCampo} resize-y`}
          {...campo("descripcion")}
        />
        <p className="mt-1 text-right text-[0.8125rem] text-gris">{largo}/400</p>
      </Campo>

      <div className="grid gap-6 sm:grid-cols-2">
        <Campo etiqueta="Instagram" id="instagram" opcional>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gris">@</span>
            <input id="instagram" name="instagram" type="text" className={`${claseCampo} pl-8`} />
          </div>
        </Campo>
        <Campo etiqueta="WhatsApp" id="whatsapp" opcional>
          <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" placeholder="343 …" className={claseCampo} />
        </Campo>
      </div>

      <div>
        <p className={claseEtiquetaCampo}>
          Foto <span className="font-normal text-gris">(opcional)</span>
        </p>
        <label
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-tarjeta border-2 border-dashed p-6 text-center transition-colors ${
            foto ? "border-verde bg-verde-claro" : "border-arena-oscura bg-crema hover:border-marino"
          }`}
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white text-marino shadow-sm">
            <Icono nombre={foto ? "check" : "subir"} className="size-6" />
          </span>
          {foto ? (
            <span className="font-bold">{foto}</span>
          ) : (
            <>
              <span className="font-bold">Elegí una foto del lugar</span>
              <span className="text-[0.8125rem] text-gris">JPG, PNG o WebP de hasta 2 MB. Que sea tuya.</span>
            </>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => setFoto(e.target.files?.[0]?.name ?? null)}
          />
        </label>
      </div>

      <div className="flex flex-col gap-4 border-t border-linea pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-[0.875rem] text-gris">
          <Icono nombre="escudo" className="mt-0.5 size-4 shrink-0" />
          Revisamos cada propuesta antes de publicarla.
        </p>
        <Boton type="submit" variante="primario" cargando={enviando} className="sm:min-w-56">
          {enviando ? "Enviando…" : "Enviar propuesta"}
        </Boton>
      </div>
    </form>
  );
}

function Campo({
  etiqueta,
  id,
  error,
  opcional,
  ayuda,
  children,
}: {
  etiqueta: string;
  id: string;
  error?: string;
  opcional?: boolean;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={claseEtiquetaCampo}>
        {etiqueta} {opcional && <span className="font-normal text-gris">(opcional)</span>}
      </label>
      {children}
      {ayuda && !error && <p className="mt-1.5 text-[0.8125rem] text-gris">{ayuda}</p>}
      {error && (
        <p id={`error-${id}`} className="mt-1.5 flex items-center gap-1.5 text-[0.875rem] font-semibold text-error">
          <Icono nombre="alerta" className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function Selector({ id, children, ...resto }: { id: string; children: ReactNode } & ComponentProps<"select">) {
  return (
    <div className="relative">
      <select id={id} name={id} defaultValue="" className={`${claseCampo} appearance-none pr-10`} {...resto}>
        {children}
      </select>
      <Icono nombre="chevron-abajo" className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-gris" />
    </div>
  );
}
