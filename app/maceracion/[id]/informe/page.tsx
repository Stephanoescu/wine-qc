"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { alertasDe } from "@/lib/maceracion/alertas";
import { getMaceracion } from "@/lib/maceracion/almacen";
import { TITULO_MACERACION } from "@/lib/maceracion/textos";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { incidenciasDe } from "@/lib/operacion/incidencias";
import { relevosDe } from "@/lib/operacion/relevos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { InformeMaceracion } from "@/components/maceracion/InformeMaceracion";

export default function InformeMaceracionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const esCliente = useEsCliente();
  const clave = decodeURIComponent(id);
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col print:bg-white">
      <EncabezadoPagina volverHref={`/maceracion/${encodeURIComponent(clave)}`} volverTexto="Ficha" titulo={`Informe · ${TITULO_MACERACION}`}>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg border border-slate-300 text-sm font-bold text-marine hover:bg-slate-50"
          aria-label="Imprimir o guardar PDF"
        >
          <Printer className="w-4 h-4" />
          <span className="hidden sm:inline">Imprimir / PDF</span>
        </button>
      </EncabezadoPagina>
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 print:p-0 print:max-w-none">
        {esCliente ? <Informe key={clave} id={clave} /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}
      </main>
    </div>
  );
}

function Informe({ id }: { id: string }) {
  // Solo en el navegador: lee la ficha y sus registros vinculados una vez.
  const [d] = useState(() => {
    const m = getMaceracion(id);
    if (!m) return null;
    return {
      m,
      incidencias: incidenciasDe("maceracion", m.id),
      relevos: relevosDe("maceracion", m.id),
      alertas: alertasDe(m.id),
      movimientos: getMovimientos().filter((x) => x.id.startsWith(`mac-${m.id}-`)),
    };
  });
  if (!d) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-lg font-black text-marine">Ficha no encontrada</p>
        <Link href="/maceracion" className="text-sm font-bold text-gold-dark hover:underline">
          ← Volver a Maceración
        </Link>
      </div>
    );
  }
  return <InformeMaceracion {...d} />;
}
