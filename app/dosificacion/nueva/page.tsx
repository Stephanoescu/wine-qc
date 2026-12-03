"use client";

import React, { useState } from "react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { getDosificacion } from "@/lib/dosificacion/almacen";
import { fichaNueva } from "@/lib/dosificacion/reglas";
import type { FichaDosificacion } from "@/lib/dosificacion/tipos";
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
  // Con ?vinculada=<id>: nueva intervención de una operación cerrada como «Retenida para evaluación»
  // (mismo tanque y lotes; el volumen y el tanque físico se confirman otra vez).
  const [inicial] = useState(() => {
    const f = fichaNueva(usuarioRegistro(), fechaLocalHoy(), new Date().toISOString());
    const id = new URLSearchParams(window.location.search).get("vinculada");
    const o = id ? getDosificacion(id) : null;
    if (!o || o.cierre.firma?.disposicion !== "retenida") return f;
    const i = o.identificacion;
    const x: FichaDosificacion = {
      ...f,
      vinculadaA: { id: o.id, codigo: o.codigo },
      identificacion: { ...f.identificacion, tanqueId: i.tanqueId, lotes: i.lotes, variedad: i.variedad, productoId: i.productoId, etapa: i.etapa, condicionSolidos: i.condicionSolidos },
    };
    return x;
  });
  return <AsistenteDosificacion inicial={inicial} />;
}
