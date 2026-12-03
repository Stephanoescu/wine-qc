// ============================================================
// Ficha de Trasiego (una por transferencia; TRA-0001). Un lote puede
// tener varios trasiegos, pero cada transferencia tiene su ID.
// Pantallas 01 a 07; la 03 (limpieza) y la 04 (montaje) desde la
// sub-fase 4b, con el No original y su corrección conservados.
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

// ─────────────────────────────────────────
// 03 · Limpieza de los equipos (sub-fase 4b)
// ─────────────────────────────────────────
export type RolEquipoTra = "receptor" | "manguera" | "bomba" | "accesorio";
export const NOMBRE_ROL_EQUIPO: Record<RolEquipoTra, string> = { receptor: "Receptor", manguera: "Manguera", bomba: "Bomba", accesorio: "Accesorio" };

/** Referencia de limpieza del catálogo consultada al registrar (manguera y bomba). */
export interface ReferenciaConsultada {
  codigo: string;
  vigente: boolean;
  /** «Vigente hasta 15/12/2026», «Venció el …», «Sin registro». */
  detalle: string;
}

/** Una comprobación registrada (la original o una reinspección). No se edita después. */
export interface ComprobacionLimpieza {
  id: string;
  /** Hora real de la comprobación. */
  hora: FechaHora;
  /** Limpio y sin residuos. */
  limpio: boolean;
  /** Inspección física: sin suciedad, residuos ni daños visibles. */
  inspeccion: boolean;
  /** Solo el receptor: tapa y juntas íntegras. */
  tapaJuntas: boolean | null;
  /** Solo el receptor: venteos y alivios operativos. */
  venteos: boolean | null;
  /** Código o fecha del registro de limpieza vigente (se referencia, no se sustituye). */
  registroLimpieza: string;
  responsableLimpieza: string;
  catalogo: ReferenciaConsultada | null;
  /** Reinspección: hallazgo al que responde (la original no lo tiene). */
  hallazgoId?: string;
  registro: Digitacion;
}

/** Hallazgo de la preparación: se corrige antes de que circule vino (no es incidencia). */
export interface HallazgoPreparacion {
  id: string;
  hallazgo: string;
  /** Limpieza o corrección solicitada. */
  accion: string;
  hora: FechaHora;
  responsable: string;
  registro: Digitacion;
}

export interface EquipoLimpiezaTra {
  id: string;
  rol: RolEquipoTra;
  /** Tanque o equipo del catálogo; vacío en un accesorio. */
  equipoId: string;
  /** «Receptor T-06», «Manguera MAN-02», «Acoples y juntas ACC-01». */
  nombre: string;
  comprobaciones: ComprobacionLimpieza[];
  hallazgos: HallazgoPreparacion[];
  /** Reemplazado antes de validar: se conserva su historial, no cuenta. */
  retirado?: boolean;
}

// ─────────────────────────────────────────
// 04 · Montaje y preparación (sub-fase 4b)
// ─────────────────────────────────────────
export type ClaveMontaje =
  | "mangueraAlimentaria"
  | "mangueraSinDanos"
  | "mangueraLongitud"
  | "mangueraJuntas"
  | "bombaSinDanos"
  | "bombaFunciona"
  | "rutaCorrecta"
  | "acoplesFirmes"
  | "juntasCompletas"
  | "ramalesCerrados"
  | "lineaPreparada"
  | "descargaFijada"
  | "sinAireacion";

/** Una respuesta Sí/No registrada; un Sí después de un No lleva la corrección. */
export interface RespuestaMontaje {
  valor: boolean;
  correccion: string;
  por: FirmaHecho;
  /** ISO de registro. */
  fecha: string;
  /** Manguera o bomba a la que se refiere (si cambia el equipo, se responde de nuevo). */
  equipoId?: string;
}

export interface MontajeTra {
  /** Referencia de arranque y parada de la bomba (p. ej. IT-BOM-01). */
  instruccionBomba: string;
  entrada: "inferior" | "superior" | "";
  respuestas: Partial<Record<ClaveMontaje, RespuestaMontaje[]>>;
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
  /** Pantalla 03: una tarjeta por equipo, con sus comprobaciones y hallazgos. */
  limpieza: { equipos: EquipoLimpiezaTra[] };
  /** Pantalla 04: manguera y bomba son las de la 03. */
  montaje: MontajeTra;
  /** «Validar preparación» (pantalla 04): revisa 01–04. */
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
