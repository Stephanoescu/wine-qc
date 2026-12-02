"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { TIPOS_PERFIL } from "@/lib/perfiles-tipos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { SeccionPerfiles } from "@/components/operacion/Perfiles";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";

export default function PerfilesPage() {
  const esCliente = useEsCliente();
  const tipos = Object.values(TIPOS_PERFIL);
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion" volverTexto="Configuración" titulo="Perfiles de parámetros" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {!esCliente ? (
          <p className="text-marine font-bold text-center py-20">Cargando...</p>
        ) : (
          <>
            <Aviso tono="info" titulo="Perfiles versionados">
              Cada perfil tiene código y versión, y estados borrador, aprobado y obsoleto. Cada operación guarda la versión que usó: cambiar un perfil no
              modifica operaciones anteriores. Dosificación (Fase 3) y la especificación de acidez volátil de Trasiego (Fase 4) agregarán sus tipos.
            </Aviso>
            {tipos.map((def) => (
              <SectionCard key={def.tipo} title={def.nombre} subtitle={`Edita: ${(def.rolesEdicion ?? def.rolesAprobacion).join(", ")} · aprueba: ${def.rolesAprobacion.join(" o ")}`} icon={SlidersHorizontal}>
                <SeccionPerfiles def={def} />
              </SectionCard>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
