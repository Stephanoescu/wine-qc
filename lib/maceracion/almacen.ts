// ============================================================
// Almacén de fichas de maceración (navegador).
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import type { Maceracion } from "./tipos";
import { normalizarMaceracion } from "./vacios";

export const CLAVE_MACERACIONES = "wine_qc_maceraciones";

export function getMaceraciones(): Maceracion[] {
  return (leerLista(CLAVE_MACERACIONES, tieneId) as Maceracion[]).map(normalizarMaceracion).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getMaceracion(id: string): Maceracion | null {
  return getMaceraciones().find((m) => m.id === id) ?? null;
}

/** MAC-0001, MAC-0002… (correlativo). */
export function siguienteCodigoMaceracion(todas: Maceracion[] = getMaceraciones()): string {
  const n = Math.max(0, ...todas.map((m) => Number(/^MAC-(\d+)$/.exec(m.codigo)?.[1] ?? 0))) + 1;
  return `MAC-${String(n).padStart(4, "0")}`;
}

/** Ficha abierta (no cancelada ni en evaluación) del mismo lote, para continuarla en lugar de duplicarla. */
export function fichaAbiertaDelLote(loteId: string, exceptoId?: string, todas: Maceracion[] = getMaceraciones()): Maceracion | null {
  return todas.find((m) => m.id !== exceptoId && m.identificacion.loteId === loteId && m.estado !== "cancelada" && m.estado !== "evaluacion") ?? null;
}

/** Guarda la ficha; al primer guardado le asigna su código. No permite dos fichas abiertas del mismo lote. */
export function guardarMaceracion(m: Maceracion, ahora: string): Resultado & { maceracion?: Maceracion } {
  const todas = getMaceraciones();
  const abierta = m.identificacion.loteId ? fichaAbiertaDelLote(m.identificacion.loteId, m.id, todas) : null;
  if (abierta && m.estado !== "cancelada") return { ok: false, error: `El lote ${m.identificacion.codigoLote} ya tiene la ficha abierta ${abierta.codigo}: continúe esa ficha.` };
  const existe = todas.some((x) => x.id === m.id);
  const final: Maceracion = { ...m, codigo: m.codigo || siguienteCodigoMaceracion(todas), creadoEn: m.creadoEn || ahora, updatedAt: ahora };
  const r = escribirLista(CLAVE_MACERACIONES, existe ? todas.map((x) => (x.id === m.id ? final : x)) : [...todas, final]);
  return r.ok ? { ok: true, maceracion: final } : r;
}

export function reemplazarMaceraciones(l: Maceracion[]): Resultado {
  return escribirLista(CLAVE_MACERACIONES, l);
}

/** Referencias de orden ya usadas (para el selector). */
export function ordenesUsadas(todas: Maceracion[] = getMaceraciones()): { orden: string; productoId: string }[] {
  const vistas = new Map<string, string>();
  for (const m of [...todas].reverse()) {
    const o = m.identificacion.orden.trim();
    if (o) vistas.set(o, m.identificacion.productoId);
  }
  return [...vistas.entries()].map(([orden, productoId]) => ({ orden, productoId }));
}
