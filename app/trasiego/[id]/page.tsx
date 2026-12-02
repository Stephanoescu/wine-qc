"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { getTrasiego } from "@/lib/trasiego/almacen";
import { useEsCliente } from "@/lib/use-es-cliente";
import { AsistenteTrasiego } from "@/components/trasiego/AsistenteTrasiego";

export default function FichaTrasiegoPage({ params }: { params: Promise<{ id: string }> }) {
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
  const [f] = useState(() => getTrasiego(id));
  if (!f) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg font-black text-marine">Ficha no encontrada</p>
        <Link href="/trasiego" className="text-sm font-bold text-gold-dark hover:underline">
          ← Volver a Trasiegos
        </Link>
      </div>
    );
  }
  return <AsistenteTrasiego inicial={f} />;
}
