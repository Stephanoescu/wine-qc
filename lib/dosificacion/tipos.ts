// ============================================================
// Ficha de Dosificación (una por operación del tanque; DOS-0001).
// Registros vinculados por el código y el tanque: Parámetros (copia
// de la versión usada), Ficha, Ensayo, Orden e Incidencias.
// Pantallas 1–9 construidas (3a y 3b); 10–14 llegan en las sub-fases
// 3c y 3d y, por ahora, solo se muestran en la barra de progreso.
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

/** Pantalla 2: un instrumento, material o condición del puesto (ausente = pendiente). */
export interface ItemPreparacion {
  estado: "ok" | "falta";
  /** Elemento faltante (obligatorio con «Falta»). */
  comentario: string;
  por: FirmaHecho;
  /** ISO */
  fecha: string;
  /** Faltante anterior que luego se resolvió (se conserva). */
  faltaAnterior?: { comentario: string; por: FirmaHecho; fecha: string };
}

export type PuntoMuestra = "Válvula" | "SUP" | "MED" | "INF";

/** Pantalla 3: una toma (la repetición es otra toma; la anterior se conserva). */
export interface MuestraDos {
  id: string;
  codigo: string;
  punto: PuntoMuestra;
  /** Profundidad real (alturas) o punto de acceso (válvula). */
  profundidad: string;
  cantidadMl: string;
  /** Hora real de la toma. */
  fecha: FechaHora;
  responsable: string;
  /** Criterio de purga aplicado (válvula). */
  purga?: string;
  /** Checks de la toma al registrarla. */
  checks?: Record<string, boolean>;
  repiteDe?: string;
  registro?: Digitacion;
}

/** «Entregar a Laboratorio» (con los checks de cierre). */
export interface EntregaMuestras {
  id: string;
  muestras: string[];
  accesoCerrado: boolean;
  rotuladas: boolean;
  por: FirmaHecho;
  fecha: string;
}

/** Laboratorio confirma recepción, condición y hora; marca las muestras no válidas. */
export interface RecepcionMuestras {
  id: string;
  entregaId: string;
  hora: FechaHora;
  condicion: string;
  noValidas: { muestraId: string; motivo: string }[];
  por: FirmaHecho;
  fecha: string;
}

/** Pantalla 7: fila n = n incrementos de 25 µL (n = 0: sin adición). ph vacío = lectura pendiente. */
export interface FilaEnsayo {
  n: number;
  /** Adición realizada (no existe en la fila «Sin adición»). */
  adicion?: { hora: FechaHora; por: string };
  ph: string;
  /** Hora de la lectura estable. */
  hora: FechaHora;
  por: string;
  observacion?: string;
}

export type TipoFinEnsayo = "objetivo" | "tope" | "revision";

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
  /** Pantalla 2 (por id de ITEMS_PREPARACION). */
  preparacion: { items: Record<string, ItemPreparacion> };
  /** Pantalla 3. */
  muestreo: {
    via: "valvula" | "alturas" | "";
    /** Checks de la toma en curso (se reinician al entregar). */
    checks: Record<string, boolean>;
    muestras: MuestraDos[];
    entregas: EntregaMuestras[];
    recepciones: RecepcionMuestras[];
  };
  analisis: AnalisisDos[];
  decisiones: DecisionDos[];
  /** Pantalla 6 (uso de laboratorio). */
  solucion: {
    loteProducto: string;
    identificacion: string;
    responsable: string;
    vigencia: string;
    checks: Record<string, boolean>;
    /** ¿Concentración distinta de 50 % m/v? Sí = revisión del protocolo. */
    concentracionDistinta: boolean | null;
    preparada: Digitacion | null;
  } | null;
  /** Pantalla 7. */
  ensayo: { filas: FilaEnsayo[]; tipoFin?: TipoFinEnsayo; motivoFin: string; finalizado: Digitacion | null } | null;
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
