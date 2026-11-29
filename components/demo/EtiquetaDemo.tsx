import React from "react";
import { esDemo } from "@/lib/demo/datos";

/** Etiqueta «DEMO» para los datos de demostración (valores ficticios). */
export function EtiquetaDemo({ de, className = "" }: { de: { id?: string; demo?: boolean; codigoLote?: string } | null | undefined; className?: string }) {
  if (!esDemo(de)) return null;
  return (
    <span
      title="Dato de demostración: valores ficticios"
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-fuchsia-100 text-fuchsia-800 border border-fuchsia-200 align-middle ${className}`}
    >
      Demo
    </span>
  );
}
