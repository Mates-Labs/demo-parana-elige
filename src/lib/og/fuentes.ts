// STUB DEL BACKEND (T2) — lo reemplaza `developer` con la carga real de la fuente de la marca:
// un solo archivo .ttf (subset latin, <= 60 KB) en src/assets/og/, leído con
// fs.readFile(new URL("../../assets/og/<archivo>.ttf", import.meta.url)).
// Contrato fijo (lo usan /api/og/*): misma firma, devuelve la opción `fonts` de ImageResponse.
// Mientras sea este stub se devuelve [] y ImageResponse usa su fuente por defecto.

import "server-only";

export type FuenteOg = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700 | 800; style: "normal" | "italic" };

export async function cargarFuentesOg(): Promise<FuenteOg[]> {
  return [];
}
