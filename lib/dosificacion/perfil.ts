// ============================================================
// Perfil «Parámetros de Dosificación» (SW DOS 01 v0.9, ficha
// «Parámetros del módulo Dosificación»). Enología lo define y aprueba
// por producto y etapa; cada operación guarda la versión que usó.
// Ningún valor viene precargado: vacío = por definir (nunca cero).
// Sin parámetros completos se puede muestrear y analizar, pero la
// autorización de la dosis queda bloqueada.
// ============================================================
import { validarNumero } from "@/lib/recepcion/validacion";
import type { DefinicionPerfil } from "@/lib/operacion/perfiles";

const n = (t: string | undefined) => validarNumero(t ?? "", { min: 0, max: 100000 }).valor;

export const PERFIL_DOSIFICACION: DefinicionPerfil = {
  tipo: "dosificacion",
  nombre: "Parámetros de Dosificación",
  prefijo: "PD",
  rolesAprobacion: ["Enología"],
  rolesEdicion: ["Enología"],
  descripcion:
    "Enología define y aprueba el perfil por producto y etapa (valores iniciales: Borgoña blanco semiseco, maceración; variedad Borgoña Blanca). La referencia propuesta de pH es 3,00 a 3,40, incluidos los extremos; Enología valida el intervalo y fija el objetivo de trabajo dentro de él. Los límites de AT de maceración se escriben aquí: no se usa el rango de Recepción.",
  campos: [
    { clave: "corrector", etiqueta: "Corrector real (producto, marca y ficha)", tipo: "texto", requerido: true, ayuda: "Propuesto: ácido L(+) tartárico en polvo; indicar marca, formulación, ficha técnica y FDS" },
    { clave: "phMin", etiqueta: "pH mínimo del intervalo", tipo: "numero", requerido: true, min: 0, max: 14, ayuda: "Referencia propuesta: 3,00 (incluido)" },
    { clave: "phMax", etiqueta: "pH máximo del intervalo", tipo: "numero", requerido: true, min: 0, max: 14, ayuda: "Referencia propuesta: 3,40 (incluido)" },
    { clave: "phObjetivo", etiqueta: "pH objetivo de trabajo", tipo: "numero", requerido: true, min: 0, max: 14, ayuda: "Dentro del intervalo adoptado" },
    { clave: "atMin", etiqueta: "AT mínima", tipo: "numero", unidad: "g/L", requerido: true, ayuda: "g/L como ácido tartárico; no usar el rango de Recepción" },
    { clave: "atMax", etiqueta: "AT máxima", tipo: "numero", unidad: "g/L", requerido: true, ayuda: "g/L como ácido tartárico" },
    { clave: "metodoAT", etiqueta: "Método y punto final de titulación de AT", tipo: "texto", requerido: true },
    { clave: "muestreo", etiqueta: "Muestreo inicial y posterior (ruta, puntos y profundidades)", tipo: "texto", requerido: true },
    { clave: "viaValvula", etiqueta: "¿Muestreo por válvula autorizado?", tipo: "sino", requerido: true, ayuda: "Ruta A: válvula habilitada y representativa" },
    { clave: "puntoValvula", etiqueta: "Válvula: punto de acceso aprobado", tipo: "texto", requerido: false, ayuda: "Obligatorio si la válvula está autorizada" },
    { clave: "criterioPurga", etiqueta: "Válvula: criterio de purga", tipo: "texto", requerido: false, ayuda: "Obligatorio si la válvula está autorizada; la purga no forma parte de la muestra" },
    { clave: "viaAlturas", etiqueta: "¿Muestreo por alturas autorizado?", tipo: "sino", requerido: true, ayuda: "Ruta B: inmersión por alturas" },
    { clave: "profSup", etiqueta: "Alturas: profundidad aprobada SUP", tipo: "texto", requerido: false, ayuda: "Vacío = punto no previsto. Referencia desde la superficie: 1/6 de la profundidad del líquido" },
    { clave: "profMed", etiqueta: "Alturas: profundidad aprobada MED", tipo: "texto", requerido: false, ayuda: "Vacío = punto no previsto. Referencia: 1/2" },
    { clave: "profInf", etiqueta: "Alturas: profundidad aprobada INF", tipo: "texto", requerido: false, ayuda: "Vacío = punto no previsto. Referencia: 5/6; no es el sedimento del fondo" },
    { clave: "volumenMuestraMl", etiqueta: "Cantidad de muestra solicitada por Laboratorio (por punto)", tipo: "numero", unidad: "mL", requerido: true, min: 1 },
    { clave: "mezclaPrevia", etiqueta: "¿El muestreo requiere mezcla previa?", tipo: "sino", requerido: true },
    { clave: "entregaMuestras", etiqueta: "Condición y plazo de entrega a Laboratorio", tipo: "texto", requerido: true },
    { clave: "homogeneidadPh", etiqueta: "Homogeneidad: diferencia máxima de pH entre puntos", tipo: "numero", unidad: "pH", requerido: true },
    { clave: "homogeneidadAt", etiqueta: "Homogeneidad: diferencia máxima de AT entre puntos", tipo: "numero", unidad: "g/L", requerido: true },
    { clave: "topeEnsayo", etiqueta: "Tope autorizado del ensayo", tipo: "numero", unidad: "g/L", requerido: true, ayuda: "La serie hasta 2,00 g/L del procedimiento no es un límite legal universal" },
    { clave: "metodoVolumen", etiqueta: "Método para determinar los litros de mosto", tipo: "texto", requerido: true },
    { clave: "toleranciaPesaje", etiqueta: "Tolerancia de pesaje", tipo: "numero", unidad: "g", requerido: true },
    { clave: "recetaMosto", etiqueta: "¿La ficha del producto permite 10 kg de mosto por kg de ácido?", tipo: "sino", requerido: true },
    { clave: "receta", etiqueta: "Receta real y criterio de disolución", tipo: "texto", requerido: true },
    { clave: "incorporacion", etiqueta: "Equipo, punto y ritmo de incorporación", tipo: "texto", requerido: true },
    { clave: "mezcla", etiqueta: "Ciclo y parámetros de mezcla", tipo: "texto", requerido: true },
    { clave: "tiempoMezclaMin", etiqueta: "Tiempo de mezcla establecido", tipo: "minutos", unidad: "min", requerido: true, min: 1, ayuda: "Validado para el tanque y la matriz; no es un tiempo universal" },
    { clave: "controlPosterior", etiqueta: "Momento del control posterior y seguimiento", tipo: "texto", requerido: true },
    { clave: "esperaControlMin", etiqueta: "Espera entre el fin de la mezcla y el control posterior", tipo: "minutos", unidad: "min", requerido: true, ayuda: "La app muestra a qué hora tocan las muestras posteriores" },
  ],
  validar: (v) => {
    const e: string[] = [];
    const mi = n(v.phMin);
    const ob = n(v.phObjetivo);
    const ma = n(v.phMax);
    if (mi !== null && ma !== null && mi > ma) e.push("El pH mínimo no puede superar el máximo");
    else if (mi !== null && ob !== null && ma !== null && !(mi <= ob && ob <= ma)) e.push("El pH objetivo debe estar dentro del intervalo");
    const ai = n(v.atMin);
    const aa = n(v.atMax);
    if (ai !== null && aa !== null && ai > aa) e.push("La AT mínima no puede superar la máxima");
    if (v.viaValvula === "No" && v.viaAlturas === "No") e.push("Autorice al menos una vía de muestreo");
    if (v.viaValvula === "Sí" && !(v.puntoValvula ?? "").trim()) e.push("Indique el punto de acceso de la válvula");
    if (v.viaValvula === "Sí" && !(v.criterioPurga ?? "").trim()) e.push("Indique el criterio de purga de la válvula");
    if (v.viaAlturas === "Sí" && ["profSup", "profMed", "profInf"].filter((k) => (v[k] ?? "").trim()).length < 2) e.push("Por alturas: indique al menos dos profundidades (SUP, MED o INF)");
    const tope = n(v.topeEnsayo);
    if (tope !== null && tope <= 0) e.push("El tope del ensayo debe ser positivo");
    return e;
  },
};

/** Número de un valor del perfil (null si vacío o no válido). */
export function valorPerfil(valores: Record<string, string>, clave: string): number | null {
  return validarNumero(valores[clave] ?? "", {}).valor;
}
