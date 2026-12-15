// Resumen público: "87 % lo recomienda · 14 reseñas" solo con 5 o más (porcentaje !== null).

import { ETIQUETA_ASPECTO, textoResumenResenas, type ResumenResenas } from "@/lib/resenas";

export function ResumenRecomendacion({ resumen }: { resumen: ResumenResenas }) {
  const { porcentaje, cantidad, recomiendan, aspectosTop } = resumen;
  const texto = textoResumenResenas(resumen);
  if (cantidad <= 0) return <p className="mt-1.5 text-musgo">{texto}.</p>;

  return (
    <div className="mt-2.5">
      {porcentaje === null ? (
        <p className="font-bold">{texto}</p>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="num font-titulo text-[3.25rem] leading-none font-extrabold tracking-[-0.045em]">{porcentaje} %</span>
            <span className="text-[1.0625rem] text-musgo">{texto.slice(`${porcentaje} % `.length)}</span>
          </p>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-cal-2" aria-hidden="true">
            <div className="h-full rounded-full bg-ok" style={{ width: `${(recomiendan / cantidad) * 100}%` }} />
          </div>
        </>
      )}
      {aspectosTop.length > 0 && (
        <p className="mt-2.5 text-[0.9375rem] text-musgo">
          Lo más mencionado:{" "}
          {aspectosTop.map((a, i) => (
            <span key={a.aspecto}>
              {i > 0 && ", "}
              <span className="font-bold text-monte">{ETIQUETA_ASPECTO[a.aspecto].toLowerCase()}</span> <span className="num">({a.cantidad})</span>
            </span>
          ))}
          .
        </p>
      )}
    </div>
  );
}
