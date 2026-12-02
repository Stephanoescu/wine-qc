"use client";

import React from "react";
import { CheckCircle2, Circle, Construction } from "lucide-react";
import { dosisEquivalente, volumenAcumuladoUl } from "@/lib/dosificacion/calculo";
import { CHECKS_PREPARACION, PANTALLAS_DOSIFICACION, SUBFASE_PENDIENTE } from "@/lib/dosificacion/textos";
import type { FichaDosificacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora, textoHora } from "@/lib/maceracion/tiempo";
import { formatear } from "@/lib/recepcion/validacion";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";

/**
 * Pantallas que llegan en las sub-fases 3b–3d. Se ven en la barra de progreso y,
 * si la operación tiene esos datos (DEMO), se muestran de solo lectura. Una
 * operación nueva no avanza más allá de una pantalla pendiente.
 */
export function PantallaProximamente({ f, n, noAplica }: { f: FichaDosificacion; n: number; noAplica: boolean }) {
  const nombre = PANTALLAS_DOSIFICACION[n - 1];
  const subfase = SUBFASE_PENDIENTE[n];
  return (
    <SectionCard title={nombre} subtitle={noAplica ? "No aplica en esta ruta" : `Pantalla en construcción · llega en la sub-fase ${subfase}`} icon={Construction}>
      <div className="flex flex-col gap-4">
        {noAplica ? (
          <Aviso tono="info" titulo="No aplica">
            La decisión de Enología fue «Sin corrección de acidez»: ensayo, preparación e incorporación quedan como No aplica, sin datos inventados.
          </Aviso>
        ) : (
          <Aviso tono="info" titulo={`Próximamente (sub-fase ${subfase})`}>
            {tieneDatos(f, n)
              ? "Los datos de esta pantalla vienen de la demostración y se muestran de solo lectura."
              : "Una operación nueva continúa desde aquí cuando esta pantalla esté construida."}
          </Aviso>
        )}
        {!noAplica && <Contenido f={f} n={n} />}
      </div>
    </SectionCard>
  );
}

export function tieneDatos(f: FichaDosificacion, n: number): boolean {
  if (n === 2) return !!f.preparacion.confirmadoPor;
  if (n === 3) return f.muestreo.muestras.length > 0;
  if (n === 6) return !!f.solucion;
  if (n === 7) return !!f.ensayo;
  return false;
}

function Contenido({ f, n }: { f: FichaDosificacion; n: number }) {
  if (n === 2 && f.preparacion.confirmadoPor)
    return (
      <div className="flex flex-col gap-2">
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
          {CHECKS_PREPARACION.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm text-slate-700">
              {f.preparacion.checks[c.id] ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-slate-300 shrink-0" />}
              {c.texto}
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">
          Confirmó {f.preparacion.confirmadoPor.por.nombre} ({f.preparacion.confirmadoPor.por.rol}) · {textoFechaHora(localDeISO(f.preparacion.confirmadoPor.fecha))}
        </p>
      </div>
    );
  if (n === 3 && f.muestreo.muestras.length)
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-slate-700">
          Vía: <strong className="text-marine">{f.muestreo.via === "alturas" ? "Por alturas" : "Por válvula"}</strong>
        </p>
        <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
          {f.muestreo.muestras.map((m) => (
            <li key={m.id} className="px-3 py-2 text-sm flex flex-wrap gap-x-3">
              <span className="font-mono font-bold text-marine">{m.codigo}</span>
              <span>{m.punto}</span>
              {m.profundidad && <span className="text-slate-600">{m.profundidad}</span>}
              <span>{m.cantidadMl} mL</span>
              <span className="text-slate-500">
                {textoFechaHora(m.fecha)} · {m.responsable}
              </span>
            </li>
          ))}
        </ul>
        {f.muestreo.entrega && (
          <p className="text-xs text-slate-500">
            Laboratorio recibió: {f.muestreo.entrega.por.nombre} · {textoFechaHora(localDeISO(f.muestreo.entrega.fecha))} · {f.muestreo.entrega.condicion}
          </p>
        )}
      </div>
    );
  if (n === 6 && f.solucion)
    return (
      <Grilla>
        <Caja etiqueta="Protocolo">50 g de ácido llevados a 100 mL finales (50 % m/v) · uso de laboratorio</Caja>
        <Caja etiqueta="Lote del producto">{f.solucion.loteProducto}</Caja>
        <Caja etiqueta="Identificación de la solución">{f.solucion.identificacion}</Caja>
        <Caja etiqueta="Responsable y vigencia">
          {f.solucion.responsable} · {f.solucion.vigencia}
        </Caja>
      </Grilla>
    );
  if (n === 7 && f.ensayo)
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-slate-700">Muestra de trabajo de 50 mL · solución 50 % m/v · incrementos de 25 µL = 0,25 g/L (equivalencias del ensayo, no dosis autorizadas).</p>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2">Adición acumulada</th>
                <th className="px-3 py-2">Dosis equivalente</th>
                <th className="px-3 py-2">pH medido</th>
                <th className="px-3 py-2">Hora</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {f.ensayo.filas.map((r) => (
                <tr key={r.n}>
                  <td className="px-3 py-1.5">{r.n === 0 ? "Sin adición (0 µL)" : `${volumenAcumuladoUl(r.n)} µL`}</td>
                  <td className="px-3 py-1.5">{formatear(dosisEquivalente(r.n), 2, 2)} g/L</td>
                  <td className="px-3 py-1.5 font-bold text-marine">{r.ph}</td>
                  <td className="px-3 py-1.5 text-slate-500">{textoHora(r.hora)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {f.ensayo.motivoFin && <p className="text-xs text-slate-500">Fin del ensayo: {f.ensayo.motivoFin}</p>}
      </div>
    );
  return null;
}
