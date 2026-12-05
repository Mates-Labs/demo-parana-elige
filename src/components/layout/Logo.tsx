// Logo: una marca de "elegido" (tilde) sobre verde monte y el nombre.

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 28 28" aria-hidden="true" className="size-7 shrink-0">
        <rect width="28" height="28" rx="8" fill="#14231f" />
        <path d="m8.5 14.5 3.6 3.6 7.4-8.2" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-titulo text-[1.1875rem] leading-none font-semibold tracking-[-0.025em] text-monte">Paraná Elige</span>
    </span>
  );
}
