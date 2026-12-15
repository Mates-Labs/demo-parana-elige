"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", texto: "Resumen" },
  { href: "/admin/moderacion", texto: "Moderación" },
  { href: "/admin/resenas", texto: "Reseñas" },
  { href: "/admin/reportes", texto: "Reportes" },
  { href: "/admin/solicitudes", texto: "Solicitudes" },
  { href: "/admin/lugares", texto: "Lugares" },
  { href: "/admin/categorias", texto: "Categorías" },
  { href: "/admin/temporadas", texto: "Temporadas" },
  { href: "/admin/alertas", texto: "Alertas" },
  { href: "/admin/cupones", texto: "Cupones" },
  { href: "/admin/errores", texto: "Errores" },
  { href: "/admin/usuarios", texto: "Usuarios" },
  { href: "/admin/auditoria", texto: "Auditoría" },
];

export function NavAdmin({ erroresNuevos = 0 }: { erroresNuevos?: number }) {
  const ruta = usePathname();
  const reducir = useReducedMotion();
  return (
    <nav aria-label="Secciones del panel" className="sin-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1">
        {ITEMS.map((item) => {
          const activo = item.href === "/admin" ? ruta === "/admin" : ruta.startsWith(item.href);
          return (
            <li key={item.href} className="relative shrink-0">
              <Link
                href={item.href}
                aria-current={activo ? "page" : undefined}
                className={`relative block px-3 pt-2 pb-3.5 text-[0.9375rem] font-semibold transition-colors ${activo ? "text-monte" : "text-tinta-2 hover:text-monte"}`}
              >
                {item.texto}
                {item.href === "/admin/errores" && erroresNuevos > 0 && (
                  <span className="num ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-error px-1.5 text-[0.75rem] leading-5 font-bold text-white">
                    {erroresNuevos > 99 ? "99+" : erroresNuevos}
                    <span className="sr-only"> nuevos</span>
                  </span>
                )}
                {activo && (
                  <motion.span
                    layoutId={reducir ? undefined : "nav-admin"}
                    transition={{ type: "spring", duration: 0.4, bounce: 0.1 }}
                    className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-lapacho"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
