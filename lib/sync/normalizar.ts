// ============================================================
// Después de reaplicar campos sobre la versión actual, se recalculan
// los datos derivados (motivos y estado sugerido del lote, estado de
// cierre de la trituración) para que el registro quede coherente.
// ============================================================
import { recalcularLote } from "@/lib/recepcion/lote";
import { esLegacy, type LoteAlmacenado } from "@/lib/recepcion/tipos";
import { estadoDeCierre } from "@/lib/trituracion/cierre";
import type { RegistroTrituracion } from "@/lib/trituracion/tipos";
import type { Coleccion } from "./colecciones";

export function normalizarFusion(c: Coleccion, datos: unknown, ahora: string): unknown {
  if (c === "lotes") {
    const l = datos as LoteAlmacenado;
    return esLegacy(l) ? l : { ...recalcularLote(l), updatedAt: ahora };
  }
  if (c === "trituraciones") {
    const r = datos as RegistroTrituracion;
    return { ...r, estado: r.estado === "EN_CURSO" ? "EN_CURSO" : estadoDeCierre(r), updatedAt: ahora };
  }
  return datos;
}
