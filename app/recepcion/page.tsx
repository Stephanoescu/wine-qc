"use client";

import React from "react";
import { useDatos } from "@/lib/use-datos";
import { AsistenteRecepcion } from "@/components/recepcion/AsistenteRecepcion";

export default function RecepcionPage() {
  const datos = useDatos();
  if (!datos.listo) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-marine font-bold">Cargando...</p>
      </div>
    );
  }
  return <AsistenteRecepcion modo={{ tipo: "nuevo" }} />;
}
