"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { getMaceracion } from "@/lib/maceracion/almacen";
import { useEsCliente } from "@/lib/use-es-cliente";
import { AsistenteMaceracion } from "@/components/maceracion/AsistenteMaceracion";

export default function FichaMaceracionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pantalla?: string }> }) {
  const { id } = use(params);
  const { pantalla } = use(searchParams);
  const esCliente = useEsCliente();
  if (!esCliente) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-marine font-bold">Cargando...</p>
      </div>
    );
  }
  return <Ficha key={`${id}-${pantalla ?? ""}`} id={decodeURIComponent(id)} pantalla={Number(pantalla) || null} />;
}

function Ficha({ id, pantalla }: { id: string; pantalla: number | null }) {
  // ?pantalla=5 (enlace de una alerta): solo si el contacto ya está registrado.
  const [m] = useState(() => {
    const x = getMaceracion(id);
    return x && pantalla === 5 && x.inicio.registro ? { ...x, pantalla: 5 } : x;
  });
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
