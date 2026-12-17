import { Composition, Folder } from "remotion";
import { Cierre } from "./escenas/Cierre";
import { ComoFunciona } from "./escenas/ComoFunciona";
import { Gancho } from "./escenas/Gancho";
import { LoDistinto } from "./escenas/LoDistinto";
import { Problema } from "./escenas/Problema";
import { Solucion } from "./escenas/Solucion";
import { Votar } from "./escenas/Votar";
import { Reel } from "./Reel";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* 7 escenas de 105+135+120+240+165+165+150 = 1080 cuadros, menos 6 transiciones de 15 = 990 (33 s) */}
      <Composition id="ReelParanaElige" component={Reel} width={1080} height={1920} fps={30} durationInFrames={990} />
      <Folder name="Escenas">
        <Composition id="Gancho" component={Gancho} width={1080} height={1920} fps={30} durationInFrames={105} />
        <Composition id="Problema" component={Problema} width={1080} height={1920} fps={30} durationInFrames={135} />
        <Composition id="Solucion" component={Solucion} width={1080} height={1920} fps={30} durationInFrames={120} />
        <Composition id="ComoFunciona" component={ComoFunciona} width={1080} height={1920} fps={30} durationInFrames={240} />
        <Composition id="LoDistinto" component={LoDistinto} width={1080} height={1920} fps={30} durationInFrames={165} />
        <Composition id="Votar" component={Votar} width={1080} height={1920} fps={30} durationInFrames={165} />
        <Composition id="Cierre" component={Cierre} width={1080} height={1920} fps={30} durationInFrames={150} />
      </Folder>
    </>
  );
};
