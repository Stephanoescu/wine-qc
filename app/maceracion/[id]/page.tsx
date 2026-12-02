"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { getMaceracion } from "@/lib/maceracion/almacen";
import { useEsCliente } from "@/lib/use-es-cliente";
import { AsistenteMaceracion } from "@/components/maceracion/AsistenteMaceracion";

export default function FichaMaceracionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const esCliente = useEsCliente();
  if (!esCliente) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-marine font-bold">Cargando...</p>
      </div>
    );
  }
  return <Ficha key={id} id={decodeURIComponent(id)} />;
}

function Ficha({ id }: { id: string }) {
  const [m] = useState(() => getMaceracion(id));
  if (!m) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg font-black text-marine">Ficha no encontrada</p>
        <Link href="/maceracion" className="text-sm font-bold text-gold-dark hover:underline">
          ← Volver a Maceración
        </Link>
      </div>
    );
  }
  return <AsistenteMaceracion inicial={m} />;
}
