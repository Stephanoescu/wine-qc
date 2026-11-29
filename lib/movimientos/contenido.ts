// ============================================================
// Contenido de un tanque a partir de sus movimientos (funciones puras).
// No se calculan litros desde kg de uva ni desde la capacidad.
// ============================================================
import { redondear } from "@/lib/recepcion/validacion";
import { litros as litrosTexto } from "@/lib/catalogos/reglas";
import type { Tanque } from "@/lib/catalogos/tipos";
import type { LoteMovimiento, Movimiento } from "./tipos";

const EPS = 1e-9;

/** Efecto en L de un movimiento (0 si está anulado). */
export function efecto(m: Movimiento): number {
  if (m.anulado) return 0;
  if (m.tipo === "entrada") return m.litros;
  if (m.tipo === "salida") return -m.litros;
  return m.litros;
}

/** Movimientos del tanque en orden cronológico de registro. */
export function movimientosDe(tanqueId: string, todos: Movimiento[]): Movimiento[] {
  return todos.filter((m) => m.tanqueId === tanqueId).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
}

export interface ContenidoTanque {
  litros: number;
  /** Lotes que entraron desde la última vez que el tanque quedó en 0 L. */
  lotes: LoteMovimiento[];
  /** El contenido calculado llegó a ser negativo (falta registrar una entrada o hay un error). */
  negativo: boolean;
}

/**
 * Contenido actual: entradas − salidas ± ajustes (sin los anulados).
 * La lista de lotes vuelve a empezar cada vez que el tanque queda vacío.
 */
export function contenidoTanque(tanqueId: string, todos: Movimiento[]): ContenidoTanque {
  let total = 0;
  let negativo = false;
  let lotes = new Map<string, LoteMovimiento>();
  for (const m of movimientosDe(tanqueId, todos)) {
    if (m.anulado) continue;
    total = redondear(total + efecto(m), 3);
    if (efecto(m) > 0) for (const l of m.lotes) lotes.set(l.loteId, l);
    if (total < -EPS) negativo = true;
    if (total <= EPS) lotes = new Map();
  }
  return { litros: Math.max(0, total), lotes: [...lotes.values()], negativo };
}

/** Litros libres = límite real − contenido (null si el límite real no está acreditado). */
export function litrosLibres(t: Tanque, contenidoL: number): number | null {
  const limite = litrosTexto(t.limiteRealL);
  return limite === null ? null : redondear(limite - contenidoL, 3);
}
