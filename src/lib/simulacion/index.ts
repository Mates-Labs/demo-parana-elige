// MODO SIMULACIÓN
// ---------------------------------------------------------------------------
// Toda la web pública lee y escribe acá mientras no hay backend conectado.
//
//   datos.ts      Secciones, categorías, lugares y votos de prueba.
//   consultas.ts  Lecturas con los tipos reales (RankingCategoria, PuestoRanking,
//                 LugarDetalle…). Equivalen a src/lib/datos/*.
//   store.ts      Sesión de prueba, votos y propuestas en localStorage.
//                 Equivalen a src/lib/acciones/* y a la sesión de Supabase.
//
// Para volver a lo real: reemplazar los imports de "@/lib/simulacion/*" por
// "@/lib/datos/*" (lecturas, en Server Components) y "@/lib/acciones/*"
// (votar, proponer) + BotonGoogle real. Ver README → "Modo simulación".

export const MODO_SIMULACION = true;
