// Filtro por estado como pestañas-enlace (server component: el estado vive en la URL).

import Link from "next/link";

export function Pestanas({ base, actual, opciones }: { base: string; actual: string; opciones: { valor: string; texto: string }[] }) {
  return (
    <nav aria-label="Filtrar por estado" className="sin-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {opciones.map((o) => (
        <Link
          key={o.valor}
          href={`${base}?estado=${o.valor}`}
          aria-current={o.valor === actual ? "page" : undefined}
          className={`presionable shrink-0 inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold ${
            o.valor === actual ? "bg-monte text-white" : "bg-hoja ring-1 ring-linea ring-inset hover:bg-white"
          }`}
        >
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}

/** Valida un filtro de la URL contra una lista cerrada (cae en `porDefecto`). */
export function filtroValido<T extends string>(valor: string | string[] | undefined, validos: readonly T[], porDefecto: T): T {
  return typeof valor === "string" && (validos as readonly string[]).includes(valor) ? (valor as T) : porDefecto;
}

/** Aviso estándar cuando una lectura del panel falla (RLS, red o migración sin aplicar). */
export const MENSAJE_ERROR_CARGA = "No se pudo cargar esta sección. Revisá la conexión con Supabase y que todas las migraciones estén aplicadas; el detalle está en el log del servidor.";
