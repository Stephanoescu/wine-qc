"use client";

import React, { useRef, useState } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import type { Adjunto } from "@/lib/catalogos/tipos";
import { nuevoId } from "@/lib/recepcion/borrador";
import { comprimirImagen, guardarFoto, obtenerFoto } from "@/lib/recepcion/fotos";

export const MAX_BYTES_ADJUNTO = 2 * 1024 * 1024;

/** «Adjuntar evidencia»: imágenes (se comprimen) o PDF de hasta 2 MB, guardados en este navegador. */
export function AdjuntosCampo({
  adjuntos,
  onCambiar,
  etiqueta = "Adjuntar evidencia",
  deshabilitado = false,
}: {
  adjuntos: Adjunto[];
  onCambiar: (a: Adjunto[]) => void;
  etiqueta?: string;
  deshabilitado?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = "";
    setError(null);
    setCargando(true);
    const nuevos: Adjunto[] = [];
    try {
      for (const f of archivos) {
        const esImagen = f.type.startsWith("image/");
        if (!esImagen && f.type !== "application/pdf") {
          setError(`«${f.name}»: solo imágenes o PDF.`);
          continue;
        }
        const blob = esImagen ? await comprimirImagen(f) : f;
        if (blob.size > MAX_BYTES_ADJUNTO) {
          setError(`«${f.name}» supera 2 MB.`);
          continue;
        }
        const id = await guardarFoto(blob, nuevoId());
        nuevos.push({ id, nombre: f.name, tipo: esImagen ? "image/jpeg" : "application/pdf", bytes: blob.size });
      }
      if (nuevos.length) onCambiar([...adjuntos, ...nuevos]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el archivo.");
    } finally {
      setCargando(false);
    }
  }

  async function abrir(a: Adjunto) {
    const blob = await obtenerFoto(a.id);
    if (!blob) return setError(`«${a.nombre}» no está en este navegador.`);
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div className="flex flex-col gap-2">
      {adjuntos.length > 0 && (
        <ul className="flex flex-col gap-1">
          {adjuntos.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <FileText className="w-4 h-4 text-slate-500 shrink-0" />
              <button type="button" onClick={() => void abrir(a)} className="flex-1 min-w-0 text-left font-medium text-marine truncate hover:underline">
                {a.nombre}
              </button>
              <span className="text-[11px] text-slate-400">{Math.ceil(a.bytes / 1024)} KB</span>
              {!deshabilitado && (
                <button type="button" onClick={() => onCambiar(adjuntos.filter((x) => x.id !== a.id))} className="p-1 text-slate-400 hover:text-red-600" aria-label={`Quitar ${a.nombre}`}>
                  <X className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!deshabilitado && (
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          disabled={cargando}
          className="self-start inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50 disabled:opacity-50"
        >
          {cargando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
          {etiqueta}
        </button>
      )}
      <input ref={entrada} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={alElegir} />
      {error && <p className="text-xs font-bold text-red-700">{error}</p>}
    </div>
  );
}
