"use client";

import React from "react";
import { GUIA, type NumeroPantalla } from "@/lib/maceracion/textos";
import { VerComoHacerlo } from "@/components/operacion/Basicos";

/** «Ver cómo hacerlo» con la guía de la pantalla (mientras no esté el SW-MAC-01 completo). */
export function GuiaMaceracion({ pantalla }: { pantalla: NumeroPantalla }) {
  const g = GUIA[pantalla];
  return (
    <VerComoHacerlo>
      <p className="text-xs font-bold text-slate-500">{g.actividad} · Fuente: guía de implementación del módulo (SW-MAC-01 v1.2)</p>
      <dl className="flex flex-col gap-2">
        {g.campos.map((c) => (
          <div key={c.campo}>
            <dt className="font-bold text-marine">{c.campo}</dt>
            <dd>
              {c.significa} <span className="text-slate-500">{c.quien}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
        <strong>Regla para avanzar:</strong> {g.regla}
      </p>
    </VerComoHacerlo>
  );
}
