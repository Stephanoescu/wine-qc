// ============================================================
// Ficha de Trasiego (una por transferencia; TRA-0001). Un lote puede
// tener varios trasiegos, pero cada transferencia tiene su ID.
// En esta ronda se construyen las pantallas 01, 02, 05, 06 y 07; la
// 03 (limpieza) y la 04 (montaje) llegan en la sub-fase 4b y, por
// ahora, solo se muestran con los datos DEMO.
// El estado analítico (acidez volátil) es independiente del operativo.
// ============================================================
import type { FechaHora } from "@/lib/maceracion/tiempo";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import type { FirmaRol } from "@/lib/trituracion/tipos";

export type EstadoTrasiego =
  | "borrador"
  | "preparacion_validada"
  | "en_ejecucion"
  | "pausada"
  | "finalizacion_fisica"
  | "pendiente_evaluacion"
  | "cerrada"
  | "no_ejecutado";

export const NOMBRE_ESTADO_TRASIEGO: Record<EstadoTrasiego, string> = {
  borrador: "Borrador",
  preparacion_validada: "Preparación validada",
  en_ejecucion: "En ejecución",
  pausada: "Pausada",
  finalizacion_fisica: "Finalización física",
  pendiente_evaluacion: "Pendiente de evaluación",
  cerrada: "Cerrada",
  no_ejecutado: "No ejecutado",
};

export interface Digitacion {
  por: FirmaHecho;
  /** ISO: hora de registro (distinta de la hora real). */
  fecha: string;
}

export type MomentoControl = "inicio" | "cincuenta" | "final_previo";
export const NOMBRE_MOMENTO: Record<MomentoControl, string> = { inicio: "Inicio", cincuenta: "50 %", final_previo: "Final previo" };

export type ClaveRespuesta = "descargaEstable" | "sinCaidaLibre" | "sinSalpicaduras" | "conexionesSinAnomalias";

/** Pantalla 05: tarjeta de control (el original se conserva; un recontrol es otra fila). */
export interface ControlTrasiego {
  id: string;
  momento: MomentoControl;
  tipo: "control" | "no_realizado";
  /** Hora real del control (o del registro de la omisión). */
  hora: FechaHora;
  /** Lectura acumulada del contador (L). */
  lectura: string;
  respuestas: Record<ClaveRespuesta, boolean | null>;
  motivo: string;
  recontrolDe?: string;
  incidenciaId?: string;
  registro: Digitacion;
}

/** Pausa abierta por una incidencia (parada física) y su reanudación. */
export interface PausaTrasiego {
  id: string;
  inicio: FechaHora;
  incidenciaId: string;
  motivo: string;
  reanudacion: { hora: FechaHora; autorizacion: string; verificacion: string; registro: Digitacion } | null;
}

export type ResultadoTrasiego = "conforme" | "desviacion_corregida" | "pendiente" | "no_ejecutado";
export const NOMBRE_RESULTADO_TRASIEGO: Record<ResultadoTrasiego, string> = {
  conforme: "Conforme",
  desviacion_corregida: "Desviación corregida",
  pendiente: "Pendiente",
  no_ejecutado: "No ejecutado",
};

export interface EvaluacionTrasiego {
  id: string;
  resultado: ResultadoTrasiego;
  fundamento: string;
  evidencia: string;
  disposicion: "continuar" | "retener";
  destino: string;
  responsable: string;
  proximaRevision: string;
  desviaciones: string[];
  firma: FirmaRol;
}

export type EstadoAV = "pendiente" | "solicitado" | "disponible" | "observado";
export const NOMBRE_ESTADO_AV: Record<EstadoAV, string> = { pendiente: "Pendiente", solicitado: "Solicitado", disponible: "Disponible", observado: "Observado" };

/** Seguimiento de acidez volátil (cada registro se conserva; un análisis posterior no sobrescribe). */
export interface SeguimientoAV {
  id: string;
  estado: EstadoAV;
  muestra: string;
  tanqueId: string;
  fechaHora: FechaHora;
  responsable: string;
  solicitud: string;
  informe: string;
  metodo: string;
  laboratorio: string;
  fechaAnalisis: string;
  /** g/L como ácido acético; vacío mientras no hay informe (nunca 0). */
  resultado: string;
  /** Especificación vigente de Calidad (g/L como ácido acético, máximo); vacío = sin definir. */
  especificacion: string;
  registro: Digitacion;
}

export interface FichaTrasiego {
  version: 1;
  id: string;
  /** TRA-0001 */
  codigo: string;
  estado: EstadoTrasiego;
  pantalla: number;
  identificacion: {
    loteId: string;
    codigoLote: string;
    productoId: string;
    orden: string;
    ejecutorId: string;
    registradoPor: FirmaHecho;
    identidadVerificada: boolean | null;
    puestoListo: boolean | null;
    observacion: string;
  };
  tanques: {
    origenId: string;
    receptorId: string;
    coincidenOrden: boolean | null;
    programadoL: string;
    disponibleOrigenL: string;
    limiteReceptorL: string;
    contenidoReceptorL: string;
    fuenteInventario: string;
    receptor: "vacio" | "ocupado" | "";
    loteReceptor: string;
    autorizacionCalidad: string;
    contadorId: string;
    contadorLegible: boolean | null;
  };
  /** Pantalla 03 (4b): por equipo. */
  limpieza: { equipos: { equipoId: string; nombre: string; limpio: boolean; registro: string; responsable: string; inspeccion: boolean }[]; tapaJuntas: boolean; venteos: boolean } | null;
  /** Pantalla 04 (4b). */
  montaje: { mangueraId: string; bombaId: string; rutaConexiones: boolean; entrada: "inferior" | "superior"; descargaFijada: boolean; sinAireacion: boolean } | null;
  /** «Preparación validada» (pantalla 04). */
  validacion: Digitacion | null;
  transferencia: {
    inicioReal: FechaHora;
    lecturaInicial: string;
    inicio: Digitacion | null;
    lecturaActual: string;
    controles: ControlTrasiego[];
    pausas: PausaTrasiego[];
  };
  cierre: {
    finFlujo: FechaHora;
    lecturaFinal: string;
    ceseFlujo: boolean | null;
    motivoParada: string;
    cierreReceptor: FechaHora;
    receptorCerrado: boolean | null;
    origenProtegido: "si" | "no" | "no_aplica" | "";
    motivoDiferencia: string;
    observaciones: string;
    noEjecutado: boolean;
    motivoNoEjecutado: string;
    /** «Enviar a Calidad». */
    registro: Digitacion | null;
    volumenRealL: number | null;
    movimientoIds: string[];
  };
  revision: {
    evaluaciones: EvaluacionTrasiego[];
    av: SeguimientoAV[];
    cierre: { firma: FirmaRol } | null;
  };
  creadoEn: string;
  updatedAt: string;
  demo?: boolean;
}
