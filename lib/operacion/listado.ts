// ============================================================
// Listado de operaciones de un módulo (genérico): búsqueda por lote o
// ID, filtro por estado y «continuar» en lugar de duplicar una ficha
// abierta de la misma operación.
// ============================================================
export interface OperacionListable {
  id: string;
  codigo: string;
  /** Códigos de los lotes vinculados. */
  lotes: string[];
  estado: string;
  /** La ficha sigue abierta (se puede continuar). */
  abierta: boolean;
  updatedAt: string;
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

export function filtrarOperaciones<T extends OperacionListable>(lista: T[], busqueda: string, estado: string | "todos"): T[] {
  const q = norm(busqueda);
  return lista
    .filter((o) => (estado === "todos" || o.estado === estado) && (!q || [o.id, o.codigo, ...o.lotes].some((t) => norm(t).includes(q))))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Ficha abierta de la misma operación (p. ej. mismo lote y tanque) para continuarla. */
export function operacionAbierta<T extends OperacionListable>(lista: T[], mismaOperacion: (o: T) => boolean): T | null {
  return lista.filter((o) => o.abierta && mismaOperacion(o)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}
