// Colores y tipografías de Paraná Elige (los mismos que src/app/globals.css de la web).
import { loadFont as cargarJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as cargarAtkinson } from "@remotion/google-fonts/AtkinsonHyperlegibleNext";

export const fuenteTitulo = cargarJakarta("normal", {
  weights: ["700", "800"],
  subsets: ["latin", "latin-ext"],
}).fontFamily;

export const fuenteTexto = cargarAtkinson("normal", {
  weights: ["400", "700"],
  subsets: ["latin", "latin-ext"],
}).fontFamily;

export const color = {
  cal: "#faf6f0",
  hoja: "#ffffff",
  linea: "#eadfd0",
  monte: "#131e30",
  monte2: "#24324b",
  musgo: "#565d6e",
  lapacho: "#f26422",
  lapachoOscuro: "#b9430c",
  durazno: "#fcebd9",
  durazno2: "#f9e0c7",
  sol: "#f7b32b",
  cielo: "#bfe0f5",
  ok: "#2f6b45",
  okClaro: "#e5f1e9",
} as const;
