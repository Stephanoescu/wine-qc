// ============================================================
// Ficha de Dosificación (una por operación del tanque; DOS-0001).
// Registros vinculados por el código y el tanque: Parámetros (copia
// de la versión usada), Ficha, Ensayo, Orden e Incidencias.
// Pantallas 1–9 (sub-fases 3a y 3b) y 10–14 (3c): pesaje y preparación,
// incorporación, mezcla, control posterior y cierre.
// ============================================================
import type { Enmienda } from "@/lib/operacion/enmiendas";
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
  | "orden_autorizada"
  | "preparacion_lista"
  | "en_incorporacion"
  | "conciliacion_pendiente"
  | "incorporada"
  | "mezcla_pendiente_evaluacion"
  | "mezcla_registrada"
  | "control_posterior"
  | "retenida"
  | "continuacion_autorizada"
  | "cerrada";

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
  preparacion_lista: "Preparación lista",
  en_incorporacion: "En incorporación",
  conciliacion_pendiente: "Pendiente de conciliación",
  incorporada: "Incorporada",
  mezcla_pendiente_evaluacion: "Mezcla pendiente de evaluación",
  mezcla_registrada: "Mezcla registrada",
  control_posterior: "En control posterior",
  retenida: "Retenida para evaluación",
  continuacion_autorizada: "Continuación autorizada",
  cerrada: "Cerrada",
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

/** Pantalla 3 (y 13 con prefijo «MP»): plan, tomas, entregas y recepciones. */
export interface MuestreoDos {
  via: "valvula" | "alturas" | "";
  /** Checks de la toma en curso (se reinician al entregar). */
  checks: Record<string, boolean>;
  muestras: MuestraDos[];
  entregas: EntregaMuestras[];
  recepciones: RecepcionMuestras[];
  /** Prefijo de los códigos (M por omisión; MP en el control posterior). */
  prefijo?: string;
}

/** Hecho registrado a una hora real (FechaHora) con quién y cuándo se guardó. */
export interface HechoHora {
  hora: FechaHora;
  por: FirmaHecho;
  /** ISO: hora en que se guardó. */
  fecha: string;
}

// ─────────────────────────────────────────
// Pantalla 10 · Pesaje y preparación del corrector (actividades 15 y 16)
// ─────────────────────────────────────────
/** Un pesaje del ácido (un pesaje fuera de tolerancia se conserva y se pesa de nuevo). */
export interface PesajeAcido {
  id: string;
  /** Peso real del ácido en g. */
  gramos: string;
  balanza: string;
  checks: Record<string, boolean>;
  hora: FechaHora;
  por: FirmaHecho;
  fecha: string;
  /** «Pesaje revisado»: otra persona confirma lectura, unidad y tolerancia. */
  revision: Digitacion | null;
}

export interface PreparacionCorrector {
  pesajes: PesajeAcido[];
  /** Densidad medida por Laboratorio (kg/L), solo para ver litros. */
  densidad: { valor: string; por: FirmaHecho; fecha: string } | null;
  /** Peso real de mosto de preparación (kg). */
  mostoKg: string;
  recipiente: string;
  checks: Record<string, boolean>;
  lista: Digitacion | null;
}

// ─────────────────────────────────────────
// Pantalla 11 · Incorporación (actividad 17)
// ─────────────────────────────────────────
export type UnidadInterrupcion = "acido_g" | "preparacion_kg";

export interface InterrupcionDos {
  id: string;
  hora: FechaHora;
  motivo: string;
  /** Unidad de las cantidades (nunca se mezclan g de ácido con kg de preparación). */
  unidad: UnidadInterrupcion;
  /** Cantidad incorporada conocida hasta la interrupción. */
  conocida: string;
  remanente: string;
  perdida: string;
  incierta: boolean;
  evidencia: string;
  /** Incidencia de Dosificación creada con la interrupción. */
  incidenciaId: string;
  reanudacion: HechoHora | null;
  por: FirmaHecho;
  fecha: string;
}

export interface ConciliacionDos {
  /** g de ácido incorporados (conciliados). */
  gramos: string;
  /** Sin interrupciones: igual al peso real revisado. */
  automatica: boolean;
  motivo: string;
  /** Disposición de cada interrupción o pérdida (por id). */
  disposiciones: Record<string, string>;
  /** Firma de Enología (null si es automática). */
  firma: FirmaRol | null;
  /** Peso real del pesaje con que se concilió (si cambia, se concilia de nuevo). */
  pesoBase: string;
}

export interface IncorporacionDos {
  checks: Record<string, boolean>;
  /** Operario y revisor comparan tanque, orden y rótulo (personas distintas). */
  verificacion: { operario: Digitacion; revisor: Digitacion | null } | null;
  inicio: HechoHora | null;
  interrupciones: InterrupcionDos[];
  fin: HechoHora | null;
  conciliacion: ConciliacionDos | null;
}

// ─────────────────────────────────────────
// Pantalla 12 · Mezcla (actividad 18)
// ─────────────────────────────────────────
export interface CicloMezcla {
  id: string;
  equipo: string;
  inicio: HechoHora;
  fin: HechoHora | null;
  /** Ajustes reales si difieren de los establecidos ("" = los establecidos). */
  ajustesReales: string;
  /** ¿Hubo falla o desviación? */
  falla: boolean | null;
  descripcionFalla: string;
  incidenciaId: string;
  /** Instrucción de Enología para una mezcla adicional (después de una falla). */
  instruccion: { texto: string; firma: FirmaRol } | null;
}

// ─────────────────────────────────────────
// Pantalla 13 · Control posterior (actividad 19)
// ─────────────────────────────────────────
export type TipoContinuacion = "continuar" | "retener";

export interface PosteriorDos {
  /** null hasta «Generar muestras posteriores». */
  muestreo: MuestreoDos | null;
  analisis: AnalisisDos[];
  evaluacionSolicitada: { incidenciaId: string; por: FirmaHecho; fecha: string } | null;
  decision: { tipo: TipoContinuacion; motivo: string; siguienteControl: string; firma: FirmaRol } | null;
}

// ─────────────────────────────────────────
// Pantalla 14 · Cierre (actividad 20)
// ─────────────────────────────────────────
export type DisposicionCierre = "sin_correccion" | "continuar" | "retenida";

export interface FirmaCierre {
  disposicion: DisposicionCierre;
  siguienteEtapa: string;
  motivo: string;
  firma: FirmaRol;
}

export interface CierreDos {
  checks: Record<string, boolean>;
  /** Producción confirma la condición final. */
  confirmacion: Digitacion | null;
  firma: FirmaCierre | null;
  /** Cierres anulados por una corrección posterior (se conservan). */
  anulados: (FirmaCierre & { anuladoPor: string; fechaAnulacion: string })[];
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
  muestreo: MuestreoDos;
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
  /** Pantalla 10. */
  pesaje: PreparacionCorrector;
  /** Pantalla 11. */
  incorporacion: IncorporacionDos;
  /** Pantalla 12. */
  mezcla: { ciclos: CicloMezcla[] };
  /** Pantalla 13. */
  posterior: PosteriorDos;
  /** Pantalla 14. */
  cierre: CierreDos;
  /** Correcciones de datos guardados (valor anterior y nuevo). */
  enmiendas?: Enmienda[];
  /** Operación anterior del tanque de la que nace esta (nueva intervención). */
  vinculadaA?: { id: string; codigo: string };
  creadoEn: string;
  updatedAt: string;
  demo?: boolean;
}
