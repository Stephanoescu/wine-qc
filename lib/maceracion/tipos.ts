// ============================================================
// Ficha de maceración (una por operación; ID MAC-0001, distinto del lote).
// Sub-fase 2a: identificación, parámetros y capacidad, preparación.
// ============================================================
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import type { PerfilUsado } from "@/lib/operacion/perfiles";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import type { ClaveComprobacion } from "./textos";

/** Estados de la guía (Reglas comunes): Borrador → … → Evaluación; Cancelada solo sin contacto. */
export type EstadoMaceracion = "borrador" | "preparacion_validada" | "en_contacto" | "en_separacion" | "fin_fisico" | "evaluacion" | "cancelada";

export const NOMBRE_ESTADO_MACERACION: Record<EstadoMaceracion, string> = {
  borrador: "Borrador",
  preparacion_validada: "Preparación validada",
  en_contacto: "En contacto",
  en_separacion: "En separación",
  fin_fisico: "Fin físico",
  evaluacion: "Evaluación",
  cancelada: "Cancelada",
};

/** Entrega de Trituración vinculada (las del registro cerrado del lote hacia un tanque). */
export type VinculoEntrega =
  | { tipo: "trituracion"; registroId: string; entregaIds: string[]; tanqueId: string; litros: number; descripcion: string }
  | { tipo: "manual"; referencia: string };

/** Contacto que ya ocurrió antes de completar la preparación (se registra; no se impide). */
export interface ContactoPrevio {
  /** AAAA-MM-DD y HH:MM, hora real (de la bodega). */
  fecha: string;
  hora: string;
  fuente: string;
  detalleFuente: string;
  /** Hora en que se guardó en la web (distinta de la real). */
  registradoEn: string;
  registradoPor: FirmaHecho;
  incidenciaId: string;
}

/** Respuesta a una comprobación de la pantalla 03 (las anteriores se conservan). */
export interface RespuestaComprobacion {
  id: string;
  respuesta: boolean;
  referencia: string;
  /** Obligatorio si la respuesta es No. */
  hallazgo: string;
  por: FirmaHecho;
  fecha: string;
}

export interface PruebaAlarma {
  id: string;
  fecha: string;
  sonido: boolean;
  notificacion: "mostrada" | "denegada" | "no_disponible";
  recibido: boolean;
  por: FirmaHecho;
}

export interface Maceracion {
  version: 1;
  id: string;
  /** MAC-0001 */
  codigo: string;
  estado: EstadoMaceracion;
  pantalla: number;
  identificacion: {
    loteId: string;
    codigoLote: string;
    variedad: string;
    entrega: VinculoEntrega | null;
    /** Referencia de orden (texto, con selector de las ya usadas). */
    orden: string;
    productoId: string;
    campaniaId: string;
    /** AAAA-MM-DD (propuesta por la web, el operario confirma). */
    fecha: string;
    fechaConfirmada: boolean;
    tanqueId: string;
    tanqueConfirmado: boolean;
    ejecutorId: string;
    registradoPor: FirmaHecho;
    identidadCoincide: boolean | null;
    contactoExistente: boolean | null;
    contactoPrevio: ContactoPrevio | null;
  };
  parametros: {
    /** Copia de la versión del perfil usada. */
    perfil: PerfilUsado | null;
    /** Copia del límite real del catálogo al confirmar. */
    limiteRealL: string;
    limiteRealFuente: string;
    contenidoExistenteL: string;
    cargaPrevistaL: string;
    soporteCarga: string;
    reserva: { equipoId: string; receptorId: string; personal: string; confirmacion: FirmaRol };
  };
  preparacion: {
    respuestas: Partial<Record<ClaveComprobacion, RespuestaComprobacion[]>>;
    termometroId: string;
    relevoId: string;
    respaldoTemporizador: boolean | null;
    pruebasAlarma: PruebaAlarma[];
    validacion: { por: FirmaHecho; fecha: string } | null;
  };
  cancelacion?: { motivo: string; por: FirmaHecho; fecha: string };
  creadoEn: string;
  updatedAt: string;
  demo?: boolean;
}
