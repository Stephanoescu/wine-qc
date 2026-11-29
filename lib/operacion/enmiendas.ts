// ============================================================
// Enmiendas (común a los módulos): corregir un dato ya guardado pide
// motivo y evidencia opcional, conserva el valor anterior y el nuevo,
// registra autor y fecha, y recalcula lo que depende del dato.
// ============================================================
import type { FirmaHecho } from "./incidencias";

export interface Enmienda {
  campo: string;
  ruta: string[];
  anterior: string;
  nuevo: string;
  motivo: string;
  evidencia: string[];
  por: FirmaHecho;
  fecha: string;
}

export interface ConEnmiendas {
  enmiendas?: Enmienda[];
}

export function leerRuta(x: unknown, ruta: string[]): unknown {
  let cur: unknown = x;
  for (const k of ruta) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

/** Copia con `valor` en `ruta` (crea los objetos intermedios). */
export function escribirRuta<T>(x: T, ruta: string[], valor: unknown): T {
  if (ruta.length === 0) return valor as T;
  const [k, ...resto] = ruta;
  const obj = (Array.isArray(x) ? [...x] : { ...(x as object) }) as Record<string, unknown>;
  obj[k] = escribirRuta(obj[k], resto, valor);
  return obj as T;
}

const textoDe = (v: unknown) => (v === undefined || v === null || v === "" ? "—" : typeof v === "boolean" ? (v ? "Sí" : "No") : String(v));

/**
 * Aplica una enmienda. `recalcular` actualiza lo que depende del dato
 * (lo define cada módulo). El valor anterior queda en la lista de enmiendas.
 */
export function aplicarEnmienda<T extends ConEnmiendas>(
  registro: T,
  cambio: { ruta: string[]; campo: string; valor: unknown; texto?: (v: unknown) => string },
  datos: { motivo: string; evidencia?: string[] },
  por: FirmaHecho,
  ahora: string,
  recalcular: (r: T) => T = (r) => r,
): T {
  if (!datos.motivo.trim()) throw new Error("Indique el motivo de la corrección");
  if (!por.nombre.trim()) throw new Error("Falta quién corrige");
  const anterior = leerRuta(registro, cambio.ruta);
  const fmt = cambio.texto ?? textoDe;
  if (fmt(anterior) === fmt(cambio.valor)) throw new Error("El valor nuevo es igual al anterior");
  const enmienda: Enmienda = {
    campo: cambio.campo,
    ruta: cambio.ruta,
    anterior: fmt(anterior),
    nuevo: fmt(cambio.valor),
    motivo: datos.motivo.trim(),
    evidencia: datos.evidencia ?? [],
    por,
    fecha: ahora,
  };
  const actualizado = escribirRuta(registro, cambio.ruta, cambio.valor);
  return recalcular({ ...actualizado, enmiendas: [...(registro.enmiendas ?? []), enmienda] });
}
