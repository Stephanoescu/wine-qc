"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { autorizacionVigente, calculoOrden, homogeneidad, muestraTrabajo, revisionVigente, ultimaDecision } from "@/lib/dosificacion/reglas";
import { NOMBRE_DECISION, NOMBRE_ESTADO_DOSIFICACION, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import { formatear } from "@/lib/recepcion/validacion";
import { dosisEquivalente, volumenAcumuladoUl } from "@/lib/dosificacion/calculo";
import { estadoMuestra, faltantesGrupo, faltantesPantalla2, NOMBRE_ESTADO_MUESTRA, NOMBRE_VIA } from "@/lib/dosificacion/muestreo";
import { ciclos, duracionCiclo, evaluarPesaje, gramosIncorporados, incorporacionDe, NOMBRE_TOLERANCIA, pesajeDe, pesajeVigente, textoGramos } from "@/lib/dosificacion/ejecucion";
import { cierreDe, comparacionPosterior, NOMBRE_CONTINUACION, NOMBRE_DISPOSICION, NOMBRE_RESULTADO, posteriorDe, rutaSinCorreccion } from "@/lib/dosificacion/cierre";
import { textoFechaHora } from "@/lib/maceracion/tiempo";

/** «Ver resumen»: lo guardado de la operación («No aplica» o «Pendiente» en lugar de ceros). */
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
    ...filasEjecucion(f),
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

/** Pantallas 10 a 14 del resumen. */
function filasEjecucion(f: FichaDosificacion): [string, string][] {
  const na = "No aplica";
  const sin = rutaSinCorreccion(f);
  const pz = pesajeDe(f);
  const p = pesajeVigente(f);
  const inc = incorporacionDe(f);
  const g = gramosIncorporados(f);
  const cs = ciclos(f);
  const post = posteriorDe(f);
  const comp = comparacionPosterior(f);
  const ci = cierreDe(f);
  return [
    ["Pesaje y preparación (10)", sin ? na : p ? `${textoGramos(p.gramos)} · ${NOMBRE_TOLERANCIA[evaluarPesaje(f, p.gramos).estado].toLowerCase()}${p.revision ? ` · revisado por ${p.revision.por.nombre}` : " · sin revisar"}${pz.lista ? ` · preparación lista (${pz.mostoKg} kg de mosto, ${pz.recipiente})` : ""}` : "Pendiente"],
    [
      "Incorporación (11)",
      sin
        ? na
        : inc.inicio
          ? `${textoFechaHora(inc.inicio.hora)} → ${inc.fin ? textoFechaHora(inc.fin.hora) : "en curso"} · ${inc.interrupciones.length} interrupción(es) · ${g !== null ? `${formatear(g, 3, 0)} g conciliados` : inc.fin ? "pendiente de conciliación" : "—"}`
          : "Pendiente",
    ],
    ["Mezcla (12)", sin ? na : cs.length ? cs.map((c, k) => `ciclo ${k + 1}: ${c.equipo}, ${c.fin ? `${duracionCiclo(c)} min${c.falla ? " con falla" : ""}` : "en curso"}`).join("; ") : "Pendiente"],
    ["Control posterior (13)", sin ? na : post.muestreo ? `${post.analisis.length} resultado(s) · ${NOMBRE_RESULTADO[comp.global]}${post.decision ? ` · ${NOMBRE_CONTINUACION[post.decision.tipo]} (${post.decision.firma.nombre})` : ""}` : "Pendiente"],
    ["Cierre (14)", ci.firma ? `${NOMBRE_DISPOSICION[ci.firma.disposicion]} · ${ci.firma.siguienteEtapa} · ${ci.firma.firma.nombre}` : "Pendiente"],
  ];
}
