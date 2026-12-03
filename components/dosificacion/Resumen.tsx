"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { autorizacionVigente, calculoOrden, homogeneidad, muestraTrabajo, revisionVigente, ultimaDecision } from "@/lib/dosificacion/reglas";
import { NOMBRE_DECISION, NOMBRE_ESTADO_DOSIFICACION, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import { formatear } from "@/lib/recepcion/validacion";
import { dosisEquivalente, volumenAcumuladoUl } from "@/lib/dosificacion/calculo";
import { estadoMuestra, faltantesGrupo, faltantesPantalla2, NOMBRE_ESTADO_MUESTRA, NOMBRE_VIA } from "@/lib/dosificacion/muestreo";

/** «Ver resumen»: lo guardado de la operación (incluye los datos DEMO de las pantallas pendientes). */
export function ResumenDosificacion({ f }: { f: FichaDosificacion }) {
  const i = f.identificacion;
  const t = i.tanqueId ? getElemento("tanques", i.tanqueId)?.codigo ?? "—" : "—";
  const prod = i.productoId ? getElemento("productos", i.productoId)?.nombre ?? "—" : "—";
  const m = muestraTrabajo(f);
  const d = ultimaDecision(f);
  const c = calculoOrden(f);
  const h = homogeneidad(f);
  const filas: [string, string][] = [
    ["Estado", NOMBRE_ESTADO_DOSIFICACION[f.estado]],
    ["Tanque", `${t}${i.tanqueConfirmado ? " (confirmado)" : ""}`],
    ["Lotes de origen", i.lotes.map((l) => `${l.codigoLote}${l.litros !== null ? ` (${formatear(l.litros, 0, 0)} L)` : ""}`).join(", ") || "—"],
    ["Variedad / producto / etapa", `${i.variedad || "—"} · ${prod} · ${i.etapa || "—"}`],
    ["Sólidos / fermentación", `${i.condicionSolidos || "—"} · ${i.fermentacionIniciada === null ? "—" : i.fermentacionIniciada ? "iniciada" : "no iniciada"}`],
    ["Volumen de mosto", i.volumenL ? `${i.volumenL} L · ${i.metodoVolumen}` : "—"],
    ["Parámetros", f.parametros.perfil ? `${f.parametros.perfil.codigo} v${f.parametros.perfil.version}` : "Sin perfil aprobado"],
    ["Instrumentos y materiales (2)", faltantesPantalla2(f).length ? `Pendiente: ${faltantesPantalla2(f).length} ítem(s) del puesto o del muestreo` : `Puesto y muestreo confirmados${f.solucion?.preparada || !faltantesGrupo(f, "ensayo").length ? " · ensayo confirmado" : ""}`],
    ["Muestras (3)", f.muestreo.muestras.length ? `${f.muestreo.via ? `${NOMBRE_VIA[f.muestreo.via]} · ` : ""}${f.muestreo.muestras.map((x) => `${x.codigo} ${x.punto} (${NOMBRE_ESTADO_MUESTRA[estadoMuestra(f, x)].toLowerCase()})`).join(", ")}` : "Pendiente"],
    ["Análisis (4)", `${f.analisis.length} resultado(s) · homogeneidad: ${h.estado.replace("_", " ")} · trabajo: ${m ? `pH ${m.ph}, AT ${m.at} g/L` : "—"}`],
    ["Decisión (5)", d ? `${NOMBRE_DECISION[d.tipo]} · ${d.firma.nombre}` : "Pendiente"],
    ["Solución del ensayo (6)", f.solucion?.preparada ? `${f.solucion.identificacion} · lote ${f.solucion.loteProducto} · preparada por ${f.solucion.preparada.por.nombre}` : f.solucion ? "En preparación" : "—"],
    ["Ensayo (7)", f.ensayo ? `${f.ensayo.filas.map((r) => `${volumenAcumuladoUl(r.n)} µL (${formatear(dosisEquivalente(r.n), 2, 2)} g/L) → pH ${r.ph || "pendiente"}`).join("; ")}${f.ensayo.finalizado ? ` · ${f.ensayo.motivoFin}` : ""}` : "—"],
    ["Dosis seleccionada (8)", f.seleccion ? `${formatear(f.seleccion.dosisGL, 2, 2)} g/L · ${f.seleccion.firma.nombre}` : "—"],
    ["Cantidad total (9)", c.gramos !== null ? `${formatear(c.gramos, 3, 0)} g = ${formatear(c.kg, 3, 3)} kg${c.mostoKg !== null ? ` · mosto de preparación ${formatear(c.mostoKg, 3, 3)} kg` : ""}` : "—"],
    ["Orden", autorizacionVigente(f) ? `Autorizada por ${f.orden.autorizacion!.firma.nombre}` : revisionVigente(f) ? "Revisada, pendiente de autorización" : f.orden.envio ? "En revisión" : "Sin enviar"],
    ["Pesaje, incorporación, mezcla, control y cierre (10–14)", "Sub-fases 3c y 3d"],
  ];
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-[15rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      {filas.map(([e, val]) => (
        <React.Fragment key={e}>
          <dt className="font-bold text-slate-500">{e}</dt>
          <dd className="text-marine font-medium">{val}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
