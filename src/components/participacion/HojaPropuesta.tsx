"use client";

// "¿Falta tu lugar favorito?": formulario para proponer un lugar. Pide nombre,
// rankings, zona y ubicación (tocando el mapa o con la dirección); el contacto
// es opcional. Avisa si ya existe algo parecido. Sin sesión, guarda lo escrito en
// sessionStorage, pide ingresar y lo retoma al volver.

import { Check, ChevronDown, MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import { Aviso, ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { useSesion } from "@/components/auth/SesionProvider";
import { buscarLugaresParecidos, proponerLugar } from "@/lib/acciones/participacion";
import { BARRIOS } from "@/lib/barrios";
import {
  borrarBorrador,
  CAMPOS_VACIOS,
  guardarBorrador,
  leerBorrador,
  tieneContenido,
  type CamposPropuesta,
} from "@/lib/cliente/borrador-propuesta";
import type { Coincidencia } from "@/lib/duplicados";
import { erroresPorCampo, esquemaPropuesta, MAX_CATEGORIAS } from "@/lib/validacion/propuesta";
import { useParticipacion } from "./Participacion";

const MapaSelector = dynamic(() => import("@/components/mapa/MapaSelector").then((m) => m.MapaSelector), {
  ssr: false,
  loading: () => <div className="esqueleto h-full w-full" aria-hidden="true" />,
});

export type PrefillPropuesta = { nombre?: string; categoriaSlug?: string };

export function HojaPropuesta({ abierta, prefill, alCerrar }: { abierta: boolean; prefill?: PrefillPropuesta; alCerrar: () => void }) {
  return (
    <Modal abierto={abierta} alCerrar={alCerrar} titulo="Sumá un lugar" tituloVisible ancho="sm:max-w-[32rem]">
      <FormularioPropuesta prefill={prefill} alTerminar={alCerrar} />
    </Modal>
  );
}

/** Lo que se manda al servidor: vacíos y null se omiten. */
function aPayload(c: CamposPropuesta, confirmarDuplicado: boolean, trampa: string) {
  return {
    nombre: c.nombre,
    categoriaIds: c.categoriaIds,
    barrio: c.barrio,
    direccion: c.direccion,
    lat: c.lat,
    lng: c.lng,
    descripcion: c.descripcion,
    telefono: c.telefono,
    web: c.web,
    instagram: c.instagram,
    whatsapp: c.whatsapp,
    horarioNota: c.horarioNota,
    confirmarDuplicado,
    trampa,
  };
}

const ID_CAMPO: Record<string, string> = {
  nombre: "prop-nombre",
  categoriaIds: "prop-categorias",
  barrio: "prop-barrio",
  ubicacion: "prop-direccion",
  direccion: "prop-direccion",
  descripcion: "prop-comentario",
  telefono: "prop-telefono",
  web: "prop-web",
  instagram: "prop-instagram",
  whatsapp: "prop-whatsapp",
  horarioNota: "prop-horario",
};

export function FormularioPropuesta({ prefill, alTerminar }: { prefill?: PrefillPropuesta; alTerminar?: () => void }) {
  const { sesion } = useSesion();
  const { pedirIngreso, pedirConsentimiento, secciones } = useParticipacion();
  const [campos, setCampos] = useState<CamposPropuesta>(CAMPOS_VACIOS);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [retomada, setRetomada] = useState(false);
  const [mapaAbierto, setMapaAbierto] = useState(false);
  const [avisoMapa, setAvisoMapa] = useState(false);
  const [masDatos, setMasDatos] = useState(false);
  const [trampa, setTrampa] = useState("");
  const [parecidos, setParecidos] = useState<Coincidencia[]>([]);
  const [confirmaDuplicado, setConfirmaDuplicado] = useState(false);
  const restaurado = useRef(false);

  const categoriasPlanas = useMemo(() => secciones.flatMap((s) => s.categorias), [secciones]);

  // Restaura el borrador (o aplica el prefill) una sola vez, ya en el navegador.
  useEffect(() => {
    if (restaurado.current) return;
    restaurado.current = true;
    const borrador = leerBorrador();
    const inicial: CamposPropuesta = { ...CAMPOS_VACIOS };
    if (prefill?.nombre) inicial.nombre = prefill.nombre;
    const cat = categoriasPlanas.find((c) => c.slug === prefill?.categoriaSlug);
    if (cat) inicial.categoriaIds = [cat.id];
    if (borrador && tieneContenido(borrador.campos) && !prefill?.nombre && !cat) {
      const vigentes = new Set(categoriasPlanas.map((c) => c.id));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restaurar desde sessionStorage solo es posible en el navegador, después de hidratar
      setCampos({ ...borrador.campos, categoriaIds: borrador.campos.categoriaIds.filter((id) => vigentes.has(id)) });
      setMasDatos(Boolean(borrador.campos.telefono || borrador.campos.web || borrador.campos.instagram || borrador.campos.whatsapp || borrador.campos.horarioNota));
      setMapaAbierto(borrador.campos.lat !== null);
      if (borrador.pendiente) {
        setRetomada(true);
        guardarBorrador({ ...borrador, pendiente: false });
      }
    } else {
      setCampos(inicial);
    }
  }, [prefill, categoriasPlanas]);

  // Guarda cada cambio (después de restaurar, para no pisar el borrador con un formulario vacío).
  useEffect(() => {
    if (!restaurado.current || enviada) return;
    if (tieneContenido(campos)) guardarBorrador({ campos, pendiente: false });
  }, [campos, enviada]);

  // Aviso de lugares parecidos mientras se escribe el nombre (con pausa).
  const nombreBusqueda = campos.nombre.trim();
  const { lat, lng } = campos;
  useEffect(() => {
    if (nombreBusqueda.length < 3) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- limpiar el aviso cuando el nombre queda corto
      setParecidos([]);
      return;
    }
    let vigente = true;
    const espera = setTimeout(() => {
      buscarLugaresParecidos(nombreBusqueda, lat, lng)
        .then((r) => {
          if (!vigente) return;
          setParecidos(r);
          if (r.length === 0) setConfirmaDuplicado(false);
        })
        .catch(() => {
          if (vigente) setParecidos([]);
        });
    }, 500);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [nombreBusqueda, lat, lng]);

  function cambiar<K extends keyof CamposPropuesta>(clave: K, valor: CamposPropuesta[K]) {
    setCampos((c) => ({ ...c, [clave]: valor }));
    // Dirección y punto del mapa comparten el error "ubicacion": tocar cualquiera de los dos lo limpia.
    const ubicacion = clave === "direccion" || clave === "lat" || clave === "lng";
    setErrores((e) => (ubicacion ? { ...e, [clave]: "", direccion: "", ubicacion: "" } : e[clave] ? { ...e, [clave]: "" } : e));
  }

  function alternarCategoria(id: string) {
    setCampos((c) => {
      if (c.categoriaIds.includes(id)) return { ...c, categoriaIds: c.categoriaIds.filter((x) => x !== id) };
      if (c.categoriaIds.length >= MAX_CATEGORIAS) return c;
      return { ...c, categoriaIds: [...c.categoriaIds, id] };
    });
    setErrores((e) => ({ ...e, categoriaIds: "" }));
  }

  async function enviar() {
    setEnviando(true);
    setErrorGeneral(null);
    try {
      const r = await proponerLugar(aPayload(campos, confirmaDuplicado, trampa));
      if (r.ok) {
        borrarBorrador();
        setEnviada(r.datos.nombre);
        return;
      }
      if (r.codigo === "sin_sesion") {
        guardarBorrador({ campos, pendiente: true });
        pedirIngreso({ para: "proponer" });
        return;
      }
      if (r.codigo === "sin_consentimiento") {
        pedirConsentimiento(() => void enviar());
        return;
      }
      if (r.codigo === "duplicado") {
        setParecidos(await buscarLugaresParecidos(campos.nombre, campos.lat, campos.lng));
        setErrorGeneral(r.mensaje);
        return;
      }
      if (r.campos) {
        setErrores(r.campos);
        document.getElementById(ID_CAMPO[Object.keys(r.campos)[0]] ?? "prop-nombre")?.focus();
      } else {
        setErrorGeneral(r.mensaje);
      }
    } catch {
      setErrorGeneral("No pudimos enviar tu propuesta. Revisá tu conexión y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function alEnviar(e: FormEvent) {
    e.preventDefault();
    const analisis = esquemaPropuesta.safeParse(aPayload(campos, confirmaDuplicado, trampa));
    if (!analisis.success) {
      const falta = erroresPorCampo(analisis.error);
      setErrores(falta);
      if (["telefono", "web", "instagram", "whatsapp", "horarioNota"].some((k) => falta[k])) setMasDatos(true);
      const primero = Object.keys(falta)[0];
      requestAnimationFrame(() => document.getElementById(ID_CAMPO[primero] ?? "prop-nombre")?.focus());
      return;
    }
    setErrores({});
    if (parecidos.length > 0 && !confirmaDuplicado) {
      setErrorGeneral("Ya hay un lugar parecido. Si el tuyo es otro, marcá la casilla para enviarlo igual.");
      return;
    }
    if (!sesion) {
      guardarBorrador({ campos, pendiente: true });
      pedirIngreso({ para: "proponer" });
      return;
    }
    void enviar();
  }

  function otraPropuesta() {
    setCampos(CAMPOS_VACIOS);
    setEnviada(null);
    setErrores({});
    setParecidos([]);
    setConfirmaDuplicado(false);
    setMapaAbierto(false);
    setMasDatos(false);
  }

  if (enviada) {
    return (
      <div className="flex flex-col items-start gap-3 pt-2 pb-1" role="status">
        <span className="flex size-11 items-center justify-center rounded-full bg-ok-claro text-ok">
          <Check className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-[1.25rem]">Gracias, lo vamos a revisar</h3>
        <p className="text-musgo">
          Si {enviada} cumple con lo básico (que exista y esté en Paraná), aparece en el ranking en unos días. Podés ver el estado en tu cuenta.
        </p>
        <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
          <Link
            href="/mi-cuenta"
            onClick={alTerminar}
            className="presionable flex h-12 flex-1 items-center justify-center rounded-full border border-linea-2 px-5 font-bold hover:border-monte"
          >
            Ver mis propuestas
          </Link>
          <button type="button" onClick={otraPropuesta} className="presionable h-12 flex-1 rounded-full border border-linea-2 px-5 font-bold hover:border-monte">
            Proponer otro
          </button>
          {alTerminar && (
            <button type="button" onClick={alTerminar} className="presionable h-12 flex-1 rounded-full bg-monte px-5 font-bold text-white hover:bg-monte-2">
              Listo
            </button>
          )}
        </div>
      </div>
    );
  }

  const punto = campos.lat !== null && campos.lng !== null ? { lat: campos.lat, lng: campos.lng } : null;

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4 pt-1">
      <p className="-mt-1 text-musgo">Contanos cuál es y lo sumamos al ranking. Lo revisamos antes de publicarlo.</p>

      {retomada && (
        <Aviso tono="exito">{sesion ? "Ya ingresaste. Revisá lo que escribiste y tocá Enviar propuesta." : "Recuperamos lo que habías escrito."}</Aviso>
      )}

      <Campo id="prop-nombre" etiqueta="Nombre del lugar" error={errores.nombre}>
        <input
          id="prop-nombre"
          value={campos.nombre}
          onChange={(e) => cambiar("nombre", e.target.value)}
          maxLength={80}
          autoComplete="off"
          placeholder="Ej.: Bodegón del Puerto"
          aria-invalid={Boolean(errores.nombre)}
          aria-describedby={errores.nombre ? "prop-nombre-error" : undefined}
          className={claseCampo}
        />
      </Campo>

      {parecidos.length > 0 && (
        <Aviso tono="aviso" icono="info">
          <p className="font-bold">¿Es alguno de estos? Ya está en el sitio.</p>
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {parecidos.map((p) => (
              <li key={p.slug}>
                <Link href={`/lugar/${p.slug}`} target="_blank" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">
                  {p.nombre}
                </Link>
                <span className="text-[0.875rem]">
                  {p.barrio ? ` · ${p.barrio}` : ""}
                  {p.distanciaM !== null ? ` · a ${p.distanciaM < 1000 ? `${p.distanciaM} m` : `${(p.distanciaM / 1000).toFixed(1).replace(".", ",")} km`} del punto marcado` : ""}
                </span>
              </li>
            ))}
          </ul>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input
              type="checkbox"
              checked={confirmaDuplicado}
              onChange={(e) => setConfirmaDuplicado(e.target.checked)}
              className="size-5 shrink-0 accent-[var(--color-lapacho)]"
            />
            Es otro lugar, quiero enviarlo igual
          </label>
        </Aviso>
      )}

      <fieldset aria-describedby={errores.categoriaIds ? "prop-categorias-error" : undefined}>
        <legend className={claseEtiquetaCampo}>
          En qué ranking va <span className="font-normal text-musgo">(hasta {MAX_CATEGORIAS})</span>
        </legend>
        <div id="prop-categorias" tabIndex={-1} className="flex flex-col gap-3 outline-none">
          {secciones.map((s) => (
            <div key={s.slug}>
              <p className="mb-1 text-[0.8125rem] text-musgo">{s.nombre}</p>
              <div className="flex flex-wrap gap-1.5">
                {s.categorias.map((c) => {
                  const activa = campos.categoriaIds.includes(c.id);
                  const lleno = !activa && campos.categoriaIds.length >= MAX_CATEGORIAS;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={activa}
                      disabled={lleno}
                      onClick={() => alternarCategoria(c.id)}
                      className={`presionable min-h-11 rounded-full px-4 text-[0.9375rem] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${activa ? "bg-monte text-white" : "bg-hoja ring-1 ring-linea-2 ring-inset hover:ring-monte"}`}
                    >
                      {c.nombre}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <ErrorCampo id="prop-categorias-error">{errores.categoriaIds}</ErrorCampo>
      </fieldset>

      <Campo id="prop-barrio" etiqueta="Zona o barrio" error={errores.barrio}>
        <input
          id="prop-barrio"
          value={campos.barrio}
          onChange={(e) => cambiar("barrio", e.target.value)}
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
      </Campo>

      <div>
        <Campo id="prop-direccion" etiqueta="Dirección" opcional error={errores.ubicacion ?? errores.direccion}>
          <input
            id="prop-direccion"
            value={campos.direccion}
            onChange={(e) => cambiar("direccion", e.target.value)}
            maxLength={150}
            autoComplete="off"
            placeholder="Ej.: Urquiza 1234"
            aria-invalid={Boolean(errores.ubicacion || errores.direccion)}
            aria-describedby={errores.ubicacion || errores.direccion ? "prop-direccion-error" : "prop-ubicacion-ayuda"}
            className={claseCampo}
          />
        </Campo>
        <p id="prop-ubicacion-ayuda" className="mt-1.5 text-[0.8125rem] text-musgo">
          Escribí la dirección o marcá el punto exacto en el mapa. Con una de las dos alcanza.
        </p>
        <button
          type="button"
          onClick={() => setMapaAbierto((a) => !a)}
          aria-expanded={mapaAbierto}
          className="presionable mt-2 inline-flex h-11 items-center gap-2 rounded-full border border-linea-2 px-4 text-[0.9375rem] font-bold hover:border-monte"
        >
          <MapPin className="size-4" aria-hidden="true" />
          {punto ? "Cambiar el punto en el mapa" : "Marcar en el mapa"}
        </button>
        {mapaAbierto && (
          <div className="mt-2">
            <div className="relative h-64 overflow-hidden rounded-tarjeta border border-linea sm:h-72">
              <MapaSelector
                valor={punto}
                alElegir={(p) => {
                  setAvisoMapa(false);
                  setCampos((c) => ({ ...c, lat: p.lat, lng: p.lng }));
                  setErrores((e) => ({ ...e, ubicacion: "" }));
                }}
                alRechazar={() => setAvisoMapa(true)}
              />
            </div>
            <p className="mt-1.5 text-[0.8125rem] text-musgo" aria-live="polite">
              {avisoMapa
                ? "Ese punto queda fuera de Paraná. Tocá dentro de la ciudad."
                : punto
                  ? "Punto marcado. Tocá otro lugar del mapa para moverlo."
                  : "Tocá el mapa donde queda el lugar."}
            </p>
            {punto && (
              <button
                type="button"
                onClick={() => setCampos((c) => ({ ...c, lat: null, lng: null }))}
                className="presionable mt-1 inline-flex h-11 items-center rounded-full px-3 text-[0.875rem] font-bold text-musgo underline underline-offset-2 hover:text-monte"
              >
                Quitar el punto
              </button>
            )}
          </div>
        )}
      </div>

      <Campo id="prop-comentario" etiqueta="¿Por qué lo recomendás?" opcional error={errores.descripcion}>
        <textarea
          id="prop-comentario"
          value={campos.descripcion}
          onChange={(e) => cambiar("descripcion", e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Qué lo hace especial, a quién se lo recomendarías…"
          aria-invalid={Boolean(errores.descripcion)}
          aria-describedby={errores.descripcion ? "prop-comentario-error" : undefined}
          className={`${claseCampo} resize-none`}
        />
      </Campo>

      <div>
        <button
          type="button"
          onClick={() => setMasDatos((m) => !m)}
          aria-expanded={masDatos}
          aria-controls="prop-mas-datos"
          className="presionable inline-flex h-11 items-center gap-1.5 rounded-full px-1 font-bold text-monte"
        >
          <ChevronDown className={`size-4 transition-transform duration-200 ${masDatos ? "rotate-180" : ""}`} aria-hidden="true" />
          Contacto y horarios <span className="font-normal text-musgo">(opcional)</span>
        </button>
        <div id="prop-mas-datos" hidden={!masDatos} className="mt-2 grid gap-4 sm:grid-cols-2">
          <Campo id="prop-telefono" etiqueta="Teléfono" error={errores.telefono}>
            <input
              id="prop-telefono"
              type="tel"
              inputMode="tel"
              value={campos.telefono}
              onChange={(e) => cambiar("telefono", e.target.value)}
              maxLength={20}
              autoComplete="off"
              placeholder="0343 422-0000"
              aria-invalid={Boolean(errores.telefono)}
              aria-describedby={errores.telefono ? "prop-telefono-error" : undefined}
              className={claseCampo}
            />
          </Campo>
          <Campo id="prop-whatsapp" etiqueta="WhatsApp" error={errores.whatsapp}>
            <input
              id="prop-whatsapp"
              type="tel"
              inputMode="tel"
              value={campos.whatsapp}
              onChange={(e) => cambiar("whatsapp", e.target.value)}
              maxLength={25}
              autoComplete="off"
              placeholder="5493434000000"
              aria-invalid={Boolean(errores.whatsapp)}
              aria-describedby={errores.whatsapp ? "prop-whatsapp-error" : undefined}
              className={claseCampo}
            />
          </Campo>
          <Campo id="prop-instagram" etiqueta="Instagram" error={errores.instagram}>
            <input
              id="prop-instagram"
              value={campos.instagram}
              onChange={(e) => cambiar("instagram", e.target.value)}
              maxLength={80}
              autoComplete="off"
              autoCapitalize="none"
              placeholder="@usuario"
              aria-invalid={Boolean(errores.instagram)}
              aria-describedby={errores.instagram ? "prop-instagram-error" : undefined}
              className={claseCampo}
            />
          </Campo>
          <Campo id="prop-web" etiqueta="Sitio web" error={errores.web}>
            <input
              id="prop-web"
              type="url"
              inputMode="url"
              value={campos.web}
              onChange={(e) => cambiar("web", e.target.value)}
              maxLength={200}
              autoComplete="off"
              autoCapitalize="none"
              placeholder="https://ejemplo.com"
              aria-invalid={Boolean(errores.web)}
              aria-describedby={errores.web ? "prop-web-error" : undefined}
              className={claseCampo}
            />
          </Campo>
          <div className="sm:col-span-2">
            <Campo id="prop-horario" etiqueta="Horarios" error={errores.horarioNota}>
              <input
                id="prop-horario"
                value={campos.horarioNota}
                onChange={(e) => cambiar("horarioNota", e.target.value)}
                maxLength={200}
                autoComplete="off"
                placeholder="Ej.: Martes a domingo, de 20 a 00"
                aria-invalid={Boolean(errores.horarioNota)}
                aria-describedby={errores.horarioNota ? "prop-horario-error" : undefined}
                className={claseCampo}
              />
            </Campo>
          </div>
        </div>
      </div>

      {/* Trampa para robots: queda fuera de pantalla y de la navegación. Una persona no lo completa. */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          No completar este campo
          <input name="sitio-confirmacion" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} />
        </label>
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
        {enviando ? "Enviando…" : sesion ? "Enviar propuesta" : "Ingresar y enviar propuesta"}
      </button>
    </form>
  );
}

function Campo({ id, etiqueta, opcional = false, error, children }: { id: string; etiqueta: string; opcional?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={claseEtiquetaCampo}>
        {etiqueta} {opcional && <span className="font-normal text-musgo">(opcional)</span>}
      </label>
      {children}
      <ErrorCampo id={`${id}-error`}>{error}</ErrorCampo>
    </div>
  );
}
