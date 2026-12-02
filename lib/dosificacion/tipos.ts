// ============================================================
// Ficha de Dosificación (una por operación del tanque; DOS-0001).
// Registros vinculados por el código y el tanque: Parámetros (copia
// de la versión usada), Ficha, Ensayo, Orden e Incidencias.
// En esta ronda se construyen las pantallas 1, 4, 5, 8 y 9; las demás
// (2, 3, 6, 7 y 10–14) llegan en las sub-fases 3b–3d y, por ahora,
// solo se muestran con los datos DEMO.
// ============================================================
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import type { PerfilUsado } from "@/lib/operacion/perfiles";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import type { FechaHora } from "@/lib/maceracion/tiempo";

export type EstadoDosificacion =
  | "borrador"
  | "en_analisis"
  | "evaluacion_pendiente"
  | "ensayo_autorizado"
  | "otro_tratamiento"
  | "sin_correccion"
  | "dosis_seleccionada"
  | "orden_en_revision"
  | "orden_revisada"
  | "orden_autorizada";

export const NOMBRE_ESTADO_DOSIFICACION: Record<EstadoDosificacion, string> = {
  borrador: "Borrador",
  en_analisis: "En análisis",
  evaluacion_pendiente: "Evaluación pendiente",
  ensayo_autorizado: "Ensayo autorizado",
  otro_tratamiento: "Evaluar otro tratamiento",
  sin_correccion: "Sin corrección de acidez",
  dosis_seleccionada: "Dosis seleccionada",
  orden_en_revision: "Orden en revisión",
  orden_revisada: "Orden revisada",
  orden_autorizada: "Orden autorizada",
};

export interface Digitacion {
  por: FirmaHecho;
  /** ISO: hora en que se guardó. */
  fecha: string;
}

/** Lote de origen del tanque (de los movimientos o vinculado a mano). */
export interface LoteOrigen {
  loteId: string;
  codigoLote: string;
  /** L documentados por los movimientos (null si se vinculó a mano o no se puede separar). */
  litros: number | null;
  vinculo: "movimientos" | "manual";
}

/** Pantalla 3 (sub-fase 3b): una toma. */
export interface MuestraDos {
  id: string;
  codigo: string;
  punto: "Válvula" | "SUP" | "MED" | "INF";
  profundidad: string;
  cantidadMl: string;
  fecha: FechaHora;
  responsable: string;
}

export type PuntoAnalisis = "Válvula" | "SUP" | "MED" | "INF" | "Trabajo";

/** Pantalla 4: un resultado (se conserva; la repetición es otra fila). */
export interface AnalisisDos {
  id: string;
  muestra: string;
  punto: PuntoAnalisis;
  ph: string;
  /** g/L como ácido tartárico. */
  at: string;
  temperatura: string;
  metodo: string;
  puntoFinal: string;
  informe: string;
  resultado: "valido" | "confirmar";
  /** Repetición de otro resultado (el original queda igual). */
  repiteDe?: string;
  registro: Digitacion;
}

export type TipoDecision = "sin_correccion" | "ensayo" | "otro_tratamiento" | "pendiente";
export const NOMBRE_DECISION: Record<TipoDecision, string> = {
  sin_correccion: "Sin corrección de acidez",
  ensayo: "Realizar ensayo de acidificación",
  otro_tratamiento: "Evaluar otro tratamiento",
  pendiente: "Evaluación pendiente",
};

/** Pantalla 5: decisión de Enología (las anteriores se conservan). */
export interface DecisionDos {
  id: string;
  tipo: TipoDecision;
  /** Mensaje que mostraba la app al decidir. */
  sugerencia: string;
  phUsado: string;
  atUsado: string;
  motivo: string;
  siguienteAccion: string;
  firma: FirmaRol;
}

/** Pantalla 8: control sin ácido o dosis candidata. */
export interface CandidataDos {
  id: string;
  control: boolean;
  /** g/L, del ensayo (0 en el control). */
  dosis: string;
  ph: string;
  at: string;
  momento: FechaHora;
  porcionNueva: boolean;
  registro: Digitacion;
}

export interface SeleccionDos {
  candidataId: string;
  dosisGL: number;
  informe: string;
  motivo: string;
  firma: FirmaRol;
}

/** Datos de los que depende la orden: si cambian, se revisa y se autoriza otra vez. */
export interface BaseOrden {
  tanqueId: string;
  volumenL: number;
  etapa: string;
  productoId: string;
  dosisGL: number;
  perfil: string;
}

export interface FichaDosificacion {
  version: 1;
  id: string;
  /** DOS-0001 */
  codigo: string;
  estado: EstadoDosificacion;
  pantalla: number;
  identificacion: {
    tanqueId: string;
    tanqueConfirmado: boolean;
    variedad: string;
    productoId: string;
    etapa: string;
    condicionSolidos: string;
    fermentacionIniciada: boolean | null;
    lotes: LoteOrigen[];
    volumenL: string;
    metodoVolumen: string;
    /** AAAA-MM-DD */
    fecha: string;
    registradoPor: FirmaHecho;
  };
  parametros: { perfil: PerfilUsado | null };
  /** Pantalla 2 (3b). */
  preparacion: { checks: Record<string, boolean>; faltante: string; confirmadoPor: Digitacion | null };
  /** Pantalla 3 (3b). */
  muestreo: { via: "valvula" | "alturas" | ""; muestras: MuestraDos[]; entrega: (Digitacion & { condicion: string }) | null };
  analisis: AnalisisDos[];
  decisiones: DecisionDos[];
  /** Pantalla 6 (3b). */
  solucion: { loteProducto: string; identificacion: string; responsable: string; vigencia: string; preparada: Digitacion | null } | null;
  /** Pantalla 7 (3b): fila n = n incrementos de 25 µL. */
  ensayo: { filas: { n: number; ph: string; hora: FechaHora; por: string }[]; motivoFin: string; finalizado: Digitacion | null } | null;
  candidatas: CandidataDos[];
  seleccion: SeleccionDos | null;
  orden: {
    loteProducto: string;
    envio: Digitacion | null;
    revision: { firma: FirmaRol; nota: string; base: BaseOrden } | null;
    autorizacion: { firma: FirmaRol; base: BaseOrden } | null;
  };
  creadoEn: string;
  updatedAt: string;
  demo?: boolean;
}
