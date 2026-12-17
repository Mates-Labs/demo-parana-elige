// Reel "¿Cansado de no saber a dónde ir?" · 1080×1920, 30 fps, 33 s.
// Cada escena es su propia composición conectada: doble clic en el timeline del Studio para editarla sola.
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Cierre } from "./escenas/Cierre";
import { ComoFunciona } from "./escenas/ComoFunciona";
import { Gancho } from "./escenas/Gancho";
import { LoDistinto } from "./escenas/LoDistinto";
import { Problema } from "./escenas/Problema";
import { Solucion } from "./escenas/Solucion";
import { Votar } from "./escenas/Votar";

export const Reel: React.FC = () => (
  <TransitionSeries>
    <TransitionSeries.Sequence name="Gancho" durationInFrames={105}>
      <Gancho />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-bottom" })} timing={linearTiming({ durationInFrames: 15 })} />
    <TransitionSeries.Sequence name="Problema" durationInFrames={135}>
      <Problema />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={wipe({ direction: "from-left" })} timing={linearTiming({ durationInFrames: 15 })} />
    <TransitionSeries.Sequence name="Solución" durationInFrames={120}>
      <Solucion />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 15 })} />
    <TransitionSeries.Sequence name="Cómo funciona" durationInFrames={240}>
      <ComoFunciona />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: 15 })} />
    <TransitionSeries.Sequence name="Lo distinto" durationInFrames={165}>
      <LoDistinto />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-bottom" })} timing={linearTiming({ durationInFrames: 15 })} />
    <TransitionSeries.Sequence name="Votar" durationInFrames={165}>
      <Votar />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
    <TransitionSeries.Sequence name="Cierre" durationInFrames={150}>
      <Cierre />
    </TransitionSeries.Sequence>
  </TransitionSeries>
);
