// ============================================================
// Valores vacíos de las pantallas 04 a 07 y normalización de las
// fichas guardadas antes de la sub-fase 2b (sin esos bloques).
// ============================================================
import type { InicioMaceracion, Maceracion, SeparacionMaceracion } from "./tipos";

export function inicioVacio(): InicioMaceracion {
  return {
    primerContacto: "",
    fuente: "",
    detalleFuente: "",
    desconocido: false,
    motivoDesconocido: "",
    inicioCarga: "",
    finCarga: "",
    cantidadRealL: "",
    metodoMedicion: "",
    cierreConfirmado: null,
    registro: null,
    incidenciaIds: [],
  };
}

export function separacionVacia(): SeparacionMaceracion {
  return {
    decision: { texto: "", hora: "", motivo: "", firma: { nombre: "", rol: "", fecha: "" } },
    equipoId: "",
    receptorId: "",
    inicio: "",
    metodo: "",
    fin: "",
    verificadorId: "",
    completa: null,
    liquidoL: "",
    fuenteLiquido: "",
    destinoSolidos: "",
    responsableSolidos: "",
    limpieza: "",
    registro: null,
    duracionMin: null,
    evaluacionTemporal: "",
    solidosL: null,
    movimientoIds: [],
    incidenciaIds: [],
  };
}

/** Completa los bloques que faltan en fichas antiguas (no cambia los datos existentes). */
export function normalizarMaceracion(m: Maceracion): Maceracion {
  const x = m as Partial<Maceracion> & Maceracion;
  return {
    ...m,
    inicio: { ...inicioVacio(), ...(x.inicio ?? {}) },
    vigilancia: { controles: x.vigilancia?.controles ?? [] },
    separacion: { ...separacionVacia(), ...(x.separacion ?? {}) },
    evaluaciones: x.evaluaciones ?? [],
    metanol: x.metanol ?? [],
  };
}
