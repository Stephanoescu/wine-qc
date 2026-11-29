// ============================================================
// Firmas: la fecha y hora se registran al CONFIRMAR la firma
// (al pasar de paso o al pulsar el botón correspondiente), no al
// escribir el nombre. Escribir o cambiar el nombre deja la fecha vacía.
// ============================================================
import type { FirmaRol } from "./tipos";

const CLAVES_FIRMA = new Set(["nombre", "rol", "fecha", "usuarioId", "pendiente", "token"]);

/** Objeto firma: { nombre, rol, fecha } y, desde la v3, usuario, pendiente o token. */
function esFirma(x: unknown): x is FirmaRol {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  return (
    Object.keys(o).every((k) => CLAVES_FIRMA.has(k)) && typeof o.nombre === "string" && typeof o.rol === "string" && typeof o.fecha === "string"
  );
}

/** Nombre escrito (sin confirmar): la fecha queda vacía hasta sellarla. */
export function escribirFirma(f: FirmaRol, nombre: string, rol: FirmaRol["rol"] = f.rol): FirmaRol {
  return { nombre, rol, fecha: "" };
}

/** Hay nombre de quien firmó. */
export function firmada(f: { nombre?: string } | null | undefined): boolean {
  return !!f?.nombre?.trim();
}

/** Firmada o dejada «Pendiente de firma» (deja avanzar, pero no cerrar). */
export function resuelta(f: { nombre?: string; pendiente?: boolean } | null | undefined): boolean {
  return firmada(f) || !!f?.pendiente;
}

/** Firmas pendientes de un objeto (recorre todo): [etiqueta de ruta, firma]. */
export function firmasPendientes(x: unknown, ruta = ""): { ruta: string; firma: FirmaRol }[] {
  if (esFirma(x)) return x.pendiente && !firmada(x) ? [{ ruta, firma: x }] : [];
  if (Array.isArray(x)) return x.flatMap((v, i) => firmasPendientes(v, `${ruta}/${i}`));
  if (typeof x === "object" && x !== null) return Object.entries(x).flatMap(([k, v]) => firmasPendientes(v, `${ruta}/${k}`));
  return [];
}

/** Pone la fecha y hora a todas las firmas con nombre y sin fecha (recorre todo el objeto). */
export function sellarFirmas<T>(x: T, ahora: string): T {
  if (esFirma(x)) {
    return (x.nombre.trim() && !x.fecha ? { ...x, fecha: ahora } : x) as T;
  }
  if (Array.isArray(x)) {
    let cambio = false;
    const out = x.map((v) => {
      const n = sellarFirmas(v, ahora);
      if (n !== v) cambio = true;
      return n;
    });
    return (cambio ? out : x) as T;
  }
  if (typeof x === "object" && x !== null) {
    let cambio = false;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      const n = sellarFirmas(v, ahora);
      if (n !== v) cambio = true;
      out[k] = n;
    }
    return (cambio ? out : x) as T;
  }
  return x;
}
