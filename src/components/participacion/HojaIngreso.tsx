"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BotonGoogle } from "@/components/auth/BotonGoogle";
import { Modal } from "@/components/ui/Modal";

/** Para qué se pide el ingreso cuando no es un voto: define el título y el texto de la hoja. */
export type ParaIngreso = "proponer" | "foto" | "denunciar" | "resena" | "reclamo" | "guardar";

const COPY_PARA: Record<ParaIngreso, { titulo: string; texto: string }> = {
  proponer: { titulo: "Ingresá para proponer un lugar", texto: "Para proponer un lugar necesitamos saber quién sos. Tu propuesta la revisamos antes de publicarla." },
  foto: { titulo: "Ingresá para subir una foto", texto: "Para subir una foto necesitamos saber quién sos. La revisamos antes de publicarla." },
  denunciar: { titulo: "Ingresá para denunciar", texto: "Para denunciar necesitamos saber quién sos. Así evitamos denuncias en masa." },
  resena: { titulo: "Ingresá para publicar tu reseña", texto: "Lo que escribiste queda guardado en esta pestaña. Se publica con tu nombre y la inicial del apellido, después de revisarla." },
  guardar: { titulo: "Ingresá para guardar lugares", texto: "Con tu cuenta armás tu lista de Quiero ir y la ves desde cualquier dispositivo. Es privada: solo la ves vos." },
  reclamo: { titulo: "Ingresá para reclamar este lugar", texto: "Para verificar que es tuyo necesitamos saber quién sos." },
};

export function HojaIngreso({
  abierto,
  motivo,
  para,
  alCerrar,
}: {
  abierto: boolean;
  /** Nombre del lugar que la persona quería votar, si vino desde "Votar". */
  motivo?: string;
  /** Acción que pidió el ingreso cuando no es un voto (proponer, subir foto, denunciar). */
  para?: ParaIngreso;
  alCerrar: () => void;
}) {
  const copia = !motivo && para ? COPY_PARA[para] : null;
  const titulo = copia ? copia.titulo : motivo ? "Ingresá para votar" : "Ingresá a Paraná Elige";
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo={titulo} tituloVisible ancho="sm:max-w-[26rem]">
      <ContenidoIngreso motivo={motivo} texto={copia?.texto} />
    </Modal>
  );
}

// Aparte y solo montado con la hoja abierta: usePathname no puede correr durante el prerender.
function ContenidoIngreso({ motivo, texto }: { motivo?: string; texto?: string }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-5 pt-1">
      <p className="text-musgo">
        {motivo ? (
          <>
            Tu voto va para <strong className="font-bold text-monte">{motivo}</strong>. Un voto por categoría, y lo podés cambiar cuando quieras.
          </>
        ) : (
          (texto ?? "Un voto por categoría, y lo podés cambiar cuando quieras.")
        )}
      </p>
      <BotonGoogle siguiente={pathname || "/"} />
      <p className="text-center text-[0.8125rem] text-musgo">
        Usamos tu cuenta de Google solo para identificarte. Al seguir vas a poder leer los{" "}
        <Link href="/terminos" className="underline underline-offset-2 hover:text-monte">
          Términos
        </Link>{" "}
        y la{" "}
        <Link href="/privacidad" className="underline underline-offset-2 hover:text-monte">
          privacidad
        </Link>
        .
      </p>
    </div>
  );
}
