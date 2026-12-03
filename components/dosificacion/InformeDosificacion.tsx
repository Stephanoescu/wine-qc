"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { comparacionPosterior, NOMBRE_RESULTADO, posteriorDe, rutaSinCorreccion } from "@/lib/dosificacion/cierre";
import { NOMBRE_ESTADO_DOSIFICACION, type AnalisisDos, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import type { ColumnaCSV } from "@/lib/operacion/csv";
import { NOMBRE_ESTADO_INCIDENCIA, type Incidencia } from "@/lib/operacion/incidencias";
import { BotonCSV } from "@/components/operacion/Basicos";
import { HistorialEnmiendas } from "@/components/operacion/Enmiendas";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { HistorialAdiciones } from "./Comunes";
import { ResumenCierre, LineaTiempo } from "./Pantalla14";
import { ResumenDosificacion } from "./Resumen";

type FilaResultado = AnalisisDos & { momento: "Inicial" | "Posterior" };

const COLUMNAS_RESULTADOS: ColumnaCSV<FilaResultado>[] = [
  { titulo: "Momento", valor: (a) => a.momento },
  { titulo: "Muestra", valor: (a) => a.muestra },
  { titulo: "Punto", valor: (a) => a.punto },
  { titulo: "pH", valor: (a) => a.ph },
  { titulo: "AT (g/L tartárico)", valor: (a) => a.at },
  { titulo: "Temperatura (°C)", valor: (a) => a.temperatura },
  { titulo: "Método", valor: (a) => a.metodo },
  { titulo: "Punto final", valor: (a) => a.puntoFinal },
  { titulo: "Informe", valor: (a) => a.informe },
  { titulo: "Resultado", valor: (a) => (a.resultado === "valido" ? "Válido" : "Requiere confirmación") },
  { titulo: "Repetición de", valor: (a) => a.repiteDe ?? "" },
  { titulo: "Registró", valor: (a) => a.registro.por.nombre },
  { titulo: "Fecha", valor: (a) => a.registro.fecha },
];

const COLUMNAS_INCIDENCIAS: ColumnaCSV<Incidencia>[] = [
  { titulo: "Código", valor: (i) => i.codigo },
  { titulo: "Momento", valor: (i) => i.hallazgo.momento },
  { titulo: "Tipo", valor: (i) => i.hallazgo.tipo },
  { titulo: "Hecho", valor: (i) => i.hallazgo.hecho },
  { titulo: "Cantidad conocida", valor: (i) => i.hallazgo.cantidadConocida },
  { titulo: "Cantidad incierta", valor: (i) => i.hallazgo.cantidadIncierta },
  { titulo: "Acción inmediata", valor: (i) => i.hallazgo.accionInmediata },
  { titulo: "Estado", valor: (i) => NOMBRE_ESTADO_INCIDENCIA[i.estado] },
  { titulo: "Registró", valor: (i) => i.registradoPor.nombre },
  { titulo: "Fecha", valor: (i) => i.creadoEn },
];

/** Informe de la operación: resumen, comparación, historial, correcciones e incidencias. */
export function InformeDosificacion({ f, incidencias }: { f: FichaDosificacion; incidencias: Incidencia[] }) {
  const t = f.identificacion.tanqueId ? getElemento("tanques", f.identificacion.tanqueId)?.codigo ?? "—" : "—";
  const resultados: FilaResultado[] = [...f.analisis.map((a) => ({ ...a, momento: "Inicial" as const })), ...posteriorDe(f).analisis.map((a) => ({ ...a, momento: "Posterior" as const }))];
  const comp = comparacionPosterior(f);
  const sin = rutaSinCorreccion(f);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-black uppercase tracking-wider text-slate-500">Orden de Dosificación · Procedimiento SW DOS 01</p>
        <h1 className="text-2xl font-black text-marine">
          {f.codigo} · {t} · {NOMBRE_ESTADO_DOSIFICACION[f.estado]}
        </h1>
        {f.demo && <EtiquetaDemo de={f} />}
      </div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <BotonCSV nombre={`${f.codigo}-resultados`} columnas={COLUMNAS_RESULTADOS} filas={resultados} etiqueta="CSV de resultados" />
        <BotonCSV nombre={`${f.codigo}-incidencias`} columnas={COLUMNAS_INCIDENCIAS} filas={incidencias} etiqueta="CSV de incidencias" />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-black text-marine">Resumen</h2>
        <ResumenCierre f={f} />
      </section>

      {!sin && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-black text-marine">Control posterior · {NOMBRE_RESULTADO[comp.global]}</h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Punto</th>
                  <th className="px-3 py-2">Inicial pH · AT</th>
                  <th className="px-3 py-2">Posterior pH · AT</th>
                  <th className="px-3 py-2">pH</th>
                  <th className="px-3 py-2">AT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comp.filas.map((x) => (
                  <tr key={x.punto}>
                    <td className="px-3 py-2 font-bold text-marine">{x.punto}</td>
                    <td className="px-3 py-2">{x.inicial ? `${x.inicial.ph} · ${x.inicial.at} g/L` : "—"}</td>
                    <td className="px-3 py-2">{x.posterior ? `${x.posterior.ph} · ${x.posterior.at} g/L` : "Pendiente"}</td>
                    <td className="px-3 py-2">{NOMBRE_RESULTADO[x.estadoPh]}</td>
                    <td className="px-3 py-2">{NOMBRE_RESULTADO[x.estadoAt]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-black text-marine">Historial de adiciones del tanque</h2>
        <HistorialAdiciones f={f} modo="tanque" abierto />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-black text-marine">Registro completo</h2>
        <ResumenDosificacion f={f} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-black text-marine">Historial de la operación</h2>
        <LineaTiempo f={f} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-black text-marine">Correcciones</h2>
        <HistorialEnmiendas enmiendas={f.enmiendas ?? []} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-black text-marine">Incidencias de Dosificación</h2>
        {incidencias.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {incidencias.map((i) => (
              <li key={i.id}>
                <strong className="text-marine">{i.codigo}</strong> · {i.hallazgo.tipo} · {i.hallazgo.hecho} · {NOMBRE_ESTADO_INCIDENCIA[i.estado]}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Sin incidencias.</p>
        )}
      </section>
    </div>
  );
}
