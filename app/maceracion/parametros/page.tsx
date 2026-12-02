"use client";

import React from "react";
import { SlidersHorizontal, Table2 } from "lucide-react";
import { getCatalogo } from "@/lib/catalogos/almacen";
import { PERFIL_MACERACION } from "@/lib/maceracion/perfil";
import { NOMBRE_ESTADO_PERFIL, esVigente, getPerfiles, textoDuracion } from "@/lib/operacion/perfiles";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { SeccionPerfiles } from "@/components/operacion/Perfiles";
import { SectionCard } from "@/components/recepcion/WizardUI";

export default function ParametrosMaceracionPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/maceracion" volverTexto="Maceración" titulo="Parámetros de maceración" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {esCliente ? (
          <>
            <SectionCard title="Tabla de consulta" subtitle="Lo que verá el operario al seleccionar su lote: solo perfiles aprobados y vigentes" icon={Table2}>
              <Consulta />
            </SectionCard>
            <SectionCard title="Perfiles (Anexo B)" subtitle="Edita Enología o Producción/Planta · aprueba Enología" icon={SlidersHorizontal}>
              <SeccionPerfiles def={PERFIL_MACERACION} />
            </SectionCard>
          </>
        ) : (
          <p className="text-marine font-bold text-center py-20">Cargando...</p>
        )}
      </main>
    </div>
  );
}

function Consulta() {
  const perfiles = getPerfiles().filter((p) => p.tipo === "maceracion");
  const producto = (id: string) => getCatalogo("productos").find((x) => x.id === id)?.nombre ?? (id ? "—" : "Cualquiera");
  if (perfiles.length === 0) return <p className="text-sm font-medium text-slate-500">Sin perfiles: no existe configuración aprobada; el inicio ordinario queda bloqueado.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
            <th className="py-2 pr-3">Variedad / producto</th>
            <th className="py-2 pr-3">Perfil</th>
            <th className="py-2 pr-3">Mín. / objetivo / máx.</th>
            <th className="py-2">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {perfiles.map((p) => {
            const v = p.valores;
            const ok = esVigente(p);
            return (
              <tr key={p.id} className={ok ? "" : "text-slate-400"}>
                <td className="py-2 pr-3">
                  {p.alcance.variedad || "Cualquiera"} / {producto(p.alcance.productoId)}
                </td>
                <td className="py-2 pr-3 font-mono font-bold">
                  {p.codigo} v{p.version} <EtiquetaDemo de={p} />
                </td>
                <td className="py-2 pr-3">
                  {textoDuracion(v.tiempoMinimo ?? "", false)} / {textoDuracion(v.tiempoObjetivo ?? "", false)} / {textoDuracion(v.tiempoMaximo ?? "", false)}
                </td>
                <td className="py-2">{ok ? "Aprobado y vigente (seleccionable)" : `${NOMBRE_ESTADO_PERFIL[p.estado]} (no seleccionable)`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
