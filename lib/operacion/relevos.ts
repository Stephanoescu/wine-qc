// ============================================================
// Relevo de turno (común a los módulos). No reinicia relojes: solo
// deja constancia de quién entrega, quién recibe y qué queda pendiente.
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { nuevoId } from "@/lib/recepcion/borrador";
import type { FirmaHecho, Incidencia } from "./incidencias";

export interface Relevo {
  id: string;
  modulo: Incidencia["modulo"];
  operacionId: string;
  saliente: FirmaHecho;
  entrante: FirmaHecho;
  /** ISO: hora del relevo. */
  hora: string;
  ultimoControl: string;
  proximaAccion: string;
  pendientes: string;
  /** El entrante confirma que recibió los avisos y pendientes. */
  recepcion: { por: FirmaHecho; fecha: string } | null;
  creadoEn: string;
  demo?: boolean;
}

export function faltantesRelevo(r: Pick<Relevo, "saliente" | "entrante" | "hora" | "ultimoControl" | "proximaAccion">): string[] {
  const f: string[] = [];
  if (!r.saliente.nombre.trim()) f.push("saliente");
  if (!r.entrante.nombre.trim()) f.push("entrante");
  if (r.saliente.nombre.trim() && r.saliente.usuarioId && r.saliente.usuarioId === r.entrante.usuarioId) f.push("el entrante debe ser otra persona");
  if (!r.hora) f.push("hora");
  if (!r.ultimoControl.trim()) f.push("último control");
  if (!r.proximaAccion.trim()) f.push("próxima acción");
  return f;
}

export function crearRelevo(datos: Omit<Relevo, "id" | "creadoEn" | "recepcion">, ahora: string): { ok: true; relevo: Relevo } | { ok: false; error: string } {
  const f = faltantesRelevo(datos);
  if (f.length) return { ok: false, error: `Complete: ${f.join(", ")}` };
  return { ok: true, relevo: { ...datos, id: nuevoId(), recepcion: null, creadoEn: ahora } };
}

/** Solo el entrante confirma la recepción. */
export function confirmarRecepcion(r: Relevo, por: FirmaHecho, ahora: string): Relevo {
  if (r.recepcion) return r;
  if (r.entrante.usuarioId && por.usuarioId !== r.entrante.usuarioId) throw new Error(`La recepción la confirma ${r.entrante.nombre}`);
  return { ...r, recepcion: { por, fecha: ahora } };
}

export const CLAVE_RELEVOS = "wine_qc_relevos";

export function getRelevos(): Relevo[] {
  return leerLista(CLAVE_RELEVOS, tieneId) as Relevo[];
}

export function relevosDe(modulo: Relevo["modulo"], operacionId: string): Relevo[] {
  return getRelevos()
    .filter((r) => r.modulo === modulo && r.operacionId === operacionId)
    .sort((a, b) => a.hora.localeCompare(b.hora));
}

export function guardarRelevo(r: Relevo): Resultado {
  const todos = getRelevos();
  return escribirLista(CLAVE_RELEVOS, todos.some((x) => x.id === r.id) ? todos.map((x) => (x.id === r.id ? r : x)) : [...todos, r]);
}

export function reemplazarRelevos(l: Relevo[]): Resultado {
  return escribirLista(CLAVE_RELEVOS, l);
}
