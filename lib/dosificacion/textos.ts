// ============================================================
// Textos del módulo Dosificación, tomados de
// docs/fuente-dosificacion-pantallas.md (las 14 pantallas) y
// docs/fuente-dosificacion-poe.md (SW DOS 01 v0.9: actividades,
// criterios y tabla de decisión 4.2).
// ============================================================

export const TITULO_DOSIFICACION = "Dosificación de correctores de acidez";

export const PANTALLAS_DOSIFICACION = [
  "Tanque",
  "Instrumentos y materiales",
  "Muestras",
  "Análisis",
  "Decisión",
  "Solución del ensayo",
  "Ensayo",
  "Dosis candidatas",
  "Cálculo y orden",
  "Pesaje y preparación",
  "Incorporación",
  "Mezcla",
  "Control posterior",
  "Cierre y reporte",
] as const;

/** Pantallas construidas en esta ronda. */
export const PANTALLAS_CONSTRUIDAS = [1, 4, 5, 8, 9] as const;

/** Sub-fase en la que llega cada pantalla pendiente. */
export const SUBFASE_PENDIENTE: Record<number, string> = { 2: "3b", 3: "3b", 6: "3b", 7: "3b", 10: "3c", 11: "3c", 12: "3d", 13: "3d", 14: "3d" };

export const MOMENTOS_DOSIFICACION = PANTALLAS_DOSIFICACION.map((p, i) => `${String(i + 1).padStart(2, "0")} · ${p}`);

export const TIPOS_INCIDENCIA_DOSIFICACION = [
  "Muestra o análisis",
  "Instrumento",
  "Producto o corrector",
  "Cálculo u orden",
  "Pesaje o preparación",
  "Interrupción de la incorporación",
  "Mezcla",
  "Acceso o seguridad",
  "Otro",
] as const;

/** Pantalla 2 (nombres cortos de la especificación). */
export const CHECKS_PREPARACION = [
  { id: "etiquetas", texto: "Etiquetas y frascos" },
  { id: "muestreador", texto: "Muestreador o válvula y descarte" },
  { id: "phmetro", texto: "Medidor de pH y termómetro" },
  { id: "titulacion", texto: "Medios de titulación" },
  { id: "balanza", texto: "Balanza y recipientes" },
  { id: "matraz", texto: "Matraz de 100 mL y vasos" },
  { id: "micropipeta", texto: "Micropipeta y puntas" },
  { id: "acido", texto: "Ácido identificado y agua destilada de laboratorio" },
  { id: "mezcla", texto: "Útiles de mezcla, protección y limpieza" },
] as const;

export interface GuiaActividad {
  titulo: string;
  subtitulo: string;
  actividad: string;
  pasos: string[];
  criterio: string;
  registro: string;
}

/** «Ver cómo hacerlo» de las pantallas construidas (texto del procedimiento). */
export const GUIA_DOSIFICACION: Record<1 | 4 | 5 | 8 | 9, GuiaActividad> = {
  1: {
    titulo: "Abrir Dosificación e identificar el tanque",
    subtitulo: "Confirmar el tanque físico, sus lotes de origen y los litros de mosto.",
    actividad: "Actividades 1 y 2 del procedimiento",
    pasos: [
      "Compare el código físico del tanque con producción y abra su registro de operación en el módulo Dosificación.",
      "Identifique el contenido actual y todos los lotes de origen, aunque ya estén mezclados.",
      "En el módulo Recepción, consulte la ficha de cada origen y sus resultados de °Brix, pH y AT. Relacione sus códigos con Dosificación.",
      "Indique maceración, sólidos y fermentación iniciada o no.",
      "Registre los litros de mosto con su respaldo y revise adiciones anteriores.",
    ],
    criterio: "La capacidad del tanque o el volumen de sólidos no equivalen automáticamente a litros de mosto. Cada compartimento independiente conserva su identidad.",
    registro: "Ficha del módulo Dosificación: tanque, contenido actual, orígenes, vínculos de Recepción y volumen. Ejemplo: T-03 contiene L-01, L-02 y L-03 ya mezclados; consulte las tres fichas de Recepción y analice el contenido actual de T-03.",
  },
  4: {
    titulo: "Registrar los análisis actuales",
    subtitulo: "pH y AT del contenido actual, por muestra y punto.",
    actividad: "Actividad 8 y revisión de la 7",
    pasos: [
      "Laboratorio comprueba identidad y condición de muestra.",
      "Mide pH y AT por los métodos aprobados.",
      "Registra temperatura, unidad, método y punto final de titulación. La preparación de sólidos o gas sigue ese método.",
      "Si el resultado es dudoso, revise el control del instrumento y confirme antes de decidir.",
    ],
    criterio: "Resultados iniciales de ensayo y posteriores comparables. AT informada en g/L como ácido tartárico, con método y punto final.",
    registro: "Ficha del módulo Dosificación e informe: resultados y referencias. Una muestra dudosa o un instrumento fuera de control impiden usar el resultado para autorizar la dosis.",
  },
  5: {
    titulo: "Mostrar la decisión antes de dosificar",
    subtitulo: "Enología compara el análisis actual con el perfil y registra la decisión.",
    actividad: "Actividad 9 · tabla 4.2",
    pasos: [
      "Enología compara el pH actual con el intervalo del perfil y revisa la AT con los límites de maceración escritos en Parámetros de Dosificación.",
      "Revisa etapa, historial y antecedentes del módulo Recepción.",
      "Aplica la tabla 4.2 y registra la decisión en la ficha del módulo Dosificación.",
      "Firma el motivo y la siguiente acción.",
    ],
    criterio: "pH propuesto: 3,00–3,40, incluidos los extremos. Alto: > 3,40. Bajo: < 3,00. El pH y la AT se interpretan por separado; ningún pH por sí solo genera gramos de ácido.",
    registro: "La decisión usa el análisis actual registrado en Dosificación. Sin límites numéricos de AT para maceración, se registra EVALUACIÓN PENDIENTE.",
  },
  8: {
    titulo: "Comparar y seleccionar las dosis candidatas",
    subtitulo: "Confirmar en porciones nuevas de 50 mL y seleccionar un tratamiento.",
    actividad: "Actividad 12",
    pasos: [
      "A partir del ensayo progresivo, prepare porciones nuevas de 50 mL del mismo mosto con las dosis candidatas.",
      "Mantenga el control sin ácido e identifique cada vaso.",
      "Laboratorio mide pH y AT en las confirmaciones y registra condiciones y momento. La evaluación sensorial se realiza cuando el producto la permite.",
      "Enología selecciona un tratamiento o solicita otra evaluación.",
    ],
    criterio: "El tratamiento debe satisfacer los objetivos aprobados. Se considera el producto y formulación realmente ensayados.",
    registro: "Ensayo de Dosificación: dosis, resultados, informes y firma. Si ninguna prueba cumple, la orden permanece pendiente. Un cambio de corrector exige revisar el ensayo.",
  },
  9: {
    titulo: "Calcular la cantidad y autorizar la orden",
    subtitulo: "m = d × V con la dosis seleccionada y el volumen confirmado.",
    actividad: "Actividades 13 y 14",
    pasos: [
      "Tome la dosis seleccionada del Ensayo de Dosificación y los litros de mosto de la ficha del módulo Dosificación.",
      "Calcule la masa: m = d × V. Si la dosis viene en g/hL, divida entre 100 para obtener g/L.",
      "El revisor comprueba dosis, unidades, volumen, masa e historial de adiciones.",
      "En la Orden identifique producto comercial, lote, tanque, contenido y cantidad total; adjunte el ensayo y el cálculo revisado; escriba receta, punto, ritmo, equipo, mezcla y control posterior según el perfil.",
      "Enología firma antes del pesaje para producción.",
    ],
    criterio: "m: gramos de producto; d: g/L; V: litros de mosto como base aprobada. No sustituir por la capacidad del tanque ni por el volumen de sólidos. Ejemplo de cálculo condicionado: 0,75 g/L × 1 500 L = 1 125 g = 1,125 kg (no autoriza esa dosis).",
    registro: "Orden de Dosificación firmada. Si cambia el tanque, volumen, etapa, producto o cantidad, se revisa la orden. No completar por iniciativa del operario una instrucción incompleta.",
  },
};

/** Mensajes de la tabla de decisión 4.2 (pantalla 5). */
export type ClaveSugerencia = "parametros" | "sin_datos" | "sin_correccion" | "revisar_acidificacion" | "otro_tratamiento" | "evaluacion_enologia";
export const SUGERENCIAS: Record<ClaveSugerencia, { titulo: string; accion: string; tono: "ok" | "alerta" | "error" | "info" }> = {
  parametros: { titulo: "Evaluación pendiente · Completar parámetros", accion: "Faltan límites numéricos o la aprobación del perfil: no se emite decisión de conformidad ni orden.", tono: "alerta" },
  sin_datos: { titulo: "Evaluación pendiente · Falta el análisis de trabajo", accion: "Registre los análisis válidos y la muestra de trabajo (pantalla 4).", tono: "alerta" },
  sin_correccion: { titulo: "Proponer: Sin corrección de acidez", accion: "Enología registra la decisión. Se omiten ensayo, pesaje e incorporación y se pasa al cierre con el seguimiento indicado.", tono: "ok" },
  revisar_acidificacion: { titulo: "Revisar acidificación", accion: "Enología revisa AT e historial. «Realizar ensayo» se habilita solo si Enología indica acidificar.", tono: "alerta" },
  otro_tratamiento: { titulo: "Evaluar otro tratamiento", accion: "Esta ruta de adición de ácido queda deshabilitada.", tono: "error" },
  evaluacion_enologia: { titulo: "Evaluación por Enología", accion: "pH dentro del intervalo y AT fuera de sus límites: no se propone una dosis automáticamente.", tono: "alerta" },
};

export const NOTA_CALCULO = "Ejemplo para comprobar: 0,75 g/L y 1 500 L → 1 125 g → 1,125 kg. No se precargan como resultados reales.";
