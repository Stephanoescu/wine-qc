"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { PERFIL_DOSIFICACION } from "@/lib/dosificacion/perfil";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { SeccionPerfiles } from "@/components/operacion/Perfiles";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";

export default function ParametrosDosificacionPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/dosificacion" volverTexto="Dosificación" titulo="Parámetros de Dosificación" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {esCliente ? (
          <>
            <Aviso tono="info" titulo="Configuración de Dosificación">
              {PERFIL_DOSIFICACION.descripcion} Sin parámetros completos se puede muestrear y analizar, pero la autorización de la dosis queda bloqueada.
            </Aviso>
            <SectionCard title="Perfiles por producto y etapa" subtitle="Edita y aprueba Enología · cada operación guarda la versión que usó" icon={SlidersHorizontal}>
              <SeccionPerfiles def={PERFIL_DOSIFICACION} />
            </SectionCard>
          </>
        ) : (
          <p className="text-marine font-bold text-center py-20">Cargando...</p>
        )}
      </main>
    </div>
  );
}
