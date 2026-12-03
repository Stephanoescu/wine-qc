// ============================================================
// Valores vacíos de las pantallas 10–14 de Dosificación (sub-fase 3c).
// Las fichas guardadas antes de la 3c se completan con ellos al leerse.
// ============================================================
import type { CierreDos, IncorporacionDos, MuestreoDos, PosteriorDos, PreparacionCorrector } from "./tipos";

export const PESAJE_VACIO: PreparacionCorrector = { pesajes: [], densidad: null, mostoKg: "", recipiente: "", checks: {}, lista: null };
export const INCORPORACION_VACIA: IncorporacionDos = { checks: {}, verificacion: null, inicio: null, interrupciones: [], fin: null, conciliacion: null };
export const MEZCLA_VACIA: { ciclos: [] } = { ciclos: [] };
export const POSTERIOR_VACIO: PosteriorDos = { muestreo: null, analisis: [], evaluacionSolicitada: null, decision: null };
export const CIERRE_VACIO: CierreDos = { checks: {}, confirmacion: null, firma: null, anulados: [] };
export const MUESTREO_VACIO: MuestreoDos = { via: "", checks: {}, muestras: [], entregas: [], recepciones: [] };
