"use client";

import React, { useState } from "react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { fichaNueva } from "@/lib/dosificacion/reglas";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { useEsCliente } from "@/lib/use-es-cliente";
import { AsistenteDosificacion } from "@/components/dosificacion/AsistenteDosificacion";

export default function NuevaDosificacionPage() {
  const esCliente = useEsCliente();
  if (!esCliente) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-marine font-bold">Cargando...</p>
      </div>
    );
  }
  return <Nueva />;
}

function Nueva() {
  // La operación se guarda (y recibe su código DOS-000N) al primer «Guardar avance» o «Continuar».
  const [inicial] = useState(() => fichaNueva(usuarioRegistro(), fechaLocalHoy(), new Date().toISOString()));
  return <AsistenteDosificacion inicial={inicial} />;
}
