"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { getDosificacion } from "@/lib/dosificacion/almacen";
import { TITULO_DOSIFICACION } from "@/lib/dosificacion/textos";
import { incidenciasDe } from "@/lib/operacion/incidencias";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { InformeDosificacion } from "@/components/dosificacion/InformeDosificacion";

export default function InformeDosificacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const esCliente = useEsCliente();
  const clave = decodeURIComponent(id);
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col print:bg-white">
      <EncabezadoPagina volverHref={`/dosificacion/${encodeURIComponent(clave)}`} volverTexto="Operación" titulo={`Informe · ${TITULO_DOSIFICACION}`}>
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
  // Solo en el navegador: lee la operación y sus incidencias una vez.
  const [d] = useState(() => {
    const f = getDosificacion(id);
    return f ? { f, incidencias: incidenciasDe("dosificacion", f.id) } : null;
  });
  if (!d) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-lg font-black text-marine">Operación no encontrada</p>
        <Link href="/dosificacion" className="text-sm font-bold text-gold-dark hover:underline">
          ← Volver a Dosificación
        </Link>
      </div>
    );
  }
  return <InformeDosificacion {...d} />;
}
