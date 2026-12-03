"use client";

import React from "react";
import { Construction } from "lucide-react";
import { PANTALLAS_DOSIFICACION, SUBFASE_PENDIENTE } from "@/lib/dosificacion/textos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";

/**
 * Pantallas que llegan en las sub-fases 3c y 3d (10–14). Se ven en la barra
 * de progreso; una operación no avanza más allá de una pantalla pendiente.
 */
export function PantallaProximamente({ n, noAplica }: { n: number; noAplica: boolean }) {
  const nombre = PANTALLAS_DOSIFICACION[n - 1];
  const subfase = SUBFASE_PENDIENTE[n];
  return (
    <SectionCard title={nombre} subtitle={noAplica ? "No aplica en esta ruta" : `Pantalla en construcción · llega en la sub-fase ${subfase}`} icon={Construction}>
      {noAplica ? (
        <Aviso tono="info" titulo="No aplica">
          La decisión de Enología fue «Sin corrección de acidez»: ensayo, preparación e incorporación quedan como No aplica, sin datos inventados.
        </Aviso>
      ) : (
        <Aviso tono="info" titulo={`Próximamente (sub-fase ${subfase})`}>
          La operación continúa desde aquí cuando esta pantalla esté construida.
        </Aviso>
      )}
    </SectionCard>
  );
}
