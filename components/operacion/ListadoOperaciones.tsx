"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Search } from "lucide-react";
import { filtrarOperaciones, type OperacionListable } from "@/lib/operacion/listado";
import { fechaHora } from "@/components/lote/InformeLote";

/**
 * Listado de un módulo: buscador por lote o ID, filtro por estado, «Nuevo» y
 * «Abrir / continuar». El módulo decide, al crear, si continúa una ficha
 * abierta de la misma operación (`operacionAbierta`).
 */
export function ListadoOperaciones<T extends OperacionListable>({
  operaciones,
  estados,
  nombreEstado,
  hrefDe,
  onNuevo,
  etiquetaNuevo = "Nuevo",
  vacio = "Aún no hay operaciones.",
  detalle,
}: {
  operaciones: T[];
  estados: readonly string[];
  nombreEstado: (e: string) => string;
  hrefDe: (o: T) => string;
  onNuevo: () => void;
  etiquetaNuevo?: string;
  vacio?: string;
  /** Detalle de cada fila (por defecto: lotes, estado y fecha). */
  detalle?: (o: T) => React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<string>("todos");
  const visibles = filtrarOperaciones(operaciones, q, estado);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <label className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white">
          <Search className="w-4 h-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por lote o ID" aria-label="Buscar por lote o ID" className="flex-1 bg-transparent text-sm outline-none" />
        </label>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-marine">
          <option value="todos">Todos los estados</option>
          {estados.map((e) => (
            <option key={e} value={e}>
              {nombreEstado(e)}
            </option>
          ))}
        </select>
        <button type="button" onClick={onNuevo} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-marine text-white text-sm font-bold">
          <Plus className="w-4 h-4" /> {etiquetaNuevo}
        </button>
      </div>
      {visibles.length === 0 ? (
        <p className="text-sm font-medium text-slate-500 text-center py-8">{operaciones.length === 0 ? vacio : "Sin resultados."}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {visibles.map((o) => (
            <li key={o.id}>
              <Link href={hrefDe(o)} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm font-bold text-marine truncate">{o.codigo}</p>
                  {detalle ? (
                    <div className="text-xs text-slate-500">{detalle(o)}</div>
                  ) : (
                    <p className="text-xs text-slate-500 truncate">
                      {o.lotes.join(", ") || "Sin lote"} · {nombreEstado(o.estado)} · {fechaHora(o.updatedAt)}
                    </p>
                  )}
                </div>
                <span className="text-xs font-bold text-gold-dark">{o.abierta ? "Continuar" : "Abrir"}</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
