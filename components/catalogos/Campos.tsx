"use client";

import React from "react";
import { inputBaseClasses } from "@/components/recepcion/WizardUI";

/** Selector de una lista con etiquetas (clave → nombre). */
export function SelectorEtiquetado<K extends string>({
  valor,
  onCambiar,
  opciones,
  etiqueta,
}: {
  valor: K;
  onCambiar: (v: K) => void;
  opciones: Record<K, string>;
  etiqueta: string;
}) {
  return (
    <select aria-label={etiqueta} value={valor} onChange={(e) => onCambiar(e.target.value as K)} className={`${inputBaseClasses} py-2!`}>
      {(Object.keys(opciones) as K[]).map((k) => (
        <option key={k} value={k}>
          {opciones[k]}
        </option>
      ))}
    </select>
  );
}

/** Etiqueta de vigencia: verde vigente, roja vencida o sin fecha. */
export function EtiquetaVigencia({ vigente, texto }: { vigente: boolean; texto: string }) {
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wide border ${vigente ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
      {texto}
    </span>
  );
}
