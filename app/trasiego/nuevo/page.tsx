"use client";

import React, { useState } from "react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { fichaNuevaTrasiego } from "@/lib/trasiego/reglas";
import { useEsCliente } from "@/lib/use-es-cliente";
import { AsistenteTrasiego } from "@/components/trasiego/AsistenteTrasiego";

export default function NuevoTrasiegoPage() {
  const esCliente = useEsCliente();
  if (!esCliente) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-marine font-bold">Cargando...</p>
      </div>
    );
  }
  return <Nuevo />;
}

function Nuevo() {
  // La ficha recibe su ID TRA-000N al primer «Guardar avance» o «Continuar».
  const [inicial] = useState(() => fichaNuevaTrasiego(usuarioRegistro(), new Date().toISOString()));
  return <AsistenteTrasiego inicial={inicial} />;
}
