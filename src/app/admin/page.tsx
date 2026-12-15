// Resumen del panel: números de la temporada, qué hay para revisar y la zona
// de cuidado (borrar los datos de ejemplo antes del lanzamiento).

import Link from "next/link";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { Aviso } from "@/components/ui/Varios";
import { contarLugaresEjemplo, obtenerResumenAdmin, obtenerUsoAlmacenamiento, type UsoAlmacenamiento } from "@/lib/datos/admin";
import { obtenerResumenFase3, type ResumenFase3 } from "@/lib/datos/antifraude";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import { formatearNumero } from "@/lib/visual";
import { BorrarEjemplo } from "./_ui/BorrarEjemplo";

export default async function PaginaAdmin() {
  const [resumen, temporada, ejemplos, uso, fase3] = await Promise.all([
    obtenerResumenAdmin(),
    obtenerTemporadaActual(),
    contarLugaresEjemplo(),
    obtenerUsoAlmacenamiento(),
    obtenerResumenFase3(),
  ]);
  if (!resumen) {
    return <Aviso tono="error">No se pudo cargar el resumen. Revisá la conexión con Supabase y que la migración 8 (resumen_admin) esté aplicada; el detalle está en el log del servidor.</Aviso>;
  }

  const pendientes: { href: string; texto: string; cantidad: number; icono: NombreIcono; detalle?: string }[] = [
    { href: "/admin/moderacion#lugares", texto: "Lugares propuestos", cantidad: resumen.lugares_pendientes, icono: "ubicacion" },
    { href: "/admin/moderacion#categorias", texto: "Categorías sugeridas", cantidad: resumen.categorias_pendientes, icono: "categorias" },
    { href: "/admin/moderacion#fotos", texto: "Fotos subidas", cantidad: resumen.fotos_pendientes, icono: "foto" },
    { href: "/admin/resenas", texto: "Reseñas pendientes", cantidad: resumen.resenas_pendientes, icono: "corazon" },
    { href: "/admin/reportes", texto: "Reportes abiertos", cantidad: resumen.reportes_abiertos, icono: "escudo" },
    {
      href: "/admin/solicitudes",
      texto: "Solicitudes de dueños",
      cantidad: resumen.solicitudes_pendientes,
      icono: "usuario",
      detalle:
        resumen.reclamos_pendientes + resumen.ediciones_pendientes > 0
          ? `${resumen.reclamos_pendientes} ${resumen.reclamos_pendientes === 1 ? "reclamo" : "reclamos"} · ${resumen.ediciones_pendientes} ${resumen.ediciones_pendientes === 1 ? "edición del dueño" : "ediciones de dueños"}`
          : undefined,
    },
    { href: "/admin/alertas", texto: "Alertas de votos", cantidad: resumen.alertas_abiertas, icono: "alerta" },
    { href: "/admin/errores", texto: "Errores nuevos (24 h)", cantidad: resumen.errores_nuevos, icono: "alerta" },
  ];
  const totalPendiente = pendientes.reduce((s, p) => s + p.cantidad, 0);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-[1.75rem] font-extrabold sm:text-[2.25rem]">Resumen</h1>
        <p className="text-tinta-2">
          {temporada ? `${temporada.nombre} · ${temporada.abierta ? "votación abierta" : "votación cerrada"}` : "No hay una temporada activa."}{" "}
          <Link href="/admin/temporadas" className="inline-flex min-h-11 items-center font-semibold text-monte underline underline-offset-2">
            Gestionar
          </Link>
        </p>
      </div>

      <section aria-label="Números de la temporada" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero etiqueta="Votos de la temporada" valor={resumen.votos_temporada} destacado />
        <Numero etiqueta="Votos en 24 h" valor={resumen.votos_ultimas_24h} />
        <Numero etiqueta="Personas que votaron" valor={resumen.personas_votaron} />
        <Numero etiqueta="Cuentas registradas" valor={resumen.personas_registradas} />
        <Numero etiqueta="Lugares publicados" valor={resumen.lugares_aprobados} />
        <Numero etiqueta="Votos anulados" valor={resumen.votos_anulados} />
      </section>

      {resumen.errores_nuevos > 0 && (
        <Aviso tono="error">
          {resumen.errores_nuevos === 1 ? "Hay 1 error nuevo" : `Hay ${resumen.errores_nuevos} errores nuevos`} en las últimas 24 horas.{" "}
          <Link href="/admin/errores" className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">
            Revisar errores
          </Link>
        </Aviso>
      )}

      <AvisosCorreo fallidos={resumen.avisos_fallidos} activo={resumen.correo_activo} />

      <AntifraudeYCupones resumen={fase3} />

      <UsoEspacio uso={uso} />

      <section aria-labelledby="titulo-pendientes" className="flex flex-col gap-3">
        <h2 id="titulo-pendientes" className="text-[1.375rem] font-bold">
          Para revisar {totalPendiente > 0 && <span className="num text-lapacho-oscuro">({totalPendiente})</span>}
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {pendientes.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                className="group flex items-center gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave transition-shadow duration-200 hover:shadow-tarjeta"
              >
                <span className={`flex size-11 items-center justify-center rounded-full ${p.cantidad > 0 ? "bg-lapacho-claro text-lapacho-oscuro" : "bg-niebla-2 text-tinta-2"}`}>
                  <Icono nombre={p.icono} className="size-5" />
                </span>
                <span className="min-w-0 flex-1 font-semibold">
                  {p.texto}
                  {p.detalle && <span className="num block text-[0.8125rem] font-normal text-tinta-2">{p.detalle}</span>}
                </span>
                <span className={`num font-titulo text-[1.5rem] font-bold ${p.cantidad > 0 ? "text-monte" : "text-tinta-3"}`}>{p.cantidad}</span>
                <Icono nombre="chevron-derecha" className="size-5 text-tinta-3 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-cuidado" className="flex flex-col gap-3">
        <h2 id="titulo-cuidado" className="text-[1.375rem] font-bold">
          Zona de cuidado
        </h2>
        <div className="flex flex-col gap-4 rounded-tarjeta border-[1.5px] border-error/30 bg-error-claro/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Borrar los datos de ejemplo</p>
            <p className="max-w-[60ch] text-[0.9375rem] text-tinta-2">
              Hay <strong className="num text-monte">{ejemplos}</strong> lugares marcados como ejemplo (con sus votos y fotos). Borralos antes del lanzamiento: no se puede deshacer.
            </p>
          </div>
          <BorrarEjemplo cantidad={ejemplos} />
        </div>
      </section>
    </>
  );
}

function Numero({ etiqueta, valor, destacado = false }: { etiqueta: string; valor: number; destacado?: boolean }) {
  return (
    <div className={`rounded-tarjeta p-4 sm:p-5 ${destacado ? "bg-monte text-white" : "bg-hoja shadow-suave"}`}>
      <p className={`text-[0.875rem] ${destacado ? "text-white/70" : "text-tinta-2"}`}>{etiqueta}</p>
      <p className="num mt-1 font-titulo text-[2rem] leading-none font-extrabold tracking-[-0.03em] sm:text-[2.5rem]">{formatearNumero(valor ?? 0)}</p>
    </div>
  );
}

/** Estado de los avisos por correo: sin clave cargada no sale ninguno; los fallidos quedan para revisar. */
function AvisosCorreo({ fallidos, activo }: { fallidos: number; activo: boolean }) {
  if (activo && fallidos === 0) return null;
  return (
    <section aria-label="Avisos por correo" className="flex flex-col gap-3">
      {!activo && (
        <Aviso tono="aviso">
          <p className="font-bold">Correo apagado: falta cargar la clave.</p>
          <p className="mt-0.5">Mientras tanto no sale ningún aviso a las personas. La moderación funciona igual; los avisos que no salen se descartan a los 30 días. Las variables de correo van en Vercel (ver .env.example).</p>
        </Aviso>
      )}
      {fallidos > 0 && (
        <Aviso tono="error">
          <p className="font-bold">
            {fallidos === 1 ? "1 aviso por correo no se pudo enviar" : `${fallidos} avisos por correo no se pudieron enviar`}.
          </p>
          <p className="mt-0.5">Se reintentó varias veces y se dio por perdido. Revisá la clave del correo y el límite diario del proveedor; el detalle está en el log del servidor.</p>
        </Aviso>
      )}
    </section>
  );
}

function mb(bytes: number): string {
  return `${(bytes / 1048576).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
}

/** Espacio usado del plan gratis: Storage (fotos) y base de datos. Avisa al pasar 700 MB de Storage. */
function UsoEspacio({ uso }: { uso: UsoAlmacenamiento | null }) {
  if (!uso) {
    return (
      <Aviso tono="aviso">
        No se pudo leer el uso de almacenamiento. Revisá que la migración 11 (uso_almacenamiento) esté aplicada; el detalle está en el log del servidor.
      </Aviso>
    );
  }
  const pasoAviso = uso.storageBytes >= uso.avisoStorageBytes;
  const dbCerca = uso.dbBytes >= uso.dbLimiteBytes * 0.8;
  return (
    <section aria-labelledby="titulo-espacio" className="flex flex-col gap-3">
      <h2 id="titulo-espacio" className="text-[1.375rem] font-bold">
        Espacio usado
      </h2>
      {pasoAviso && (
        <Aviso tono="error">
          Las fotos ocupan {mb(uso.storageBytes)} de {mb(uso.storageLimiteBytes)}. Pasaste el aviso de {mb(uso.avisoStorageBytes)}: rechazá fotos que no sirvan o pasá a un plan con más espacio antes de llegar al tope.
        </Aviso>
      )}
      {dbCerca && <Aviso tono="aviso">La base de datos usa {mb(uso.dbBytes)} de {mb(uso.dbLimiteBytes)}. Está llegando al tope del plan gratis.</Aviso>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Barra etiqueta="Fotos (Storage)" usado={uso.storageBytes} limite={uso.storageLimiteBytes} aviso={uso.avisoStorageBytes} detalle={uso.porBucket} />
        <Barra etiqueta="Base de datos" usado={uso.dbBytes} limite={uso.dbLimiteBytes} aviso={uso.dbLimiteBytes * 0.8} />
      </div>
    </section>
  );
}

function Barra({
  etiqueta,
  usado,
  limite,
  aviso,
  detalle,
}: {
  etiqueta: string;
  usado: number;
  limite: number;
  aviso: number;
  detalle?: UsoAlmacenamiento["porBucket"];
}) {
  const pct = Math.min(100, Math.round((usado / limite) * 100));
  const alto = usado >= aviso;
  return (
    <div className="rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold">{etiqueta}</p>
        <p className="num text-[0.9375rem] text-tinta-2">
          {mb(usado)} de {mb(limite)}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-niebla-2"
      >
        <div className={`h-full rounded-full ${alto ? "bg-error" : "bg-monte"}`} style={{ width: `${Math.max(pct, 1)}%` }} />
      </div>
      {detalle && detalle.length > 0 && (
        <p className="mt-2 text-[0.8125rem] text-tinta-2">{detalle.map((b) => `${b.bucket}: ${mb(b.bytes)} (${b.archivos})`).join(" · ")}</p>
      )}
    </div>
  );
}

/** Antifraude de votos y cupones: qué hay para revisar y en qué estado están los beneficios. */
function AntifraudeYCupones({ resumen }: { resumen: ResumenFase3 | null }) {
  if (!resumen) {
    return (
      <Aviso tono="aviso">
        No se pudo leer el resumen de antifraude y cupones. Falta aplicar la migración 21 o hubo un error; el detalle está en el log del servidor.
      </Aviso>
    );
  }
  const filas: { href: string; texto: string; ayuda: string; cantidad: number }[] = [
    { href: "/admin/alertas", texto: "Alertas de votos abiertas", ayuda: "Patrones raros que esperan que los revises.", cantidad: resumen.alertasAbiertas },
    {
      href: "/admin/alertas?estado=lotes",
      texto: "Votos anulados que se pueden revertir",
      ayuda: `En ${resumen.lotesVigentes} ${resumen.lotesVigentes === 1 ? "lote vigente" : "lotes vigentes"}. Nada se borra: se devuelven al ranking cuando quieras.`,
      cantidad: resumen.votosAnuladosRevertibles,
    },
    { href: "/admin/cupones", texto: "Cupones activos", ayuda: "Beneficios por votar cargados y activados.", cantidad: resumen.cuponesActivos },
  ];
  return (
    <section aria-labelledby="titulo-fase3" className="flex flex-col gap-3">
      <h2 id="titulo-fase3" className="text-[1.375rem] font-bold">
        Antifraude y beneficios
      </h2>
      {resumen.cuponesApagados && (
        <Aviso tono="aviso">
          <p className="font-bold">Cupones apagados: no se muestran ni se entregan hasta activar (requiere Vercel Pro y revisión legal).</p>
          <p className="mt-0.5">Podés cargar cupones para dejarlos listos. Se encienden a mano desde Supabase cuando corresponda.</p>
        </Aviso>
      )}
      <ul className="grid gap-2 sm:grid-cols-3">
        {filas.map((f) => (
          <li key={f.href}>
            <Link href={f.href} className="flex h-full flex-col gap-1 rounded-tarjeta bg-hoja p-4 shadow-suave transition-shadow duration-200 hover:shadow-tarjeta">
              <span className={`num font-titulo text-[2rem] leading-none font-extrabold ${f.cantidad > 0 ? "text-monte" : "text-tinta-3"}`}>{formatearNumero(f.cantidad)}</span>
              <span className="font-semibold">{f.texto}</span>
              <span className="text-[0.8125rem] text-tinta-2">{f.ayuda}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
