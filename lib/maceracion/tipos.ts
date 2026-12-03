// ============================================================
// Ficha de maceración (una por operación; ID MAC-0001, distinto del lote).
// 2a: identificación, parámetros y capacidad, preparación.
// 2b: inicio y carga, vigilancia básica, separación y evaluación.
// ============================================================
import type { Enmienda } from "@/lib/operacion/enmiendas";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import type { PerfilUsado } from "@/lib/operacion/perfiles";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import type { ClaveComprobacion } from "./textos";
import type { FechaHora } from "./tiempo";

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

/** Registro con usuario y hora de digitación (ISO). */
export interface Digitacion {
  por: FirmaHecho;
  fecha: string;
}

/** Pantalla 04 · Inicio real y carga. */
export interface InicioMaceracion {
  /** Primer contacto real (fecha y hora de la bodega). Vacío si es desconocido. */
  primerContacto: FechaHora;
  fuente: string;
  detalleFuente: string;
  /** Inicio desconocido: se registra una incidencia y la duración queda no acreditada. */
  desconocido: boolean;
  motivoDesconocido: string;
  inicioCarga: FechaHora;
  finCarga: FechaHora;
  cantidadRealL: string;
  metodoMedicion: string;
  /** Cierre y venteos confirmados; lote separado. */
  cierreConfirmado: boolean | null;
  /** «Registrar contacto»: hora de digitación (distinta de la real). */
  registro: Digitacion | null;
  incidenciaIds: string[];
}

/** Pantalla 05 · un control de temperatura (o su omisión). Se conserva el original. */
export interface ControlTemperatura {
  id: string;
  tipo: "control" | "no_realizado";
  /** Hora prevista según la frecuencia del perfil. */
  previsto: FechaHora;
  /** Fecha y hora real del control (o de la omisión). */
  real: FechaHora;
  temperaturaC: string;
  punto: string;
  instrumentoId: string;
  instrumentoCodigo: string;
  condicion: string;
  detalleCondicion: string;
  /** No realizado: motivo. */
  motivo: string;
  /** Recontrol de otro control (el original queda igual). */
  recontrolDe?: string;
  fueraDeRango: boolean;
  incidenciaId?: string;
  registro: Digitacion;
}

/** Pantalla 06 · Separación y fin físico. */
export interface SeparacionMaceracion {
  decision: { texto: string; hora: FechaHora; motivo: string; firma: FirmaRol };
  equipoId: string;
  receptorId: string;
  inicio: FechaHora;
  metodo: string;
  fin: FechaHora;
  verificadorId: string;
  completa: boolean | null;
  /** Entrega del líquido al receptor (L declarados, con su fuente). */
  liquidoL: string;
  fuenteLiquido: string;
  /** Destino y responsable de los sólidos (el resto del tanque). */
  destinoSolidos: string;
  responsableSolidos: string;
  limpieza: string;
  /** «Registrar fin físico». */
  registro: Digitacion | null;
  /** Calculados al registrar (se conservan para el informe). */
  duracionMin: number | null;
  evaluacionTemporal: string;
  solidosL: number | null;
  movimientoIds: string[];
  incidenciaIds: string[];
}

export type ResultadoOperativo = "conforme" | "desviacion_evaluada" | "pendiente";
export const NOMBRE_RESULTADO: Record<ResultadoOperativo, string> = {
  conforme: "Conforme",
  desviacion_evaluada: "Desviación evaluada",
  pendiente: "Pendiente de evaluación",
};
export type DisposicionProducto = "continuar" | "retener";
export const NOMBRE_DISPOSICION: Record<DisposicionProducto, string> = {
  continuar: "Continuar",
  retener: "Retener hasta revisión",
};

/** Pantalla 07 · evaluación de Calidad (las anteriores se conservan). */
export interface EvaluacionMaceracion {
  id: string;
  resultado: ResultadoOperativo;
  fundamento: string;
  disposicion: DisposicionProducto;
  responsableSeguimiento: string;
  seguimiento: string;
  /** Desviaciones a la vista al evaluar. */
  desviaciones: string[];
  firma: FirmaRol;
  fecha: string;
}

/** Estado analítico del metanol (independiente del cierre operativo). */
export type EstadoMetanol = "pendiente" | "validado" | "observado";
export const NOMBRE_ESTADO_METANOL: Record<EstadoMetanol, string> = { pendiente: "Pendiente", validado: "Validado", observado: "Observado" };

/** Etapa de muestreo fija según el SW. */
export const ETAPA_MUESTREO_METANOL = "Vino terminado antes del envasado";
/** Volumen de muestra según el SW (se confirma la toma real). */
export const VOLUMEN_MUESTRA_METANOL_ML = "250";

/** Pantalla 07 · seguimiento del metanol (cada registro se conserva; las repeticiones no sobrescriben). */
export interface RegistroMetanol {
  id: string;
  estado: EstadoMetanol;
  /** Código único de la muestra (no se duplica entre fichas). */
  idMuestra: string;
  /** Volumen real tomado (mL) y confirmación de toma y etiqueta. */
  volumenMl: string;
  tomaConfirmada: boolean;
  muestreo: { punto: string; fecha: FechaHora; muestreador: string; etiqueta: string; entrega: string; receptor: string };
  /** mg/L del informe validado; vacío mientras está pendiente (nunca 0 ni calculado desde el tiempo). */
  resultadoMgL: string;
  informe: string;
  metodo: string;
  laboratorio: string;
  /** AAAA-MM-DD */
  fechaAnalisis: string;
  /** Observado: qué se observa del resultado. */
  observacion: string;
  /** Especificación vigente de Calidad (máximo, mg/L); vacío = sin definir. */
  especificacion: string;
  registro: Digitacion;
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
  inicio: InicioMaceracion;
  vigilancia: { controles: ControlTemperatura[] };
  separacion: SeparacionMaceracion;
  evaluaciones: EvaluacionMaceracion[];
  metanol: RegistroMetanol[];
  /** Correcciones de datos ya registrados (valor anterior y nuevo, motivo, autor). */
  enmiendas?: Enmienda[];
  cancelacion?: { motivo: string; por: FirmaHecho; fecha: string };
  creadoEn: string;
  updatedAt: string;
  demo?: boolean;
}
