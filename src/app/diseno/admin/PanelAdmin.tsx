"use client";

// Panel de administración — PROTOTIPO VISUAL con datos ficticios.
// Sobrio pero de la marca: mismo marino, crema y tipografías; menos
// ilustración y más densidad de información. Los botones de aprobar/rechazar
// sólo cambian el estado en pantalla.

import { useState, type ReactNode } from "react";
import { IconoCategoria, type NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { AvisoDemo, formatearNumero } from "@/components/ui/Varios";

export type DatosAdmin = {
  categorias: { slug: string; nombre: string; icono: NombreIconoCategoria; lugares: number; votos: number; activa: boolean }[];
};

type Seccion = "resumen" | "lugares" | "fotos" | "categorias" | "temporadas" | "alertas";
type Decision = "aprobado" | "rechazado";

const SECCIONES: { id: Seccion; texto: string; icono: NombreIcono; contador?: number }[] = [
  { id: "resumen", texto: "Resumen", icono: "grafico" },
  { id: "lugares", texto: "Lugares pendientes", icono: "ubicacion", contador: 3 },
  { id: "fotos", texto: "Fotos pendientes", icono: "foto", contador: 4 },
  { id: "categorias", texto: "Categorías", icono: "categorias" },
  { id: "temporadas", texto: "Temporadas", icono: "calendario" },
  { id: "alertas", texto: "Votos sospechosos", icono: "alerta", contador: 2 },
];

const LUGARES_PENDIENTES = [
  { id: "a", nombre: "Kiosco Ejemplo", categoria: "Rincones escondidos", barrio: "Bajada Grande", quien: "Persona de ejemplo", hace: "hace 2 horas", icono: "rincon" as const },
  { id: "b", nombre: "Parador Ejemplo", categoria: "Vista al río", barrio: "Puerto Sánchez", quien: "Usuario ejemplo 2", hace: "ayer", icono: "rio" as const },
  { id: "c", nombre: "Pizzería Nueva Ejemplo", categoria: "Pizza", barrio: "Centro", quien: "Usuario ejemplo 3", hace: "hace 3 días", icono: "pizza" as const },
];

const FOTOS_PENDIENTES = [
  { id: "f1", lugar: "Mirador Ejemplo", icono: "atardecer" as const },
  { id: "f2", lugar: "Bodegón Ejemplo", icono: "milanesa" as const },
  { id: "f3", lugar: "Heladería Ejemplo", icono: "helado" as const },
  { id: "f4", lugar: "Parque Ejemplo", icono: "plaza" as const },
];

const ALERTAS = [
  { id: "x1", tipo: "Pico de votos", detalle: "38 votos en 10 minutos para Cantina Ejemplo (Milanesa)", hace: "hace 25 min", votos: 38 },
  { id: "x2", tipo: "Misma conexión", detalle: "9 cuentas votaron desde la misma conexión en 1 hora (Bares)", hace: "hace 3 horas", votos: 9 },
];

export function PanelAdmin({ datos }: { datos: DatosAdmin }) {
  const [seccion, setSeccion] = useState<Seccion>("resumen");
  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({});
  const decidir = (id: string, d: Decision) => setDecisiones((prev) => ({ ...prev, [id]: d }));

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* ------------------------------------------------------ Navegación */}
      <aside className="border-b border-linea bg-white lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="hidden px-5 pt-6 pb-4 lg:block">
          <p className="text-[0.8125rem] font-semibold text-gris">Administración</p>
        </div>
        <nav aria-label="Administración" className="sin-scrollbar flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:px-3 lg:py-0">
          {SECCIONES.map((s) => {
            const activa = seccion === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSeccion(s.id)}
                aria-current={activa ? "page" : undefined}
                className={`flex h-10 shrink-0 items-center gap-2.5 rounded-medio px-3 text-[0.9375rem] font-semibold transition-colors ${
                  activa ? "bg-marino text-white" : "text-marino hover:bg-arena"
                }`}
              >
                <Icono nombre={s.icono} className="size-[1.125rem]" />
                <span className="flex-1 text-left">{s.texto}</span>
                {s.contador !== undefined && (
                  <span
                    className={`rounded-full px-1.5 text-[0.75rem] font-bold ${
                      activa ? "bg-white/20" : s.id === "alertas" ? "bg-error-claro text-error" : "bg-arena"
                    }`}
                  >
                    {s.contador}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* ------------------------------------------------------- Contenido */}
      <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <AvisoDemo>Prototipo del panel con datos ficticios. Los botones no guardan cambios.</AvisoDemo>

        {seccion === "resumen" && (
          <>
            <Titulo titulo="Resumen" bajada="Temporada 2027 · actualizado hace 1 minuto" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Indicador icono="voto" valor="7.912" texto="Votos en la temporada" detalle="+312 hoy" />
              <Indicador icono="usuario" valor="1.204" texto="Personas que votaron" detalle="+48 hoy" />
              <Indicador icono="reloj" valor="7" texto="Para revisar" detalle="3 lugares · 4 fotos" tono="amarillo" />
              <Indicador icono="alerta" valor="2" texto="Alertas abiertas" detalle="Revisar hoy" tono="error" />
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
              <Bloque titulo="Votos por día" accion="Últimos 14 días">
                <GraficoBarras />
              </Bloque>
              <Bloque titulo="Para revisar" accion="Ver todo" alAccion={() => setSeccion("lugares")}>
                <ul className="divide-y divide-linea">
                  {LUGARES_PENDIENTES.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 py-3">
                      <IconoCategoria nombre={l.icono} className="size-9 shrink-0" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-bold">{l.nombre}</span>
                        <span className="text-[0.8125rem] text-gris">{l.categoria} · {l.hace}</span>
                      </span>
                      <Etiqueta tono="amarillo">Pendiente</Etiqueta>
                    </li>
                  ))}
                </ul>
              </Bloque>
            </div>
          </>
        )}

        {seccion === "lugares" && (
          <>
            <Titulo titulo="Lugares pendientes" bajada="Propuestas de la gente que esperan revisión." />
            <ul className="flex flex-col gap-3">
              {LUGARES_PENDIENTES.map((l) => (
                <li key={l.id} className="flex flex-col gap-4 rounded-tarjeta bg-white p-4 ring-1 ring-linea sm:flex-row sm:items-center">
                  <FotoEjemplo icono={l.icono} etiqueta={false} className="h-24 w-full shrink-0 rounded-medio sm:w-32" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-[1.0625rem] font-extrabold">{l.nombre}</p>
                    <p className="text-[0.875rem] text-gris">
                      {l.categoria} · {l.barrio}
                    </p>
                    <p className="text-[0.8125rem] text-gris">
                      Propuesto por {l.quien}, {l.hace}
                    </p>
                  </div>
                  <BotonesDecision decision={decisiones[l.id]} alDecidir={(d) => decidir(l.id, d)} />
                </li>
              ))}
            </ul>
          </>
        )}

        {seccion === "fotos" && (
          <>
            <Titulo titulo="Fotos pendientes" bajada="Revisá que sean del lugar y que no muestren caras de terceros." />
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {FOTOS_PENDIENTES.map((f, i) => (
                <li key={f.id} className="flex flex-col overflow-hidden rounded-tarjeta bg-white ring-1 ring-linea">
                  <FotoEjemplo icono={f.icono} variante={i} className="aspect-square w-full" />
                  <div className="flex flex-col gap-3 p-3">
                    <p className="truncate font-bold">{f.lugar}</p>
                    <BotonesDecision decision={decisiones[f.id]} alDecidir={(d) => decidir(f.id, d)} compacto />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {seccion === "categorias" && (
          <>
            <Titulo titulo="Categorías" bajada="Activá, desactivá o editá los rankings." />
            <div className="overflow-x-auto rounded-tarjeta bg-white ring-1 ring-linea">
              <table className="w-full min-w-[560px] text-left text-[0.9375rem]">
                <thead className="border-b border-linea bg-crema text-[0.8125rem] text-gris">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Categoría</th>
                    <th className="px-4 py-3 text-right font-semibold">Lugares</th>
                    <th className="px-4 py-3 text-right font-semibold">Votos</th>
                    <th className="px-4 py-3 font-semibold">Estado</th>
                    <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linea">
                  {datos.categorias.map((c) => (
                    <tr key={c.slug} className="hover:bg-crema/60">
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2.5 font-semibold">
                          <IconoCategoria nombre={c.icono} className="size-7" />
                          {c.nombre}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{c.lugares}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatearNumero(c.votos)}</td>
                      <td className="px-4 py-2.5">
                        {c.activa ? <Etiqueta tono="verde">Activa</Etiqueta> : <Etiqueta>Oculta</Etiqueta>}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" aria-label={`Editar ${c.nombre}`} className="rounded-medio p-2 text-gris hover:bg-arena hover:text-marino">
                          <Icono nombre="editar" className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {seccion === "temporadas" && (
          <>
            <Titulo titulo="Temporadas" bajada="Cada temporada tiene sus propios rankings." />
            <ul className="flex flex-col gap-3">
              <li className="flex flex-col gap-4 rounded-tarjeta bg-white p-5 ring-2 ring-verde sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-1">
                  <p className="flex items-center gap-2 text-[1.25rem] font-black">
                    Temporada 2027 <Etiqueta tono="verde">En curso</Etiqueta>
                  </p>
                  <p className="text-[0.875rem] text-gris">Termina el 31 de diciembre · faltan 28 días</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="h-10 rounded-full px-4 font-bold ring-2 ring-linea hover:ring-marino">
                    Editar fechas
                  </button>
                  <button type="button" className="h-10 rounded-full bg-marino px-4 font-bold text-white hover:bg-marino-suave">
                    Cerrar temporada
                  </button>
                </div>
              </li>
              <li className="flex items-center justify-between rounded-tarjeta bg-white p-5 ring-1 ring-linea">
                <div>
                  <p className="font-bold">Temporada 2028</p>
                  <p className="text-[0.875rem] text-gris">Programada · empieza el 1 de enero</p>
                </div>
                <Etiqueta tono="celeste">Próxima</Etiqueta>
              </li>
            </ul>
          </>
        )}

        {seccion === "alertas" && (
          <>
            <Titulo titulo="Votos sospechosos" bajada="Detectados automáticamente. Revisá antes de anular." />
            <ul className="flex flex-col gap-3">
              {ALERTAS.map((a) => {
                const d = decisiones[a.id];
                return (
                  <li key={a.id} className="flex flex-col gap-4 rounded-tarjeta bg-white p-4 ring-1 ring-linea sm:flex-row sm:items-center">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-error-claro text-error">
                      <Icono nombre="alerta" className="size-5" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="font-extrabold">{a.tipo}</p>
                      <p className="text-[0.9375rem]">{a.detalle}</p>
                      <p className="text-[0.8125rem] text-gris">{a.hace}</p>
                    </div>
                    {d ? (
                      <Etiqueta tono={d === "rechazado" ? "error" : "verde"} icono="check">
                        {d === "rechazado" ? `${a.votos} votos anulados` : "Marcada como normal"}
                      </Etiqueta>
                    ) : (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => decidir(a.id, "aprobado")} className="h-10 rounded-full px-4 font-bold ring-2 ring-linea hover:ring-marino">
                          Es normal
                        </button>
                        <button type="button" onClick={() => decidir(a.id, "rechazado")} className="h-10 rounded-full bg-error px-4 font-bold text-white hover:opacity-90">
                          Anular {a.votos} votos
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function Titulo({ titulo, bajada }: { titulo: string; bajada: string }) {
  return (
    <div>
      <h1 className="text-[1.75rem] leading-tight font-black sm:text-[2rem]">{titulo}</h1>
      <p className="mt-1 text-gris">{bajada}</p>
    </div>
  );
}

function Indicador({
  icono,
  valor,
  texto,
  detalle,
  tono,
}: {
  icono: NombreIcono;
  valor: string;
  texto: string;
  detalle: string;
  tono?: "amarillo" | "error";
}) {
  const colorIcono = tono === "error" ? "bg-error-claro text-error" : tono === "amarillo" ? "bg-amarillo-claro text-amarillo-oscuro" : "bg-celeste-claro text-celeste-oscuro";
  return (
    <div className="flex flex-col gap-2 rounded-tarjeta bg-white p-4 ring-1 ring-linea">
      <span className={`flex size-9 items-center justify-center rounded-full ${colorIcono}`}>
        <Icono nombre={icono} className="size-[1.125rem]" />
      </span>
      <p className="font-titulo text-[1.75rem] leading-none font-black tabular-nums">{valor}</p>
      <p className="text-[0.875rem] font-semibold">{texto}</p>
      <p className="text-[0.8125rem] text-gris">{detalle}</p>
    </div>
  );
}

function Bloque({
  titulo,
  accion,
  alAccion,
  children,
}: {
  titulo: string;
  accion?: string;
  alAccion?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-tarjeta bg-white p-5 ring-1 ring-linea">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[1.125rem] font-black">{titulo}</h2>
        {accion &&
          (alAccion ? (
            <button type="button" onClick={alAccion} className="text-[0.875rem] font-bold text-marino hover:underline">
              {accion}
            </button>
          ) : (
            <span className="text-[0.8125rem] text-gris">{accion}</span>
          ))}
      </div>
      {children}
    </section>
  );
}

function GraficoBarras() {
  // Votos por día (ficticios).
  const valores = [180, 220, 205, 260, 310, 480, 520, 290, 270, 300, 340, 560, 610, 312];
  const maximo = Math.max(...valores);
  return (
    <div>
      <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Gráfico de votos por día de los últimos 14 días">
        {valores.map((v, i) => (
          <div
            key={i}
            className={`flex-1 rounded-t-[4px] ${i === valores.length - 1 ? "bg-naranja" : "bg-celeste"}`}
            style={{ height: `${(v / maximo) * 100}%` }}
            title={`${v} votos`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[0.75rem] text-gris">
        <span>Hace 14 días</span>
        <span>Hoy</span>
      </div>
    </div>
  );
}

function BotonesDecision({
  decision,
  alDecidir,
  compacto = false,
}: {
  decision?: Decision;
  alDecidir: (d: Decision) => void;
  compacto?: boolean;
}) {
  if (decision) {
    return decision === "aprobado" ? (
      <Etiqueta tono="verde" icono="check">Aprobado</Etiqueta>
    ) : (
      <Etiqueta tono="error" icono="cerrar">Rechazado</Etiqueta>
    );
  }
  return (
    <div className={`flex gap-2 ${compacto ? "" : "shrink-0"}`}>
      <button
        type="button"
        onClick={() => alDecidir("rechazado")}
        className={`flex h-10 items-center justify-center gap-1.5 rounded-full font-bold ring-2 ring-linea hover:ring-error hover:text-error ${compacto ? "flex-1 px-2" : "px-4"}`}
      >
        <Icono nombre="cerrar" className="size-4" />
        Rechazar
      </button>
      <button
        type="button"
        onClick={() => alDecidir("aprobado")}
        className={`flex h-10 items-center justify-center gap-1.5 rounded-full bg-verde-oscuro font-bold text-white hover:opacity-90 ${compacto ? "flex-1 px-2" : "px-4"}`}
      >
        <Icono nombre="check" className="size-4" />
        Aprobar
      </button>
    </div>
  );
}
