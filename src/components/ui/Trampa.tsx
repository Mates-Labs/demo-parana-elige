// Honeypot: un campo que las personas no ven ni alcanzan con el teclado. Los robots lo completan.

export function Trampa({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        No completar
        <input type="text" name="trampa" tabIndex={-1} autoComplete="off" value={valor} onChange={(e) => alCambiar(e.target.value)} />
      </label>
    </div>
  );
}
