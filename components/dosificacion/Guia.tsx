"use client";

import React from "react";
import { GUIA_DOSIFICACION, type PantallaGuia } from "@/lib/dosificacion/textos";
import { VerComoHacerlo } from "@/components/operacion/Basicos";

/** «Ver cómo hacerlo»: el detalle de la actividad en el procedimiento SW DOS 01. */
export function GuiaDosificacion({ pantalla }: { pantalla: PantallaGuia }) {
  const g = GUIA_DOSIFICACION[pantalla];
  return (
    <VerComoHacerlo>
      <p className="text-xs font-bold text-slate-500">{g.actividad} · Fuente: procedimiento SW DOS 01 v0.9</p>
      <ol className="list-decimal pl-5 flex flex-col gap-1">
        {g.pasos.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      <p>
        <strong className="text-marine">Parámetro o criterio:</strong> {g.criterio}
      </p>
      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
        <strong>Registro y acción:</strong> {g.registro}
      </p>
    </VerComoHacerlo>
  );
}
