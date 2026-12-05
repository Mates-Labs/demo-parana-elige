import type { Metadata } from "next";
import { PanelCuenta } from "./PanelCuenta";

export const metadata: Metadata = { title: "Mis votos y propuestas", robots: { index: false } };

export default function PaginaMiCuenta() {
  return <PanelCuenta />;
}
