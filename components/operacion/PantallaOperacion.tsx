"use client";

import React, { useState } from "react";
import { Eye, Save, X } from "lucide-react";
import { fechaHora } from "@/components/lote/InformeLote";

/**
 * Estructura común de las pantallas de Maceración, Dosificación y Trasiego:
 * - arriba: tanque, código de operación, etapa, progreso y «Ver resumen»;
 * - abajo: Anterior · Guardar avance · Siguiente, y la lista de lo que falta.
 * Las pantallas que no corresponden a la ruta se marcan «No aplica».
 */
export function PantallaOperacion({
  tanque,
  codigo,
  etapa,
  pantallas,
  actual,
  noAplica = [],
  resumen,
  onIr,
  onAnterior,
  onGuardar,
  onSiguiente,
  siguienteDeshabilitado = false,
  etiquetaSiguiente = "Siguiente",
  faltantes = [],
  guardadoEn,
  children,
}: {
  tanque: string;
  codigo: string;
  etapa: string;
  /** Nombres de las pantallas, en orden (la 1 es la primera). */
  pantallas: readonly string[];
  actual: number;
  /** Pantallas (número) omitidas por la ruta. */
  noAplica?: number[];
  resumen: React.ReactNode;
  /** Saltar a una pantalla ya visitada. */
  onIr?: (n: number) => void;
  onAnterior?: () => void;
  onGuardar: () => void;
  onSiguiente?: () => void;
  siguienteDeshabilitado?: boolean;
  etiquetaSiguiente?: string;
  /** Lo que falta para avanzar (se puede guardar igual). */
  faltantes?: string[];
  /** ISO del último guardado. */
  guardadoEn?: string;
  children: React.ReactNode;
}) {
  const [verResumen, setVerResumen] = useState(false);
  const total = pantallas.length;
  return (
    <div className="flex flex-col gap-5">
      {/* Arriba */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
          <Dato etiqueta="Tanque" valor={tanque || "—"} />
          <Dato etiqueta="Operación" valor={codigo} mono />
          <Dato etiqueta="Etapa" valor={etapa} />
          <button
            type="button"
            onClick={() => setVerResumen(true)}
            className="ml-auto inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold text-marine hover:bg-slate-50"
          >
            <Eye className="w-4 h-4" /> Ver resumen
          </button>
        </div>
        <div>
          <p className="text-xs font-bold text-marine mb-1.5">
            Pantalla {actual}/{total} · {pantallas[actual - 1]}
          </p>
          <ol className="flex gap-1" aria-label="Progreso">
            {pantallas.map((p, i) => {
              const n = i + 1;
              const na = noAplica.includes(n);
              const cls = na ? "bg-slate-200 bg-[repeating-linear-gradient(45deg,transparent,transparent_3px,#fff_3px,#fff_6px)]" : n < actual ? "bg-emerald-500" : n === actual ? "bg-marine" : "bg-slate-200";
              return (
                <li key={p} className="flex-1">
                  <button
                    type="button"
                    disabled={!onIr || na}
                    onClick={() => onIr?.(n)}
                    title={`${n}. ${p}${na ? " · No aplica" : ""}`}
                    aria-label={`${n}. ${p}${na ? ", no aplica" : ""}`}
                    className={`block w-full h-2 rounded-full ${cls} disabled:cursor-default`}
                  />
                </li>
              );
            })}
          </ol>
          {noAplica.length > 0 && <p className="mt-1 text-[11px] font-medium text-slate-500">No aplica en esta ruta: {noAplica.map((n) => pantallas[n - 1]).join(", ")}</p>}
        </div>
      </div>

      {children}

      {/* Abajo */}
      <div className="flex flex-col gap-3">
        {faltantes.length > 0 && (
          <ul className="flex flex-col gap-1 p-3 rounded-xl bg-slate-100 border border-slate-200" aria-label="Lo que falta">
            {faltantes.map((f) => (
              <li key={f} className="flex items-start gap-2 text-xs font-medium text-slate-600">
                <span className="mt-1.5 w-1 h-1 rounded-full bg-slate-400 flex-shrink-0" />
                {f}
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-3 gap-2 items-center">
          <div>
            {onAnterior && (
              <button type="button" onClick={onAnterior} className="w-full sm:w-auto px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Anterior
              </button>
            )}
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <button type="button" onClick={onGuardar} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-marine/30 bg-white text-sm font-bold text-marine hover:bg-slate-50">
              <Save className="w-4 h-4" /> <span className="hidden sm:inline">Guardar avance</span>
              <span className="sm:hidden">Guardar</span>
            </button>
          </div>
          <div className="flex justify-end">
            {onSiguiente && (
              <button
                type="button"
                onClick={onSiguiente}
                disabled={siguienteDeshabilitado}
                className="w-full sm:w-auto px-4 py-3 rounded-xl text-sm font-bold bg-marine text-white border border-marine-dark hover:bg-marine-light disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed"
              >
                {etiquetaSiguiente}
              </button>
            )}
          </div>
        </div>
        {guardadoEn && <p className="text-center text-[11px] text-slate-400">Guardado {fechaHora(guardadoEn)}</p>}
      </div>

      {verResumen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-marine-dark/50 backdrop-blur-sm sm:p-4" onClick={() => setVerResumen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resumen de la operación"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-base font-black text-marine">Resumen · {codigo}</h2>
              <button type="button" onClick={() => setVerResumen(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-white" aria-label="Cerrar">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5">{resumen}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function Dato({ etiqueta, valor, mono }: { etiqueta: string; valor: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{etiqueta}</p>
      <p className={`text-sm font-bold text-marine truncate ${mono ? "font-mono" : ""}`}>{valor}</p>
    </div>
  );
}
