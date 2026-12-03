// Acceso a la cuenta en el encabezado.
// Sin sesión: botón "Iniciar sesión". Con sesión: avatar con un menú.
// (La lógica de sesión es la real; sólo cambió el diseño.)

import Image from "next/image";
import Link from "next/link";
import { Icono, LogoGoogle } from "@/components/ui/Icono";
import { obtenerUsuarioActual } from "@/lib/auth";

export async function MenuUsuario() {
  const usuario = await obtenerUsuarioActual();

  if (!usuario) {
    return (
      <Link
        href="/ingresar"
        className="inline-flex h-10 items-center gap-2 rounded-full bg-marino pr-4 pl-1.5 text-[0.9375rem] font-bold text-white transition-colors hover:bg-marino-suave active:translate-y-px lg:h-11 lg:pr-5"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-white lg:size-8">
          <LogoGoogle className="size-4" />
        </span>
        <span className="lg:hidden">Ingresar</span>
        <span className="hidden lg:inline">Iniciar sesión</span>
      </Link>
    );
  }

  const inicial = usuario.nombre.trim().charAt(0).toUpperCase() || "?";

  return (
    <details className="group relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-full bg-white p-1 pr-2.5 ring-1 ring-linea transition-colors hover:ring-arena-oscura [&::-webkit-details-marker]:hidden"
        aria-label={`Tu cuenta: ${usuario.nombre}`}
      >
        {usuario.avatarUrl ? (
          <Image
            src={usuario.avatarUrl}
            alt=""
            width={36}
            height={36}
            className="size-9 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-9 items-center justify-center rounded-full bg-celeste font-titulo text-lg font-black text-marino">
            {inicial}
          </span>
        )}
        <Icono nombre="chevron-abajo" className="size-4 text-gris transition-transform group-open:rotate-180" />
      </summary>

      <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-tarjeta bg-white shadow-flotante ring-1 ring-linea">
        <p className="truncate border-b border-linea px-4 py-3 text-sm font-bold">{usuario.nombre}</p>
        <nav className="flex flex-col p-1.5 text-[0.9375rem] font-semibold">
          <Link href="/mi-cuenta" className="flex items-center gap-2.5 rounded-medio px-3 py-2.5 hover:bg-arena">
            <Icono nombre="usuario" className="size-5 text-gris" />
            Mi cuenta
          </Link>
          {usuario.esAdmin && (
            <Link href="/admin" className="flex items-center gap-2.5 rounded-medio px-3 py-2.5 hover:bg-arena">
              <Icono nombre="escudo" className="size-5 text-gris" />
              Panel de administración
            </Link>
          )}
          <form action="/auth/salir" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-medio px-3 py-2.5 text-left hover:bg-arena"
            >
              <Icono nombre="salir" className="size-5 text-gris" />
              Cerrar sesión
            </button>
          </form>
        </nav>
      </div>
    </details>
  );
}
