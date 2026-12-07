"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BotonGoogleSim } from "@/components/participacion/BotonGoogleSim";
import { iniciarSesion, useSimulacion } from "@/lib/simulacion/store";

export function PanelIngresoSim() {
  const { sesion, listo } = useSimulacion();
  const router = useRouter();
  const [cargando, setCargando] = useState(false);

  if (listo && sesion) {
    return (
      <p className="rounded-tarjeta border border-linea bg-hoja px-5 py-4">
        Ya ingresaste como <strong>{sesion.nombre}</strong>.{" "}
        <Link href="/" className="font-bold text-lapacho-oscuro underline underline-offset-4">
          Ir a votar
        </Link>
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <BotonGoogleSim
        cargando={cargando}
        onClick={async () => {
          setCargando(true);
          await iniciarSesion();
          router.push("/");
        }}
      />
      <p className="text-center text-[0.8125rem] text-musgo">Versión de prueba: no usa tu cuenta real de Google.</p>
    </div>
  );
}
