// ============================================================
// Movimientos de tanque: el contenido se calcula a partir de ellos.
// Un movimiento no se borra: se anula con motivo.
// ============================================================
import type { Rol } from "@/lib/config/roles";

export type TipoMovimiento = "entrada" | "salida" | "ajuste";
export const NOMBRE_TIPO_MOVIMIENTO: Record<TipoMovimiento, string> = { entrada: "Entrada", salida: "Salida", ajuste: "Ajuste" };

export type ModuloOrigen = "trituracion" | "maceracion" | "dosificacion" | "trasiego" | "manual";
export const NOMBRE_MODULO: Record<ModuloOrigen, string> = {
  trituracion: "Trituración",
  maceracion: "Maceración",
  dosificacion: "Dosificación",
  trasiego: "Trasiego",
  manual: "Ajuste manual",
};

export interface UsuarioMovimiento {
  id?: string;
  nombre: string;
  rol: Rol | "";
}

export interface LoteMovimiento {
  loteId: string;
  codigoLote: string;
}

export interface Movimiento {
  id: string;
  tanqueId: string;
  tipo: TipoMovimiento;
  /** Entrada y salida: L positivos. Ajuste: L con signo (+ agrega, − quita). */
  litros: number;
  lotes: LoteMovimiento[];
  origen: {
    modulo: ModuloOrigen;
    /** Registro de la operación que lo generó. */
    operacionId?: string;
    /** Elemento dentro de la operación (p. ej. la entrega de Trituración). */
    referenciaId?: string;
    detalle: string;
  };
  /** Hora en que ocurrió (HH:MM, hora de la bodega), si se conoce. */
  horaHecho?: string;
  /** De dónde sale el volumen (regla del tanque, contador…). */
  fuenteVolumen?: string;
  motivo?: string;
  usuario: UsuarioMovimiento;
  /** ISO: cuándo se registró (ordena los movimientos). */
  fecha: string;
  anulado?: { motivo: string; por: string; rol: Rol | ""; usuarioId?: string; fecha: string };
  demo?: boolean;
}
