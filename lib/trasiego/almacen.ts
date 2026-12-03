// ============================================================
// Almacén de fichas de Trasiego (navegador).
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { normalizarPreparacion } from "./preparacion";
import type { FichaTrasiego } from "./tipos";

export const CLAVE_TRASIEGOS = "wine_qc_trasiegos";

export function getTrasiegos(): FichaTrasiego[] {
  return (leerLista(CLAVE_TRASIEGOS, tieneId) as FichaTrasiego[]).map(normalizarPreparacion).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getTrasiego(id: string): FichaTrasiego | null {
  return getTrasiegos().find((f) => f.id === id) ?? null;
}

/** TRA-0001, TRA-0002… */
export function siguienteCodigoTrasiego(todas: FichaTrasiego[] = getTrasiegos()): string {
  const n = Math.max(0, ...todas.map((f) => Number(/^TRA-(\d+)$/.exec(f.codigo)?.[1] ?? 0))) + 1;
  return `TRA-${String(n).padStart(4, "0")}`;
}

const cerrada = (f: FichaTrasiego) => f.estado === "cerrada" || f.estado === "no_ejecutado";

/** Ficha abierta de la misma transferencia (mismo lote, origen y receptor), para continuarla. */
export function fichaAbiertaMismaTransferencia(f: Pick<FichaTrasiego, "id" | "identificacion" | "tanques">, todas: FichaTrasiego[] = getTrasiegos()): FichaTrasiego | null {
  if (!f.identificacion.loteId || !f.tanques.origenId || !f.tanques.receptorId) return null;
  return (
    todas.find(
      (x) => x.id !== f.id && !cerrada(x) && x.identificacion.loteId === f.identificacion.loteId && x.tanques.origenId === f.tanques.origenId && x.tanques.receptorId === f.tanques.receptorId,
    ) ?? null
  );
}

export function guardarTrasiego(f: FichaTrasiego, ahora: string): Resultado & { ficha?: FichaTrasiego } {
  const todas = getTrasiegos();
  const abierta = fichaAbiertaMismaTransferencia(f, todas);
  if (abierta) return { ok: false, error: `Ya existe la ficha abierta ${abierta.codigo} de esta transferencia: continúe esa ficha.` };
  const existe = todas.some((x) => x.id === f.id);
  const final: FichaTrasiego = { ...f, codigo: f.codigo || siguienteCodigoTrasiego(todas), creadoEn: f.creadoEn || ahora, updatedAt: ahora };
  const r = escribirLista(CLAVE_TRASIEGOS, existe ? todas.map((x) => (x.id === f.id ? final : x)) : [...todas, final]);
  return r.ok ? { ok: true, ficha: final } : r;
}

export function reemplazarTrasiegos(l: FichaTrasiego[]): Resultado {
  return escribirLista(CLAVE_TRASIEGOS, l);
}

/** Órdenes de trasiego ya usadas (selector). */
export function ordenesTrasiego(todas: FichaTrasiego[] = getTrasiegos()): string[] {
  return [...new Set(todas.map((f) => f.identificacion.orden.trim()).filter(Boolean))];
}
