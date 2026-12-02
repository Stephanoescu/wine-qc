// ============================================================
// Perfil «Parámetros de maceración» (Anexo B): lo configura Enología
// con los tiempos de preparación y separación que aporta Planta; solo
// Enología aprueba. Ningún valor viene precargado: vacío = por definir.
// ============================================================
import { validarNumero } from "@/lib/recepcion/validacion";
import type { DefinicionPerfil } from "@/lib/operacion/perfiles";

const n = (t: string | undefined) => validarNumero(t ?? "", { min: -50, max: 10000 }).valor;

export const PERFIL_MACERACION: DefinicionPerfil = {
  tipo: "maceracion",
  nombre: "Parámetros de maceración",
  prefijo: "PM",
  rolesAprobacion: ["Enología"],
  rolesEdicion: ["Enología", "Producción/Planta"],
  descripcion:
    "Vista independiente para Enología (Anexo B). Enología completa tiempos, temperatura y criterios con sustento técnico y pruebas de bodega; Planta aporta los tiempos de preparación y separación. Solo después de la aprobación el perfil aparece en la lista del operario. No se genera un perfil por cada lote.",
  campos: [
    { clave: "condicion", etiqueta: "Condición de la uva", tipo: "texto", requerido: true },
    { clave: "tiempoMinimo", etiqueta: "Tiempo mínimo", tipo: "duracion", requerido: true, ayuda: "Menor duración aceptada para terminar el contacto" },
    { clave: "tiempoObjetivo", etiqueta: "Tiempo objetivo", tipo: "duracion", requerido: true, ayuda: "No se elige por costumbre ni se deduce automáticamente" },
    { clave: "tiempoMaximo", etiqueta: "Tiempo máximo", tipo: "duracion", requerido: true, ayuda: "Mayor duración autorizada" },
    { clave: "temperaturaMin", etiqueta: "Temperatura mínima", tipo: "numero", unidad: "°C", requerido: true, min: -10, max: 50 },
    { clave: "temperaturaMax", etiqueta: "Temperatura máxima", tipo: "numero", unidad: "°C", requerido: true, min: -10, max: 50 },
    { clave: "frecuenciaControl", etiqueta: "Frecuencia de control", tipo: "minutos", requerido: true, ayuda: "Cada cuántos minutos se mide" },
    { clave: "puntoMedicion", etiqueta: "Punto de medición", tipo: "texto", requerido: true },
    { clave: "metodoMedicion", etiqueta: "Método e instrumento habilitado", tipo: "texto", requerido: true },
    { clave: "separacionPrevista", etiqueta: "Separación prevista", tipo: "minutos", requerido: true, ayuda: "Planta estima con carga y rendimiento del equipo; Enología aprueba" },
    { clave: "margenPreparacion", etiqueta: "Margen de preparación", tipo: "minutos", requerido: true, ayuda: "Tiempo para alistar personal, equipo y receptor" },
    { clave: "criterio", etiqueta: "Criterio y acción antes de separar", tipo: "texto", requerido: true, ayuda: "Qué revisar antes de separar y quién autoriza" },
  ],
  validar: (v) => {
    const e: string[] = [];
    const mi = n(v.tiempoMinimo);
    const ob = n(v.tiempoObjetivo);
    const ma = n(v.tiempoMaximo);
    if (mi !== null && ob !== null && ma !== null && !(mi <= ob && ob <= ma)) e.push("Debe cumplirse mínimo ≤ objetivo ≤ máximo");
    const tmin = n(v.temperaturaMin);
    const tmax = n(v.temperaturaMax);
    if (tmin !== null && tmax !== null && tmin > tmax) e.push("La temperatura mínima no puede superar la máxima");
    return e;
  },
};

/** Minutos de un campo del perfil (null si vacío). */
export function minutosDe(valores: Record<string, string>, clave: string): number | null {
  return validarNumero(valores[clave] ?? "", { min: 0, entero: true }).valor;
}

/** Aviso previo = margen de preparación + separación prevista. */
export function avisoPrevio(valores: Record<string, string>): number | null {
  const m = minutosDe(valores, "margenPreparacion");
  const s = minutosDe(valores, "separacionPrevista");
  return m === null || s === null ? null : m + s;
}
