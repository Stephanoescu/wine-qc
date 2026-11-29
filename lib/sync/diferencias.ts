// ============================================================
// Diferencias campo por campo entre versiones de un registro
// (resolución de conflictos). Funciones puras.
//
// Ruta de un campo: lista de segmentos. Los elementos de listas
// con `id` (o `numero`) se identifican por esa clave ("#id"), así
// que insertar o reordenar elementos no confunde los campos.
// Las listas sin clave (fotos, números) se comparan completas.
// ============================================================

export type Ruta = string[];

type Obj = Record<string, unknown>;

const esObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);

function claveElemento(x: unknown): string | null {
  if (!esObj(x)) return null;
  if (typeof x.id === "string" && x.id) return `#${x.id}`;
  if (typeof x.numero === "number") return `#n${x.numero}`;
  return null;
}

/** Lista de objetos con clave: se compara elemento por elemento. */
function esListaConClave(x: unknown): x is unknown[] {
  return Array.isArray(x) && x.length > 0 && x.every((e) => claveElemento(e) !== null);
}

function hijos(x: unknown): Map<string, unknown> | null {
  if (esObj(x)) return new Map(Object.entries(x));
  if (esListaConClave(x)) return new Map(x.map((e) => [claveElemento(e)!, e]));
  if (Array.isArray(x) && x.length === 0) return new Map();
  return null;
}

export function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Pares (ruta, valor) de las hojas en que difieren `a` y `b`. */
export function rutasDistintas(a: unknown, b: unknown, ruta: Ruta = []): Ruta[] {
  if (igual(a, b)) return [];
  const ha = hijos(a);
  const hb = hijos(b);
  // Mismo tipo de contenedor en ambos lados: recorrer.
  if (ha && hb && Array.isArray(a) === Array.isArray(b)) {
    const out: Ruta[] = [];
    for (const k of new Set([...ha.keys(), ...hb.keys()])) out.push(...rutasDistintas(ha.get(k), hb.get(k), [...ruta, k]));
    return out;
  }
  return [ruta];
}

export function leer(x: unknown, ruta: Ruta): unknown {
  let cur: unknown = x;
  for (const seg of ruta) {
    const h = hijos(cur);
    if (!h) return undefined;
    cur = h.get(seg);
  }
  return cur;
}

/** Copia de `x` con `valor` en `ruta` (`undefined` = quitar). Crea los contenedores que falten. */
export function escribir<T>(x: T, ruta: Ruta, valor: unknown): T {
  if (ruta.length === 0) return valor as T;
  const [seg, ...resto] = ruta;
  if (seg.startsWith("#") && (Array.isArray(x) || x === undefined)) {
    const lista = Array.isArray(x) ? [...x] : [];
    const i = lista.findIndex((e) => claveElemento(e) === seg);
    const actual = i >= 0 ? lista[i] : undefined;
    const nuevo = escribir(actual, resto, valor);
    if (nuevo === undefined) {
      if (i >= 0) lista.splice(i, 1);
    } else if (i >= 0) lista[i] = nuevo;
    else lista.push(nuevo);
    return lista as T;
  }
  const obj: Obj = esObj(x) ? { ...x } : {};
  const nuevo = escribir(obj[seg], resto, valor);
  if (nuevo === undefined) delete obj[seg];
  else obj[seg] = nuevo;
  return obj as T;
}

export interface CampoEnConflicto {
  ruta: Ruta;
  /** Valor sobre el que se editó (versión que tenía el dispositivo). */
  base: unknown;
  mio: unknown;
  actual: unknown;
  /** Otro usuario también cambió este campo (si no, solo lo cambié yo). */
  choque: boolean;
}

/**
 * Comparación a tres bandas: campos que cambié respecto de la base.
 * `choque` = el campo también cambió en el servidor con otro valor.
 * Los cambios que coinciden con el valor actual no se listan.
 */
export function camposEnConflicto(base: unknown, mio: unknown, actual: unknown): CampoEnConflicto[] {
  const out: CampoEnConflicto[] = [];
  for (const ruta of rutasDistintas(base, mio)) {
    const vb = leer(base, ruta);
    const vm = leer(mio, ruta);
    const va = leer(actual, ruta);
    if (igual(vm, va)) continue;
    out.push({ ruta, base: vb, mio: vm, actual: va, choque: !igual(vb, va) });
  }
  return out;
}

/** Aplica sobre la versión actual mis valores de los campos elegidos. */
export function reaplicar<T>(actual: T, mio: unknown, rutas: Ruta[]): T {
  let out = actual;
  for (const r of rutas) out = escribir(out, r, structuredClone(leer(mio, r)));
  return out;
}

export const claveRuta = (r: Ruta) => r.join("›");
