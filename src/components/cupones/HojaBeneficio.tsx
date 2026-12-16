"use client";

// Confirmación al votar cuando el voto trajo un beneficio. El voto ya está hecho: esto solo muestra el código.

import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { clasesBoton } from "@/components/ui/Boton";
import type { MiCupon } from "@/lib/tipos";
import { CodigoCupon } from "./CodigoCupon";
import { fechaLarga } from "./formato";

export function HojaBeneficio({ cupon, alCerrar, alCompartir }: { cupon: MiCupon | null; alCerrar: () => void; alCompartir?: () => void }) {
  return (
    <Modal abierto={cupon !== null} alCerrar={alCerrar} titulo="Tu beneficio por votar" tituloVisible ancho="sm:max-w-md">
      {cupon && (
        <div className="flex flex-col gap-4 pt-1">
          <p className="text-musgo">
            Tu voto para <strong className="text-monte">{cupon.lugar.nombre}</strong> ya cuenta. Este es tu código:
          </p>
          <div className="rounded-medio border-[1.5px] border-dashed border-lapacho/50 bg-lapacho-claro/50 px-4 py-4">
            <CodigoCupon codigo={cupon.codigo} />
          </div>
          <div className="flex flex-col gap-1.5 text-[0.9375rem] leading-snug">
            <p className="font-bold">{cupon.titulo}</p>
            <p className="whitespace-pre-line text-monte [overflow-wrap:anywhere]">{cupon.condiciones}</p>
            <p className="text-musgo">
              Se puede usar hasta el <strong className="text-monte">{fechaLarga(cupon.canjeHasta)}</strong>. Mostrale el código al local: lo ofrece y lo cumple {cupon.lugar.nombre}. No se canjea por dinero.
            </p>
          </div>
          <p className="text-[0.875rem] text-musgo">
            Lo guardamos en tu cuenta, en “Mis beneficios”. Si el local no lo respeta,{" "}
            <Link href="/contacto" className="font-bold text-lapacho-oscuro underline underline-offset-2">
              escribinos
            </Link>
            .
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Link href="/mi-cuenta#mis-beneficios" onClick={alCerrar} className={clasesBoton("contorno", "medio")}>
              Ver mis beneficios
            </Link>
            <button type="button" onClick={alCerrar} className={clasesBoton(alCompartir ? "contorno" : "primario", "medio")}>
              Listo
            </button>
            {alCompartir && (
              <button type="button" onClick={alCompartir} className={clasesBoton("primario", "medio")}>
                Compartir mi voto
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
