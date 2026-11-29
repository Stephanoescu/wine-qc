"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import type { Enmienda } from "@/lib/operacion/enmiendas";
import { fechaHora } from "@/components/lote/InformeLote";
import { FotosCampo } from "@/components/lote/FotosCampo";
import { FormField, inputBaseClasses } from "@/components/recepcion/WizardUI";

/**
 * Corregir un dato guardado: muestra el valor anterior, pide el nuevo (`editor`),
 * el motivo y evidencia opcional. Quien llama aplica `aplicarEnmienda`.
 */
export function DialogoEnmienda({
  campo,
  valorAnterior,
  editor,
  puedeConfirmar,
  onConfirmar,
  onCancelar,
}: {
  campo: string;
  valorAnterior: string;
  editor: React.ReactNode;
  puedeConfirmar: boolean;
  onConfirmar: (d: { motivo: string; evidencia: string[] }) => void;
  onCancelar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [evidencia, setEvidencia] = useState<string[]>([]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-marine-dark/50 backdrop-blur-sm sm:p-4" onClick={onCancelar}>
      <div role="dialog" aria-modal="true" aria-label={`Corregir ${campo}`} onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50">
          <h2 className="text-base font-black text-marine">Corregir «{campo}»</h2>
          <button type="button" onClick={onCancelar} className="p-1.5 rounded-lg text-slate-500 hover:bg-white" aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <p className="text-sm font-medium text-slate-700">
            Valor guardado: <strong>{valorAnterior}</strong> (se conserva en el historial de correcciones)
          </p>
          {editor}
          <FormField label="Motivo de la corrección" required>
            <textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={`${inputBaseClasses} resize-y`} />
          </FormField>
          <FotosCampo nombre="la corrección" etiqueta="Evidencia (opcional)" fotoIds={evidencia} onAgregar={(ids) => setEvidencia((x) => [...x, ...ids])} onQuitar={(id) => setEvidencia((x) => x.filter((y) => y !== id))} />
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <button type="button" onClick={onCancelar} className="px-5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
              Cancelar
            </button>
            <button
              type="button"
              disabled={!puedeConfirmar || !motivo.trim()}
              onClick={() => onConfirmar({ motivo, evidencia })}
              className="px-5 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              Guardar corrección
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Historial de correcciones (anterior → nuevo, motivo, autor y fecha). */
export function HistorialEnmiendas({ enmiendas }: { enmiendas: Enmienda[] }) {
  if (enmiendas.length === 0) return <p className="text-sm font-medium text-slate-500">Sin correcciones.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
            <th className="px-3 py-2">Campo</th>
            <th className="px-3 py-2">Anterior</th>
            <th className="px-3 py-2">Nuevo</th>
            <th className="px-3 py-2">Motivo</th>
            <th className="px-3 py-2">Quién y cuándo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {enmiendas.map((e, i) => (
            <tr key={i}>
              <td className="px-3 py-2 font-bold text-marine">{e.campo}</td>
              <td className="px-3 py-2 text-slate-500 line-through decoration-slate-300">{e.anterior}</td>
              <td className="px-3 py-2 font-medium">{e.nuevo}</td>
              <td className="px-3 py-2">{e.motivo}</td>
              <td className="px-3 py-2 text-slate-600">
                {e.por.nombre} ({e.por.rol || "sin rol"}) · {fechaHora(e.fecha)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
