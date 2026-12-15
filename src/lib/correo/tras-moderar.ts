// Manda los avisos recién encolados después de responder al admin. `after` no reintenta:
// lo que no salga lo levanta /api/cron/diario.

import "server-only";
import { after } from "next/server";
import { despacharAvisos } from "@/lib/correo/despachar";

export function despacharTrasModerar(): void {
  try {
    after(async () => {
      await despacharAvisos(5);
    });
  } catch (e) {
    console.error("[correo] No se pudo programar el envío:", e instanceof Error ? e.message : e);
  }
}
