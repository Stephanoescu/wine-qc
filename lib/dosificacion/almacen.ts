// ============================================================
// Almacén de fichas de Dosificación (navegador).
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import type { FichaDosificacion } from "./tipos";

export const CLAVE_DOSIFICACIONES = "wine_qc_dosificaciones";

export function getDosificaciones(): FichaDosificacion[] {
  return (leerLista(CLAVE_DOSIFICACIONES, tieneId) as FichaDosificacion[]).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getDosificacion(id: string): FichaDosificacion | null {
  return getDosificaciones().find((f) => f.id === id) ?? null;
}

/** DOS-0001, DOS-0002… */
export function siguienteCodigoDosificacion(todas: FichaDosificacion[] = getDosificaciones()): string {
  const n = Math.max(0, ...todas.map((f) => Number(/^DOS-(\d+)$/.exec(f.codigo)?.[1] ?? 0))) + 1;
  return `DOS-${String(n).padStart(4, "0")}`;
}

/** Operación abierta del mismo tanque (sin orden autorizada ni decisión de cierre), para continuarla. */
export function operacionAbiertaDelTanque(tanqueId: string, exceptoId?: string, todas: FichaDosificacion[] = getDosificaciones()): FichaDosificacion | null {
  const cerrada = (f: FichaDosificacion) => f.estado === "orden_autorizada" || f.estado === "sin_correccion" || f.estado === "otro_tratamiento";
  return todas.find((f) => f.id !== exceptoId && f.identificacion.tanqueId === tanqueId && !cerrada(f)) ?? null;
}

export function guardarDosificacion(f: FichaDosificacion, ahora: string): Resultado & { ficha?: FichaDosificacion } {
  const todas = getDosificaciones();
  const abierta = f.identificacion.tanqueId ? operacionAbiertaDelTanque(f.identificacion.tanqueId, f.id, todas) : null;
  if (abierta) return { ok: false, error: `El tanque ya tiene la operación abierta ${abierta.codigo}: continúe esa operación.` };
  const existe = todas.some((x) => x.id === f.id);
  const final: FichaDosificacion = { ...f, codigo: f.codigo || siguienteCodigoDosificacion(todas), creadoEn: f.creadoEn || ahora, updatedAt: ahora };
  const r = escribirLista(CLAVE_DOSIFICACIONES, existe ? todas.map((x) => (x.id === f.id ? final : x)) : [...todas, final]);
  return r.ok ? { ok: true, ficha: final } : r;
}

export function reemplazarDosificaciones(l: FichaDosificacion[]): Resultado {
  return escribirLista(CLAVE_DOSIFICACIONES, l);
}

/** Operaciones anteriores del tanque con orden autorizada (historial de adiciones, hasta la sub-fase 3c). */
export function adicionesAnteriores(tanqueId: string, exceptoId: string, todas: FichaDosificacion[] = getDosificaciones()): FichaDosificacion[] {
  return todas.filter((f) => f.id !== exceptoId && f.identificacion.tanqueId === tanqueId && f.orden.autorizacion);
}
