"use client";

import React from "react";
import { Ban } from "lucide-react";
import { PANTALLAS_DOSIFICACION } from "@/lib/dosificacion/textos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";

/** Pantallas que no aplican en la ruta «Sin corrección de acidez» (6 a 13). */
export function PantallaNoAplica({ n }: { n: number }) {
  return (
    <SectionCard title={PANTALLAS_DOSIFICACION[n - 1]} subtitle="No aplica en esta ruta" icon={Ban}>
      <Aviso tono="info" titulo="No aplica">
        La decisión de Enología fue «Sin corrección de acidez»: ensayo, preparación e incorporación quedan como No aplica, sin datos inventados. La operación continúa en el cierre (pantalla 14).
      </Aviso>
    </SectionCard>
  );
}
