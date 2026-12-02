"use client";
// ============================================================
// Datos de solo lectura con el aspecto del boceto (etiqueta en negrita
// y el valor en un recuadro), rejilla de dos columnas y campo de fecha y
// hora real. Comunes a Maceración, Dosificación y Trasiego.
// ============================================================
import React from "react";
import { ahoraLocal, textoFechaHora, type FechaHora } from "@/lib/maceracion/tiempo";
import { inputBaseClasses } from "@/components/recepcion/WizardUI";

/** Fecha y hora local de la bodega a partir de un ISO guardado. */
export function localDeISO(iso: string): FechaHora {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : ahoraLocal(d);
}

/** Campo de solo lectura con aspecto de dato registrado (como en el boceto). */
export function Caja({
  etiqueta,
  children,
  auto = false,
  tono = "normal",
  span = false,
}: {
  etiqueta: string;
  children: React.ReactNode;
  /** «Automático»: calculado por la web. */
  auto?: boolean;
  tono?: "normal" | "ok" | "alerta" | "error";
  span?: boolean;
}) {
  const cls = {
    normal: "border-slate-300 bg-white text-marine",
    ok: "border-emerald-300 bg-emerald-50 text-emerald-900",
    alerta: "border-amber-300 bg-amber-50 text-amber-900",
    error: "border-red-300 bg-red-50 text-red-800",
  }[tono];
  return (
    <div className={`flex flex-col gap-1 min-w-0 ${span ? "sm:col-span-2" : ""}`}>
      <p className="text-sm font-bold text-marine">{etiqueta}</p>
      <div className={`px-4 py-2.5 rounded-xl border text-[15px] font-semibold break-words ${auto && tono === "normal" ? "bg-slate-50 border-slate-200 text-marine" : cls}`}>
        {auto && <span className="font-medium text-slate-500">Automático · </span>}
        {children}
      </div>
    </div>
  );
}

/** Rejilla de dos columnas del boceto (una en el celular). */
export function Grilla({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">{children}</div>;
}

/** Fecha y hora real («AAAA-MM-DDTHH:MM»), con la lectura en formato local debajo. */
export function CampoFechaHora({
  valor,
  onCambiar,
  etiqueta,
  requerido = false,
  ayuda,
  ahora,
}: {
  valor: FechaHora;
  onCambiar: (v: FechaHora) => void;
  etiqueta: string;
  requerido?: boolean;
  ayuda?: string;
  /** Si se pasa, ofrece «Ahora». */
  ahora?: FechaHora;
}) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-sm font-bold text-marine">
        {etiqueta}
        {requerido && <span className="text-red-600"> *</span>}
      </span>
      <div className="flex gap-2">
        <input type="datetime-local" aria-label={etiqueta} value={valor} onChange={(e) => onCambiar(e.target.value)} className={`${inputBaseClasses} py-2! min-w-0`} />
        {ahora && (
          <button type="button" onClick={() => onCambiar(ahora)} className="shrink-0 px-3 rounded-lg border border-slate-300 text-xs font-bold text-marine hover:bg-slate-50">
            Ahora
          </button>
        )}
      </div>
      <span className="text-xs text-slate-500">{valor ? textoFechaHora(valor) : ayuda ?? "Fecha y hora real de la bodega"}</span>
    </label>
  );
}
