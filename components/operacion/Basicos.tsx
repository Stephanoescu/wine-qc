"use client";

import React, { useState } from "react";
import { BookOpen, ChevronDown, Download, ListX } from "lucide-react";
import type { Adjunto } from "@/lib/catalogos/tipos";
import { descargarCSV, type ColumnaCSV } from "@/lib/operacion/csv";
import { FotosCampo } from "@/components/lote/FotosCampo";
import { Aviso, SiNo, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { AdjuntosCampo } from "./AdjuntosCampo";

/** «Ver cómo hacerlo»: despliega el texto del procedimiento de esa actividad. */
export function VerComoHacerlo({ titulo = "Ver cómo hacerlo", children }: { titulo?: string; children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((x) => !x)}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm font-bold text-marine hover:bg-slate-50 rounded-xl"
      >
        <BookOpen className="w-4 h-4 text-gold-dark" />
        <span className="flex-1 text-left">{titulo}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && <div className="px-4 pb-3 text-sm font-medium text-slate-700 leading-relaxed flex flex-col gap-2">{children}</div>}
    </div>
  );
}

/** Pantalla omitida según la ruta: se informa como «No aplica» (nunca con ceros). */
export function NoAplica({ motivo }: { motivo: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
      <ListX className="w-5 h-5 text-slate-500 shrink-0" />
      <div>
        <p className="text-sm font-black text-slate-600 uppercase tracking-wider">No aplica</p>
        <p className="text-sm font-medium text-slate-600">{motivo}</p>
      </div>
    </div>
  );
}

export interface ValorObservacion {
  hay: boolean | null;
  comentario: string;
  fotoIds: string[];
  adjuntos: Adjunto[];
}

export const OBSERVACION_VACIA: ValorObservacion = { hay: null, comentario: "", fotoIds: [], adjuntos: [] };

/** ¿Hay observación? Sí abre comentario, «Tomar foto» y «Adjuntar evidencia». */
export function ObservacionSiNo({
  pregunta,
  valor,
  onCambiar,
  nombre,
}: {
  pregunta: string;
  valor: ValorObservacion;
  onCambiar: (v: ValorObservacion) => void;
  /** Para los textos de accesibilidad de las fotos. */
  nombre: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <SiNo pregunta={pregunta} value={valor.hay} onChange={(hay) => onCambiar({ ...valor, hay })} />
      {valor.hay && (
        <div className="flex flex-col gap-3 pl-3 border-l-2 border-amber-300">
          <textarea
            rows={2}
            value={valor.comentario}
            onChange={(e) => onCambiar({ ...valor, comentario: e.target.value })}
            placeholder="Describa lo observado"
            aria-label="Comentario de la observación"
            className={`${inputBaseClasses} resize-y`}
          />
          <FotosCampo
            nombre={nombre}
            etiqueta="Tomar foto"
            fotoIds={valor.fotoIds}
            onAgregar={(ids) => onCambiar({ ...valor, fotoIds: [...valor.fotoIds, ...ids] })}
            onQuitar={(id) => onCambiar({ ...valor, fotoIds: valor.fotoIds.filter((x) => x !== id) })}
          />
          <AdjuntosCampo adjuntos={valor.adjuntos} onCambiar={(adjuntos) => onCambiar({ ...valor, adjuntos })} />
          {!valor.comentario.trim() && <p className="text-xs font-medium text-amber-900">Falta el comentario de la observación.</p>}
        </div>
      )}
    </div>
  );
}

/** Faltante de la observación (para la lista de lo que falta). */
export function faltaObservacion(v: ValorObservacion, nombre: string): string | null {
  if (v.hay === null) return `Indique si hay observación en «${nombre}»`;
  if (v.hay && !v.comentario.trim()) return `Describa la observación en «${nombre}»`;
  return null;
}

/** «Parámetros por completar» con «Ver pendientes». */
export function AvisoParametrosPorCompletar({ faltantes, accion }: { faltantes: string[]; accion: string }) {
  const [ver, setVer] = useState(false);
  if (faltantes.length === 0) return null;
  return (
    <Aviso tono="alerta" titulo="Parámetros por completar">
      <div className="flex flex-col gap-2">
        <span>{accion} queda bloqueado hasta que el perfil aprobado tenga todos sus parámetros.</span>
        <button type="button" onClick={() => setVer((x) => !x)} className="self-start text-sm font-bold underline">
          {ver ? "Ocultar pendientes" : "Ver pendientes"}
        </button>
        {ver && (
          <ul className="list-disc pl-5">
            {faltantes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </div>
    </Aviso>
  );
}

/** Botón de exportación CSV. */
export function BotonCSV<T>({ nombre, columnas, filas, etiqueta = "Exportar CSV" }: { nombre: string; columnas: ColumnaCSV<T>[]; filas: T[]; etiqueta?: string }) {
  return (
    <button
      type="button"
      disabled={filas.length === 0}
      onClick={() => descargarCSV(nombre, columnas, filas)}
      className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50 disabled:opacity-50"
    >
      <Download className="w-4 h-4" /> {etiqueta}
    </button>
  );
}
