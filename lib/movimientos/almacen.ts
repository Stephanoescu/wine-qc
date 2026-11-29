// ============================================================
// Almacén de movimientos de tanque (navegador).
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { nuevoId } from "@/lib/recepcion/borrador";
import { contenidoTanque } from "./contenido";
import type { LoteMovimiento, Movimiento, UsuarioMovimiento } from "./tipos";

export const CLAVE_MOVIMIENTOS = "wine_qc_movimientos";

export function getMovimientos(): Movimiento[] {
  return leerLista(CLAVE_MOVIMIENTOS, tieneId) as Movimiento[];
}

/** Agrega movimientos nuevos (los de id ya existente se reemplazan). */
export function guardarMovimientos(ms: Movimiento[]): Resultado {
  if (ms.length === 0) return { ok: true };
  const ids = new Set(ms.map((m) => m.id));
  return escribirLista(CLAVE_MOVIMIENTOS, [...getMovimientos().filter((m) => !ids.has(m.id)), ...ms]);
}

export function reemplazarMovimientos(ms: Movimiento[]): Resultado {
  return escribirLista(CLAVE_MOVIMIENTOS, ms);
}

/** Anula un movimiento (queda visible, sin efecto en el contenido). */
export function anularMovimiento(id: string, motivo: string, usuario: UsuarioMovimiento, ahora: string): Resultado {
  const todos = getMovimientos();
  const m = todos.find((x) => x.id === id);
  if (!m) return { ok: false, error: "El movimiento no existe." };
  if (m.anulado) return { ok: false, error: "El movimiento ya está anulado." };
  if (!motivo.trim()) return { ok: false, error: "Indique el motivo de la anulación." };
  const anulado = { motivo: motivo.trim(), por: usuario.nombre, rol: usuario.rol, ...(usuario.id ? { usuarioId: usuario.id } : {}), fecha: ahora };
  return escribirLista(
    CLAVE_MOVIMIENTOS,
    todos.map((x) => (x.id === id ? { ...x, anulado } : x)),
  );
}

/**
 * Ajuste manual del contenido (solo Producción/Planta o Calidad, con motivo).
 * `nuevoContenidoL` = contenido real verificado; se registra la diferencia.
 */
export function ajustarContenido(
  tanqueId: string,
  nuevoContenidoL: number,
  datos: { motivo: string; fuenteVolumen: string; lotes?: LoteMovimiento[] },
  usuario: UsuarioMovimiento,
  ahora: string,
): Resultado & { movimiento?: Movimiento } {
  if (!datos.motivo.trim()) return { ok: false, error: "Indique el motivo del ajuste." };
  if (!datos.fuenteVolumen.trim()) return { ok: false, error: "Indique la fuente del volumen verificado." };
  if (!(nuevoContenidoL >= 0)) return { ok: false, error: "El contenido no puede ser negativo." };
  const actual = contenidoTanque(tanqueId, getMovimientos()).litros;
  const delta = Math.round((nuevoContenidoL - actual) * 1000) / 1000;
  if (delta === 0) return { ok: false, error: "El contenido ya es ese valor." };
  const m: Movimiento = {
    id: nuevoId(),
    tanqueId,
    tipo: "ajuste",
    litros: delta,
    lotes: datos.lotes ?? [],
    origen: { modulo: "manual", detalle: `Ajuste de ${actual} L a ${nuevoContenidoL} L` },
    fuenteVolumen: datos.fuenteVolumen.trim(),
    motivo: datos.motivo.trim(),
    usuario,
    fecha: ahora,
  };
  const r = guardarMovimientos([m]);
  return r.ok ? { ok: true, movimiento: m } : r;
}
