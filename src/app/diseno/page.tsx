// Sistema de diseño: colores, tipografía, radios, sombras, íconos,
// ilustraciones y componentes con sus estados. Página de referencia interna.

import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconoCategoria, type NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { IlustracionSeccion } from "@/components/ilustraciones/IlustracionesSeccion";
import { IlustracionPodioVacio, IlustracionProponer, IlustracionUrna, MarcaPin } from "@/components/ilustraciones/Pequenas";
import { PinMapa } from "@/components/mapa/PinMapa";
import { Boton } from "@/components/ui/Boton";
import { Etiqueta, EtiquetaEstado } from "@/components/ui/Etiqueta";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { Medalla } from "@/components/ui/Medalla";
import { AvisoDemo, claseCampo, claseEtiquetaCampo, Contenedor } from "@/components/ui/Varios";

export const metadata: Metadata = {
  title: "Sistema de diseño",
  robots: { index: false },
};

const COLORES: { nombre: string; hex: string; clase: string; uso: string; texto?: string }[] = [
  { nombre: "Marino", hex: "#172943", clase: "bg-marino", uso: "Identidad, títulos, texto", texto: "text-white" },
  { nombre: "Naranja", hex: "#FF6B35", clase: "bg-naranja", uso: "Marca, destacados, ilustración" },
  { nombre: "Naranja acción", hex: "#F25A1D", clase: "bg-naranja-accion", uso: "Botones principales", texto: "text-white" },
  { nombre: "Crema", hex: "#FFF9F0", clase: "bg-crema", uso: "Fondo general" },
  { nombre: "Celeste", hex: "#A9D9F2", clase: "bg-celeste", uso: "Río, mapa, información" },
  { nombre: "Verde", hex: "#80A95C", clase: "bg-verde", uso: "Confirmaciones, tu voto" },
  { nombre: "Amarillo", hex: "#FFBD4A", clase: "bg-amarillo", uso: "1° puesto, avisos" },
  { nombre: "Gris", hex: "#5E6777", clase: "bg-gris", uso: "Texto secundario", texto: "text-white" },
];

const ICONOS: NombreIcono[] = [
  "inicio", "categorias", "mapa", "mas", "usuario", "buscar", "ubicacion", "voto", "check", "corona",
  "compartir", "corazon", "camara", "foto", "subir", "filtro", "calendario", "reloj", "info", "alerta",
  "escudo", "grafico", "editar", "basura", "instagram", "whatsapp", "menu", "cerrar", "salir", "flecha-derecha",
];

const ICONOS_CATEGORIA: NombreIconoCategoria[] = [
  "milanesa", "hamburguesa", "pizza", "helado", "lomito", "cafe", "atardecer", "rio", "plaza", "rincon", "bar", "cita",
];

export default function SistemaDiseno() {
  return (
    <main>
      <Contenedor className="flex flex-col gap-14 py-10 lg:py-14">
        <header className="flex flex-col gap-3">
          <h1 className="text-[2.5rem] leading-none font-black sm:text-[3.25rem]">Sistema de diseño</h1>
          <p className="max-w-[60ch] text-gris">
            Las piezas con las que está hecho Lo Mejor de Paraná. Ilustración vectorial plana, colores del río y
            del atardecer, tipografía redondeada y mucho aire.
          </p>
          <p className="text-[0.9375rem]">
            También: <Link href="/diseno/admin" className="font-bold underline underline-offset-4">prototipo del panel de administración</Link>.
          </p>
        </header>

        <Bloque titulo="Colores">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COLORES.map((c) => (
              <li key={c.hex} className="overflow-hidden rounded-tarjeta bg-white ring-1 ring-linea">
                <div className={`flex h-20 items-end p-3 ${c.clase} ${c.texto ?? ""}`}>
                  <span className="font-mono text-[0.8125rem]">{c.hex}</span>
                </div>
                <div className="p-3">
                  <p className="font-bold">{c.nombre}</p>
                  <p className="text-[0.8125rem] text-gris">{c.uso}</p>
                </div>
              </li>
            ))}
          </ul>
        </Bloque>

        <Bloque titulo="Tipografía">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-tarjeta bg-white p-6 ring-1 ring-linea">
              <p className="text-[0.8125rem] text-gris">Títulos · Nunito Black / ExtraBold</p>
              <p className="text-[3.5rem] leading-none font-black">Lo mejor de Paraná</p>
              <p className="text-[2rem] leading-tight font-black">Los favoritos de Paraná</p>
              <p className="text-[1.375rem] font-extrabold">La mejor milanesa</p>
            </div>
            <div className="flex flex-col gap-3 rounded-tarjeta bg-white p-6 ring-1 ring-linea">
              <p className="text-[0.8125rem] text-gris">Texto · DM Sans Regular / SemiBold / Bold</p>
              <p className="text-[1.25rem] leading-relaxed">Elegí tus lugares favoritos y ayudá a que otros descubran lo mejor de nuestra ciudad.</p>
              <p className="leading-relaxed">Texto de lectura a 16 px con interlineado amplio. Las líneas no pasan de 70 caracteres.</p>
              <p className="text-[0.875rem] text-gris">Texto secundario de 14 px para barrios, votos y fechas.</p>
            </div>
          </div>
        </Bloque>

        <Bloque titulo="Botones">
          <div className="flex flex-col gap-5 rounded-tarjeta bg-white p-6 ring-1 ring-linea">
            <Fila etiqueta="Variantes">
              <Boton variante="primario">Votar</Boton>
              <Boton variante="marino">Iniciar sesión</Boton>
              <Boton variante="contorno">Votar este</Boton>
              <Boton variante="suave">Cancelar</Boton>
            </Fila>
            <Fila etiqueta="Estados">
              <Boton variante="primario" iconoFinal="flecha-derecha">Con ícono</Boton>
              <Boton variante="primario" cargando>Votando…</Boton>
              <Boton variante="primario" disabled>Deshabilitado</Boton>
              <span className="inline-flex h-12 items-center gap-2 rounded-full bg-verde px-5 font-bold">
                <Icono nombre="check" className="size-5" />
                Tu voto
              </span>
            </Fila>
            <Fila etiqueta="Tamaños">
              <Boton variante="marino" tamano="chico">Chico</Boton>
              <Boton variante="marino" tamano="medio">Medio</Boton>
              <Boton variante="primario" tamano="grande">Grande</Boton>
            </Fila>
          </div>
        </Bloque>

        <Bloque titulo="Etiquetas, medallas y marcadores">
          <div className="flex flex-col gap-5 rounded-tarjeta bg-white p-6 ring-1 ring-linea">
            <Fila etiqueta="Etiquetas">
              <Etiqueta tono="naranja">Milanesa</Etiqueta>
              <Etiqueta icono="ubicacion">Centro</Etiqueta>
              <Etiqueta tono="amarillo" icono="corona">1° en Milanesa</Etiqueta>
              <EtiquetaEstado estado="pendiente" />
              <EtiquetaEstado estado="aprobado" />
              <EtiquetaEstado estado="rechazado" />
            </Fila>
            <Fila etiqueta="Podio">
              <Medalla posicion={1} tamano="grande" />
              <Medalla posicion={2} tamano="grande" />
              <Medalla posicion={3} tamano="grande" />
            </Fila>
            <Fila etiqueta="Mapa">
              <div className="flex items-end gap-6 pt-3">
                <PinMapa icono="milanesa" />
                <PinMapa icono="atardecer" posicion={1} />
                <PinMapa icono="bar" seleccionado />
              </div>
            </Fila>
          </div>
        </Bloque>

        <Bloque titulo="Campos de formulario">
          <div className="grid gap-5 rounded-tarjeta bg-white p-6 ring-1 ring-linea sm:grid-cols-3">
            <div>
              <label htmlFor="d1" className={claseEtiquetaCampo}>Normal</label>
              <input id="d1" className={claseCampo} placeholder="Nombre del lugar" />
            </div>
            <div>
              <label htmlFor="d2" className={claseEtiquetaCampo}>Con error</label>
              <input id="d2" className={claseCampo} aria-invalid="true" defaultValue="Ba" />
              <p className="mt-1.5 flex items-center gap-1.5 text-[0.875rem] font-semibold text-error">
                <Icono nombre="alerta" className="size-4" />
                Escribí el nombre completo.
              </p>
            </div>
            <div>
              <label htmlFor="d3" className={claseEtiquetaCampo}>Deshabilitado</label>
              <input id="d3" className={`${claseCampo} disabled:cursor-not-allowed disabled:bg-arena disabled:text-gris`} disabled defaultValue="No editable" />
            </div>
          </div>
        </Bloque>

        <Bloque titulo="Íconos">
          <ul className="grid grid-cols-5 gap-2 rounded-tarjeta bg-white p-4 ring-1 ring-linea sm:grid-cols-10">
            {ICONOS.map((n) => (
              <li key={n} className="flex flex-col items-center gap-1.5 rounded-medio p-2 text-center hover:bg-crema">
                <Icono nombre={n} className="size-6" />
                <span className="text-[0.6875rem] text-gris">{n}</span>
              </li>
            ))}
          </ul>
          <ul className="mt-3 grid grid-cols-4 gap-2 rounded-tarjeta bg-white p-4 ring-1 ring-linea sm:grid-cols-6 lg:grid-cols-12">
            {ICONOS_CATEGORIA.map((n) => (
              <li key={n} className="flex flex-col items-center gap-1 p-1">
                <IconoCategoria nombre={n} className="size-12" />
                <span className="text-[0.6875rem] text-gris">{n}</span>
              </li>
            ))}
          </ul>
        </Bloque>

        <Bloque titulo="Ilustraciones">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(["comida", "paisajes", "lugares", "salidas"] as const).map((s, i) => (
              <div key={s} className={`overflow-hidden rounded-tarjeta ${["bg-naranja-claro", "bg-amarillo-claro", "bg-verde-claro", "bg-celeste-claro"][i]}`}>
                <IlustracionSeccion seccion={s} className="h-auto w-full" />
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              <MarcaPin key="m" className="h-24 w-auto" />,
              <IlustracionUrna key="u" className="h-auto w-36" />,
              <IlustracionProponer key="p" className="h-auto w-36" />,
              <IlustracionPodioVacio key="v" className="h-auto w-36" />,
            ].map((ilus, i) => (
              <div key={i} className="flex h-40 items-center justify-center rounded-tarjeta bg-white ring-1 ring-linea">
                {ilus}
              </div>
            ))}
          </div>
        </Bloque>

        <Bloque titulo="Estados">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="flex flex-col gap-3 rounded-tarjeta bg-white p-5 ring-1 ring-linea">
              <p className="text-[0.8125rem] font-semibold text-gris">Cargando</p>
              <div className="esqueleto aspect-[4/3] rounded-medio" />
              <div className="esqueleto h-5 w-3/4 rounded-full" />
              <div className="esqueleto h-4 w-1/2 rounded-full" />
            </div>
            <div className="flex flex-col gap-3 rounded-tarjeta bg-white p-5 ring-1 ring-linea">
              <p className="text-[0.8125rem] font-semibold text-gris">Foto de ejemplo</p>
              <FotoEjemplo icono="helado" className="aspect-[4/3] rounded-medio" />
              <p className="text-[0.875rem] text-gris">Lugar reservado mientras no haya fotos reales del lugar.</p>
            </div>
            <div className="flex flex-col gap-3 rounded-tarjeta bg-white p-5 ring-1 ring-linea">
              <p className="text-[0.8125rem] font-semibold text-gris">Mensajes</p>
              <AvisoDemo />
              <p className="flex items-start gap-2 rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
                <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
                No se pudo registrar tu voto. Revisá tu conexión y probá de nuevo.
              </p>
              <div className="flex items-center gap-3 rounded-tarjeta bg-marino px-4 py-3 text-white">
                <span className="flex size-8 items-center justify-center rounded-full bg-verde text-marino">
                  <Icono nombre="check" className="size-5" />
                </span>
                <p className="text-[0.9375rem] font-semibold">Tu voto está registrado</p>
              </div>
            </div>
          </div>
        </Bloque>

        <Bloque titulo="Radios y sombras">
          <div className="flex flex-wrap items-end gap-5">
            {[
              ["rounded-chico", "Chico · 8"],
              ["rounded-medio", "Medio · 12"],
              ["rounded-tarjeta", "Tarjeta · 18"],
              ["rounded-grande", "Grande · 28"],
            ].map(([clase, texto]) => (
              <div key={clase} className="flex flex-col items-center gap-2">
                <div className={`size-20 bg-celeste ${clase}`} />
                <span className="text-[0.8125rem] text-gris">{texto}</span>
              </div>
            ))}
            <div className="flex flex-col items-center gap-2">
              <div className="size-20 rounded-tarjeta bg-white shadow-tarjeta" />
              <span className="text-[0.8125rem] text-gris">Sombra tarjeta</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="size-20 rounded-tarjeta bg-white shadow-flotante" />
              <span className="text-[0.8125rem] text-gris">Sombra flotante</span>
            </div>
          </div>
        </Bloque>
      </Contenedor>
    </main>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-[1.75rem] font-black">{titulo}</h2>
      {children}
    </section>
  );
}

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
      <p className="w-24 shrink-0 text-[0.8125rem] font-semibold text-gris">{etiqueta}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
