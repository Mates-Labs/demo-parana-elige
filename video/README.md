# Reel de Paraná Elige (Remotion)

Reel vertical de 33 s (1080×1920, 30 fps): "¿Cansado de no saber a dónde ir en Paraná?". El guion completo está en [GUION.md](GUION.md).

## Escenas

| # | Escena | Archivo | Duración |
|---|---|---|---|
| 1 | Gancho | `src/escenas/Gancho.tsx` | 3,5 s |
| 2 | El problema (el chat de siempre) | `src/escenas/Problema.tsx` | 4,5 s |
| 3 | La solución: Paraná Elige | `src/escenas/Solucion.tsx` | 4 s |
| 4 | Cómo funciona (categorías → ranking) | `src/escenas/ComoFunciona.tsx` | 8 s |
| 5 | Hay ranking para cada plan | `src/escenas/LoDistinto.tsx` | 5,5 s |
| 6 | Votar y compartir en la historia | `src/escenas/Votar.tsx` | 5,5 s |
| 7 | Cierre: "Paraná ya eligió. ¿Y vos?" | `src/escenas/Cierre.tsx` | 5 s |

El orden se arma en `src/Reel.tsx` (con transiciones de 0,5 s). Cada escena también está registrada sola en `src/Root.tsx` (carpeta "Escenas") para editarla aparte.

Colores y tipografías: `src/marca/tema.ts`. Ilustraciones: copia de `src/components/ilustraciones/Ilustraciones.tsx` de la web.

## Usarlo

```bash
cd video
npm i
npm run dev                 # abre Remotion Studio para ver y ajustar
npx remotion render ReelParanaElige out/reel-parana-elige.mp4
```

El video no tiene audio: conviene subir la música desde Instagram (un audio en tendencia ayuda al alcance).

## Fotos

De Wikimedia Commons, con licencia CC BY-SA (el crédito está en la escena de cierre):

- `costanera-muelle-atardecer.webp`: Claudeo3000, CC BY-SA 4.0
- `atardecer-rio.webp`: Argenz, CC BY-SA 4.0
- `bajada-grande-playa-muelle.webp`: ANDY ABIR ALAN, CC BY-SA 3.0

El orden del ranking de Atardeceres que se muestra es ilustrativo: cambialo por el real antes de publicar.
