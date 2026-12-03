"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { getTrasiego } from "@/lib/trasiego/almacen";
import { TITULO_TRASIEGO } from "@/lib/trasiego/textos";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { incidenciasDe } from "@/lib/operacion/incidencias";
import { relevosDe } from "@/lib/operacion/relevos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { InformeTrasiego } from "@/components/trasiego/InformeTrasiego";

export default function InformeTrasiegoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const esCliente = useEsCliente();
  const clave = decodeURIComponent(id);
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col print:bg-white">
      <EncabezadoPagina volverHref={`/trasiego/${encodeURIComponent(clave)}`} volverTexto="Ficha" titulo={`Informe · ${TITULO_TRASIEGO}`}>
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
    const f = getTrasiego(id);
    if (!f) return null;
    return {
      f,
      incidencias: incidenciasDe("trasiego", f.id),
      relevos: relevosDe("trasiego", f.id),
      movimientos: getMovimientos().filter((m) => f.cierre.movimientoIds.includes(m.id)),
    };
  });
  if (!d) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-lg font-black text-marine">Ficha no encontrada</p>
        <Link href="/trasiego" className="text-sm font-bold text-gold-dark hover:underline">
          ← Volver a Trasiegos
        </Link>
      </div>
    );
  }
  return <InformeTrasiego {...d} />;
}
