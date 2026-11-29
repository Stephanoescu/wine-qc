// ============================================================
// Catálogos (Fase 1): tanques, equipos, instrumentos, productos y
// campañas. Los números se guardan como texto (coma o punto, vacío ≠ 0).
// ============================================================
import type { Rol } from "@/lib/config/roles";

/** Cambio de un elemento del catálogo (con motivo). */
export interface CambioCatalogo {
  campo: string;
  anterior: string;
  nuevo: string;
  por: string;
  rol: Rol;
  usuarioId?: string;
  motivo: string;
  fecha: string;
}

/** Archivo adjunto (imagen o PDF) guardado en IndexedDB. */
export interface Adjunto {
  id: string;
  nombre: string;
  tipo: string;
  bytes: number;
}

interface Base {
  id: string;
  /** Desactivado: no aparece en los selectores (no se borra si tiene historial). */
  activo: boolean;
  demo?: boolean;
  creadoEn: string;
  updatedAt: string;
  bitacora: CambioCatalogo[];
}

export const TIPOS_TANQUE = ["maceracion", "fermentacion", "almacenamiento", "otro"] as const;
export type TipoTanque = (typeof TIPOS_TANQUE)[number];
export const NOMBRE_TIPO_TANQUE: Record<TipoTanque, string> = {
  maceracion: "Maceración",
  fermentacion: "Fermentación",
  almacenamiento: "Almacenamiento",
  otro: "Otro",
};

export interface Tanque extends Base {
  codigo: string;
  tipo: TipoTanque;
  ubicacion: string;
  /** Capacidad nominal en L (referencia, no límite de llenado). */
  capacidadNominalL: string;
  capacidadNominalFuente: string;
  /** Límite real de trabajo en L (Anexo C). */
  limiteRealL: string;
  limiteRealFuente: string;
  fueraDeServicio: boolean;
  observaciones: string;
}

export const TIPOS_EQUIPO = ["bomba", "manguera", "separacion_prensa", "mezclador", "despalilladora", "trituradora", "otro"] as const;
export type TipoEquipo = (typeof TIPOS_EQUIPO)[number];
export const NOMBRE_TIPO_EQUIPO: Record<TipoEquipo, string> = {
  bomba: "Bomba",
  manguera: "Manguera",
  separacion_prensa: "Equipo de separación o prensa",
  mezclador: "Mezclador",
  despalilladora: "Despalilladora",
  trituradora: "Trituradora",
  otro: "Otro",
};

export const TIPOS_REFERENCIA = ["limpieza", "mantenimiento", "calibracion", "prueba_alarma"] as const;
export type TipoReferencia = (typeof TIPOS_REFERENCIA)[number];
export const NOMBRE_TIPO_REFERENCIA: Record<TipoReferencia, string> = {
  limpieza: "Limpieza",
  mantenimiento: "Mantenimiento",
  calibracion: "Calibración",
  prueba_alarma: "Prueba de alarma",
};

/** Registro de limpieza, mantenimiento, calibración o prueba de alarma (se referencia; no se sustituye). */
export interface ReferenciaEquipo {
  id: string;
  tipo: TipoReferencia;
  codigo: string;
  /** AAAA-MM-DD */
  fecha: string;
  /** AAAA-MM-DD; vacío = sin vigencia registrada. */
  vigenteHasta: string;
  responsable: string;
}

export interface Equipo extends Base {
  codigo: string;
  tipo: TipoEquipo;
  ubicacion: string;
  marca: string;
  modelo: string;
  ficha: string;
  /** Capacidad con su unidad (texto). */
  capacidad: string;
  entrada: string;
  salida: string;
  /** Medio de carga o separación, duración y fuente (Anexo C). */
  medio: string;
  duracion: string;
  fuente: string;
  referencias: ReferenciaEquipo[];
  adjuntos: Adjunto[];
}

export const TIPOS_INSTRUMENTO = ["termometro", "phmetro", "balanza", "micropipeta", "contador_litros", "otro"] as const;
export type TipoInstrumento = (typeof TIPOS_INSTRUMENTO)[number];
export const NOMBRE_TIPO_INSTRUMENTO: Record<TipoInstrumento, string> = {
  termometro: "Termómetro",
  phmetro: "pH-metro",
  balanza: "Balanza",
  micropipeta: "Micropipeta",
  contador_litros: "Contador de litros",
  otro: "Otro",
};

export interface Instrumento extends Base {
  codigo: string;
  tipo: TipoInstrumento;
  ubicacion: string;
  marca: string;
  modelo: string;
  verificacionReferencia: string;
  /** AAAA-MM-DD; vacío = sin verificación registrada. */
  verificadoHasta: string;
  responsable: string;
  adjuntos: Adjunto[];
}

export interface Producto extends Base {
  nombre: string;
  variedad: string;
  descripcion: string;
}

export interface Campania extends Base {
  nombre: string;
  /** AAAA-MM-DD */
  inicio: string;
  fin: string;
}

export type Catalogo = "tanques" | "equipos" | "instrumentos" | "productos" | "campanias";

export interface ElementoDe {
  tanques: Tanque;
  equipos: Equipo;
  instrumentos: Instrumento;
  productos: Producto;
  campanias: Campania;
}
