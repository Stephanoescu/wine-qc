"use client";
// ============================================================
// Carta de control (I o MR) en SVG propio. Una sola serie: sin leyenda
// (el título la nombra). Línea de 2 px, marcadores de 8 px con anillo
// de 2 px del color de fondo, líneas de límites finas y sólidas.
// La línea no une datos separados por faltantes o excluidos.
// Señal = estado crítico, siempre con etiqueta (no solo color).
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { formatear } from "@/lib/recepcion/validacion";

export interface PuntoCarta {
  /** Código del lote (para el tooltip). */
  codigo: string;
  detalle: string;
  /** null = sin dato (hueco). */
  valor: number | null;
  /** false = excluido (se dibuja hueco y gris, sin unir). */
  incluido: boolean;
  senal: boolean;
  posterior: boolean;
}

/** Ancho inicial; luego se mide el contenedor (el texto queda a su tamaño real en el celular). */
const ANCHO_INICIAL = 640;
const H = 250;
const M = { izq: 84, der: 14, arr: 18, aba: 34 };

export function CartaControl({
  titulo,
  subtitulo,
  puntos,
  limites,
  unidad,
  decimales = 1,
  corte,
}: {
  titulo: string;
  subtitulo: string;
  puntos: PuntoCarta[];
  limites: { lc: number; lsc: number; lic: number } | null;
  unidad: string;
  decimales?: number;
  /** Índice del primer punto posterior a la versión fija (separador). */
  corte?: number | null;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(ANCHO_INICIAL);
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const vals = puntos.filter((p) => p.valor !== null).map((p) => p.valor!);
  const conDatos = vals.length > 0;
  const dom = [...vals, ...(limites ? [limites.lsc, limites.lic, limites.lc] : [])];
  let min = conDatos || limites ? Math.min(...dom) : 0;
  let max = conDatos || limites ? Math.max(...dom) : 1;
  if (max === min) {
    max += 1;
    min -= 1;
  }
  const pad = (max - min) * 0.12;
  min -= pad;
  max += pad;
  const n = Math.max(puntos.length, 1);
  const x = (i: number) => M.izq + (n === 1 ? (W - M.izq - M.der) / 2 : (i * (W - M.izq - M.der)) / (n - 1));
  const y = (v: number) => M.arr + ((max - v) * (H - M.arr - M.aba)) / (max - min);
  const f = (v: number) => formatear(v, decimales, decimales);

  // Tramos: solo entre puntos incluidos consecutivos.
  const tramos: string[] = [];
  let actual: string[] = [];
  puntos.forEach((p, i) => {
    if (p.incluido && p.valor !== null) actual.push(`${x(i)},${y(p.valor)}`);
    else {
      if (actual.length > 1) tramos.push(actual.join(" "));
      actual = [];
    }
  });
  if (actual.length > 1) tramos.push(actual.join(" "));

  const h = hover !== null ? puntos[hover] : null;
  const etiquetaIdx = (i: number) => n <= (W - M.izq - M.der) / 22 || i === 0 || i === n - 1 || (i + 1) % 5 === 0;

  return (
    <figure className="relative rounded-xl border border-slate-200 bg-white p-3 sm:p-4 min-w-0">
      <figcaption className="mb-1">
        <p className="text-sm font-bold text-marine">{titulo}</p>
        <p className="text-xs font-medium text-slate-500">{subtitulo}</p>
      </figcaption>
      <div ref={caja} className="w-full">
      {!conDatos ? (
        <div className="h-40 flex items-center justify-center rounded-lg bg-slate-50 text-sm font-bold text-slate-500">Sin datos</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`${titulo}: ${vals.length} valores${limites ? `; LC ${f(limites.lc)}, LSC ${f(limites.lsc)}, LIC ${f(limites.lic)} ${unidad}` : "; sin límites"}`} onMouseLeave={() => setHover(null)}>
          {limites &&
            (
              [
                ["LSC", limites.lsc],
                ["LC", limites.lc],
                ["LIC", limites.lic],
              ] as const
            ).map(([k, v]) => (
              <g key={k}>
                <line x1={M.izq} x2={W - M.der} y1={y(v)} y2={y(v)} className={k === "LC" ? "stroke-slate-400" : "stroke-slate-300"} strokeWidth={1} />
                <text x={M.izq - 6} y={y(v) + 4} textAnchor="end" className="fill-slate-600 text-[11px] tabular-nums">
                  <tspan className="font-bold">{k}</tspan> {f(v)}
                </text>
              </g>
            ))}
          {corte !== null && corte !== undefined && corte > 0 && corte < n && (
            <g>
              <line x1={(x(corte - 1) + x(corte)) / 2} x2={(x(corte - 1) + x(corte)) / 2} y1={M.arr} y2={H - M.aba} className="stroke-slate-300" strokeWidth={1} />
              {(x(corte - 1) + x(corte)) / 2 > W / 2 ? (
                <text x={(x(corte - 1) + x(corte)) / 2 - 4} y={M.arr - 5} textAnchor="end" className="fill-slate-500 text-[10px]">
                  ← base de los límites fijos · posteriores →
                </text>
              ) : (
                <text x={(x(corte - 1) + x(corte)) / 2 + 4} y={M.arr - 5} className="fill-slate-500 text-[10px]">
                  posteriores →
                </text>
              )}
            </g>
          )}
          {tramos.map((t, i) => (
            <polyline key={i} points={t} fill="none" className="stroke-marine" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {puntos.map((p, i) =>
            p.valor === null ? (
              <text key={i} x={x(i)} y={H - M.aba - 4} textAnchor="middle" className="fill-slate-400 text-[11px] font-bold">
                ×
              </text>
            ) : (
              <g key={i}>
                <circle cx={x(i)} cy={y(p.valor)} r={p.senal ? 5.5 : 4} strokeWidth={2} className={p.senal ? "fill-red-600 stroke-white" : p.incluido ? "fill-marine stroke-white" : "fill-white stroke-slate-400"} />
                {p.senal && (
                  <text x={x(i)} y={y(p.valor) - 9} textAnchor="middle" className="fill-red-700 text-[10px] font-black">
                    Señal
                  </text>
                )}
              </g>
            ),
          )}
          {puntos.map((p, i) => (
            <text key={`e${i}`} x={x(i)} y={H - 12} textAnchor="middle" className="fill-slate-500 text-[10px] tabular-nums">
              {etiquetaIdx(i) ? i + 1 : ""}
            </text>
          ))}
          {/* Zonas de contacto (más grandes que el punto) */}
          {puntos.map((p, i) => (
            <rect
              key={`h${i}`}
              x={x(i) - (W - M.izq - M.der) / (2 * n)}
              y={M.arr}
              width={(W - M.izq - M.der) / n}
              height={H - M.arr - M.aba}
              fill="transparent"
              className="outline-none"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => setHover(i)}
              tabIndex={-1}
            />
          ))}
          {hover !== null && h && <line x1={x(hover)} x2={x(hover)} y1={M.arr} y2={H - M.aba} className="stroke-slate-300 pointer-events-none" strokeWidth={1} />}
        </svg>
      )}
      </div>
      {conDatos && <p className="text-[11px] text-slate-500">Orden de lotes por inicio{puntos.some((p) => p.valor === null) ? " · × = sin dato (la línea no lo atraviesa)" : ""}</p>}
      {h && hover !== null && (
        <div className="pointer-events-none absolute z-10 max-w-[15rem] rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg text-xs" style={x(hover) > W / 2 ? { right: `${Math.max(2, ((W - x(hover)) / W) * 100 + 3)}%`, top: 56 } : { left: `${Math.max(2, (x(hover) / W) * 100 + 3)}%`, top: 56 }}>
          <p className="font-black text-marine">
            {hover + 1}. {h.codigo}
          </p>
          <p className="font-bold text-slate-700 tabular-nums">{h.valor === null ? "Sin dato" : `${f(h.valor)} ${unidad}`}</p>
          <p className="text-slate-500">{h.detalle}</p>
          {h.senal && <p className="font-bold text-red-700">Señal: fuera de límite</p>}
          {h.posterior && <p className="text-slate-500">Posterior a los límites fijos</p>}
        </div>
      )}
    </figure>
  );
}
