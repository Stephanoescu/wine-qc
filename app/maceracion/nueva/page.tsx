"use client";

import React, { useState } from "react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { maceracionNueva } from "@/lib/maceracion/reglas";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { useEsCliente } from "@/lib/use-es-cliente";
import { AsistenteMaceracion } from "@/components/maceracion/AsistenteMaceracion";

export default function NuevaMaceracionPage() {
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
  // La ficha se guarda (y recibe su ID MAC-000N) al primer «Guardar avance» o «Continuar».
  const [inicial] = useState(() => maceracionNueva(usuarioRegistro(), fechaLocalHoy(), new Date().toISOString()));
  return <AsistenteMaceracion inicial={inicial} />;
}
