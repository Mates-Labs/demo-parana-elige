"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BotonGoogle } from "@/components/auth/BotonGoogle";
import { Modal } from "@/components/ui/Modal";

export function HojaIngreso({
  abierto,
  motivo,
  alCerrar,
}: {
  abierto: boolean;
  /** Nombre del lugar que la persona quería votar, si vino desde "Votar". */
  motivo?: string;
  alCerrar: () => void;
}) {
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo={motivo ? "Ingresá para votar" : "Ingresá a Paraná Elige"} tituloVisible ancho="sm:max-w-[26rem]">
      <ContenidoIngreso motivo={motivo} />
    </Modal>
  );
}

// Aparte y solo montado con la hoja abierta: usePathname no puede correr durante el prerender.
function ContenidoIngreso({ motivo }: { motivo?: string }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-5 pt-1">
      <p className="text-musgo">
        {motivo ? (
          <>
            Tu voto va para <strong className="font-bold text-monte">{motivo}</strong>. Un voto por categoría, y lo podés cambiar cuando quieras.
          </>
        ) : (
          "Un voto por categoría, y lo podés cambiar cuando quieras."
        )}
      </p>
      <BotonGoogle siguiente={pathname || "/"} />
      <p className="text-center text-[0.8125rem] text-musgo">
        Usamos tu cuenta de Google solo para identificarte. Al seguir vas a poder leer los{" "}
        <Link href="/terminos" className="underline underline-offset-2 hover:text-monte">
          Términos
        </Link>{" "}
        y la{" "}
        <Link href="/privacidad" className="underline underline-offset-2 hover:text-monte">
          privacidad
        </Link>
        .
      </p>
    </div>
  );
}
