// Alertas antifraude: picos de votos, redes repetidas y cuentas nuevas.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerAlertasAdmin } from "@/lib/datos/admin";
import type { EstadoAlerta } from "@/lib/tipos";
import { MENSAJE_ERROR_CARGA, Pestanas, filtroValido } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { TarjetaAlerta } from "./Alertas";

export const metadata: Metadata = { title: "Alertas" };

const ESTADOS = ["abierta", "revisada", "descartada"] as const satisfies readonly EstadoAlerta[];
const TEXTOS: Record<EstadoAlerta, string> = { abierta: "Abiertas", revisada: "Revisadas", descartada: "Descartadas" };

export default async function PaginaAlertas({ searchParams }: PageProps<"/admin/alertas">) {
  const p = await searchParams;
  const estado = filtroValido(p.estado, ESTADOS, "abierta");
  const alertas = await obtenerAlertasAdmin(estado);
  return (
    <>
      <TituloSeccion titulo="Alertas de votos" cantidad={alertas?.length} descripcion="El sistema avisa cuando los votos tienen un patrón raro. Decidí si es actividad normal o si hay que anular esos votos." />
      <Pestanas base="/admin/alertas" actual={estado} opciones={ESTADOS.map((e) => ({ valor: e, texto: TEXTOS[e] }))} />
      {alertas === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : alertas.length === 0 ? (
        <EstadoVacio titulo="Todo tranquilo">No hay alertas {TEXTOS[estado].toLowerCase()}.</EstadoVacio>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {alertas.map((a) => (
            <li key={a.id}>
              <TarjetaAlerta alerta={a} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
