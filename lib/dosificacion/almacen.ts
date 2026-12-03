// ============================================================
// Almacén de fichas de Dosificación (navegador).
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { nuevoId } from "@/lib/recepcion/borrador";
import { CHECKS_SOLUCION, ITEMS_PREPARACION } from "./textos";
import type { Digitacion, FichaDosificacion } from "./tipos";
import { CIERRE_VACIO, INCORPORACION_VACIA, PESAJE_VACIO, POSTERIOR_VACIO } from "./vacios";

export const CLAVE_DOSIFICACIONES = "wine_qc_dosificaciones";

/** Formato anterior a la 3b (pantallas 2, 3 y 6 de solo lectura). */
interface Anterior {
  preparacion?: { items?: unknown; checks?: Record<string, boolean>; confirmadoPor?: Digitacion | null };
  muestreo?: { entregas?: unknown; entrega?: (Digitacion & { condicion: string }) | null; checks?: unknown; recepciones?: unknown };
  solucion?: { checks?: unknown } | null;
}

/**
 * Lleva una ficha guardada con el formato anterior al actual sin inventar
 * datos: los checks confirmados pasan a ítems «ok» con quien confirmó, y la
 * antigua «entrega» (Laboratorio recibió) a una entrega con su recepción.
 */
export function normalizarFicha(f: FichaDosificacion): FichaDosificacion {
  const a = f as unknown as Anterior;
  let x = f;
  if (a.preparacion && !a.preparacion.items) {
    const c = a.preparacion.confirmadoPor ?? null;
    const items = Object.fromEntries(
      ITEMS_PREPARACION.filter((i) => a.preparacion!.checks?.[i.id] && c).map((i) => [i.id, { estado: "ok" as const, comentario: "", por: c!.por, fecha: c!.fecha }]),
    );
    x = { ...x, preparacion: { items } };
  }
  if (a.muestreo && !a.muestreo.entregas) {
    const viejo = a.muestreo.entrega ?? null;
    const muestras = x.muestreo.muestras ?? [];
    const entregaId = nuevoId();
    x = {
      ...x,
      muestreo: {
        via: x.muestreo.via ?? "",
        checks: {},
        muestras,
        entregas: viejo && muestras.length ? [{ id: entregaId, muestras: muestras.map((m) => m.id), accesoCerrado: true, rotuladas: true, por: viejo.por, fecha: viejo.fecha }] : [],
        recepciones: viejo && muestras.length ? [{ id: nuevoId(), entregaId, hora: "", condicion: viejo.condicion, noValidas: [], por: viejo.por, fecha: viejo.fecha }] : [],
      },
    };
  }
  if (x.solucion && !(a.solucion && a.solucion.checks)) {
    const preparada = !!x.solucion.preparada;
    x = { ...x, solucion: { ...x.solucion, checks: preparada ? Object.fromEntries(CHECKS_SOLUCION.map((c) => [c.id, true])) : {}, concentracionDistinta: preparada ? false : null } };
  }
  // Antes de la 3c: pantallas 10–14 vacías.
  if (!x.pesaje) x = { ...x, pesaje: structuredClone(PESAJE_VACIO) };
  if (!x.incorporacion) x = { ...x, incorporacion: structuredClone(INCORPORACION_VACIA) };
  if (!x.mezcla) x = { ...x, mezcla: { ciclos: [] } };
  if (!x.posterior) x = { ...x, posterior: structuredClone(POSTERIOR_VACIO) };
  if (!x.cierre) x = { ...x, cierre: structuredClone(CIERRE_VACIO) };
  return x;
}

export function getDosificaciones(): FichaDosificacion[] {
  return (leerLista(CLAVE_DOSIFICACIONES, tieneId) as FichaDosificacion[]).map(normalizarFicha).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getDosificacion(id: string): FichaDosificacion | null {
  return getDosificaciones().find((f) => f.id === id) ?? null;
}

/** DOS-0001, DOS-0002… */
export function siguienteCodigoDosificacion(todas: FichaDosificacion[] = getDosificaciones()): string {
  const n = Math.max(0, ...todas.map((f) => Number(/^DOS-(\d+)$/.exec(f.codigo)?.[1] ?? 0))) + 1;
  return `DOS-${String(n).padStart(4, "0")}`;
}

/** Operación abierta del mismo tanque (sin cierre firmado ni desvío a otro tratamiento), para continuarla. */
export function operacionAbiertaDelTanque(tanqueId: string, exceptoId?: string, todas: FichaDosificacion[] = getDosificaciones()): FichaDosificacion | null {
  const cerrada = (f: FichaDosificacion) => !!f.cierre?.firma || f.estado === "otro_tratamiento";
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
