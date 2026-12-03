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

/** Pantallas construidas (3a: 1, 4, 5, 8, 9; 3b: 2, 3, 6, 7). */
export const PANTALLAS_CONSTRUIDAS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Sub-fase en la que llega cada pantalla pendiente. */
export const SUBFASE_PENDIENTE: Record<number, string> = { 10: "3c", 11: "3c", 12: "3d", 13: "3d", 14: "3d" };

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

// ─────────────────────────────────────────
// Pantalla 2 · Instrumentos, equipos y materiales (actividad 1 y tabla 2.1)
// ─────────────────────────────────────────
/** Fase en la que se exige cada grupo. */
export type GrupoPreparacion = "puesto" | "muestreo" | "ensayo" | "pesaje";

export const GRUPOS_PREPARACION: Record<GrupoPreparacion, { titulo: string; cuando: string }> = {
  puesto: { titulo: "Condición del puesto", cuando: "Producción la confirma antes del muestreo (actividad 1.4)" },
  muestreo: { titulo: "Muestreo y análisis", cuando: "Se exige para continuar al muestreo" },
  ensayo: { titulo: "Ensayo de laboratorio", cuando: "Se habilita cuando Enología autoriza el ensayo; se exige antes de «Solución preparada»" },
  pesaje: { titulo: "Pesaje, incorporación y mezcla", cuando: "Se exige antes del pesaje (sub-fase 3c)" },
};

/** Quién confirma (clave de ACCIONES en permisos). */
export type ConfirmaPreparacion = "materialesDos" | "instrumentosDos" | "puestoDos";

/**
 * Checklist con los nombres cortos de la especificación. «Ver condición
 * requerida» despliega la condición al iniciar de la tabla 2.1 del POE.
 */
export const ITEMS_PREPARACION: { id: string; texto: string; grupo: GrupoPreparacion; confirma: ConfirmaPreparacion; condicion: string }[] = [
  { id: "acceso", texto: "Acceso de muestreo y adición desde fuera del tanque", grupo: "puesto", confirma: "puestoDos", condicion: "El muestreo y la adición se realizan desde fuera del tanque. Si el acceso no es seguro, suspenda esa actividad e informe a Producción y Calidad." },
  { id: "presion", texto: "Presión o venteo comprobados", grupo: "puesto", confirma: "puestoDos", condicion: "No aflojar cierres presurizados. Conservar el venteo requerido si fermenta." },
  { id: "co2", texto: "Riesgo de CO₂ evaluado", grupo: "puesto", confirma: "puestoDos", condicion: "Producción comprueba el riesgo de CO₂ del puesto antes de habilitar el acceso." },
  { id: "parada", texto: "Parada segura identificada", grupo: "puesto", confirma: "puestoDos", condicion: "Identifique la parada segura antes de abrir el acceso." },
  { id: "etiquetas", texto: "Etiquetas y frascos", grupo: "muestreo", confirma: "materialesDos", condicion: "Parámetros de Dosificación vigentes y formularios de identificación, ensayo, orden e incidencias disponibles; frascos y tapas adecuados y sin identificación contradictoria." },
  { id: "muestreador", texto: "Muestreador o válvula y descarte", grupo: "muestreo", confirma: "materialesDos", condicion: "Equipo limpio y apto para el mosto; cierre controlado si se usa inmersión. El acceso y el criterio de purga constan en Parámetros de Dosificación." },
  { id: "phmetro", texto: "Medidor de pH y termómetro", grupo: "muestreo", confirma: "instrumentosDos", condicion: "Control previo registrado." },
  { id: "titulacion", texto: "Medios de titulación", grupo: "muestreo", confirma: "instrumentosDos", condicion: "Método y punto final de AT identificados y comparables entre análisis." },
  { id: "matraz", texto: "Matraz de 100 mL y vasos", grupo: "ensayo", confirma: "instrumentosDos", condicion: "Matraz de 100 mL, probeta, vasos, agitador y barra limpios y adecuados para el ensayo de 50 mL. Medios de medición disponibles." },
  { id: "micropipeta", texto: "Micropipeta y puntas", grupo: "ensayo", confirma: "instrumentosDos", condicion: "Control vigente y aptitud para 25 µL. Personal de laboratorio capacitado." },
  { id: "acido", texto: "Ácido identificado y agua destilada de laboratorio", grupo: "ensayo", confirma: "instrumentosDos", condicion: "Producto identificado con marca, lote y ficha. El agua del ensayo no constituye la receta del tanque." },
  { id: "balanza", texto: "Balanza y recipientes", grupo: "pesaje", confirma: "materialesDos", condicion: "Capacidad y resolución apropiadas; controles y tolerancia de pesaje disponibles en Parámetros de Dosificación." },
  { id: "mezcla", texto: "Útiles de mezcla, protección y limpieza", grupo: "pesaje", confirma: "materialesDos", condicion: "Recipientes, conexiones y equipo de mezcla compatibles y limpios; punto de adición y configuración definidos para el contenido real y sus sólidos. FDS e instrucciones del puesto disponibles; limpieza según su plan." },
];

// ─────────────────────────────────────────
// Pantalla 3 · Muestreo (actividades 3 a 7)
// ─────────────────────────────────────────
/** Checks de la toma, según la vía elegida (la mezcla previa solo si el perfil la exige). */
export const CHECKS_TOMA: Record<"comun" | "valvula" | "alturas" | "mezcla", { id: string; texto: string }[]> = {
  comun: [{ id: "sinMovimientos", texto: "Sin ingresos, trasiegos ni adiciones sin registrar durante la toma" }],
  mezcla: [{ id: "mezclaPrevia", texto: "Mezcla previa realizada según Parámetros de Dosificación" }],
  valvula: [
    { id: "accesoHabilitado", texto: "Acceso habilitado" },
    { id: "valvulaLimpia", texto: "Válvula limpia" },
    { id: "purgaRealizada", texto: "Purga realizada (la purga no forma parte de la muestra)" },
    { id: "cierreComprobado", texto: "Cierre comprobado (sin goteo)" },
  ],
  alturas: [
    { id: "accesoSuperior", texto: "Acceso superior habilitado y seguro" },
    { id: "muestreadorCerrado", texto: "Muestreador cerrado al bajar y al subir; acondicionado entre tomas" },
  ],
};

export const CHECKS_CIERRE_MUESTREO = [
  { id: "accesoCerrado", texto: "Acceso cerrado con venteo requerido" },
  { id: "rotuladas", texto: "Muestras rotuladas" },
] as const;

// ─────────────────────────────────────────
// Pantalla 6 · Solución del ensayo (actividad 10)
// ─────────────────────────────────────────
export const CHECKS_SOLUCION = [
  { id: "productoVerificado", texto: "Producto verificado" },
  { id: "disolucionCompleta", texto: "Disolución completa" },
  { id: "volumenFinal", texto: "Volumen final de 100 mL" },
  { id: "rotulada", texto: "Solución rotulada" },
] as const;

export const PASOS_PREPARACION_SOLUCION = [
  "Pese 50 g del ácido enológico identificado.",
  "En un vaso añada agua destilada hasta aproximadamente 80 mL de preparado y agite hasta disolver.",
  "Pase toda la preparación al matraz de 100 mL. Use parte del agua final para enjuagar el vaso hacia el matraz.",
  "Complete a 100 mL de volumen final y mezcle. Rotule concentración, lote, fecha, responsable y vigencia.",
];

export interface GuiaActividad {
  titulo: string;
  subtitulo: string;
  actividad: string;
  pasos: string[];
  criterio: string;
  registro: string;
}

/** «Ver cómo hacerlo» de las pantallas construidas (texto del procedimiento). */
export type PantallaGuia = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const GUIA_DOSIFICACION: Record<PantallaGuia, GuiaActividad> = {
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
  2: {
    titulo: "Instrumentos, equipos y materiales",
    subtitulo: "Comprobar lo necesario para cada fase y la condición del puesto.",
    actividad: "Actividad 1 y sección 2.1",
    pasos: [
      "Abra VitiControl-IE e ingrese al módulo Dosificación. Consulte los parámetros vigentes para maceración.",
      "Compruebe los materiales e instrumentos de la sección 2.1.",
      "Separe útiles limpios y usados y deje disponibles los registros.",
      "Producción comprueba acceso, presión o venteo y riesgo de CO₂. Identifique la parada segura.",
    ],
    criterio: "Personal habilitado y equipo apto. El muestreo y la adición se realizan desde fuera del tanque. La confirmación de instrumentos y resultados de laboratorio corresponde a Laboratorio.",
    registro: "En la ficha del módulo Dosificación registre fecha, responsable y condición del puesto. Si falta un instrumento o el acceso no es seguro, suspenda esa actividad e informe a Producción y Calidad.",
  },
  3: {
    titulo: "Tomar y entregar las muestras",
    subtitulo: "Muestrear por la vía aprobada, rotular y entregar a Laboratorio.",
    actividad: "Actividades 3 a 7",
    pasos: [
      "Laboratorio indica el volumen total para análisis, ensayo progresivo de 50 mL, confirmaciones y reserva. Rotule MUESTRA INICIAL: código, tanque, contenido y punto.",
      "Confirme en Parámetros de Dosificación la vía y si requiere mezcla previa. Compruebe que no haya un ingreso, trasiego o adición sin registrar durante la toma.",
      "Identifique la válvula o boca superior aprobada y compare otra vez el tanque. Producción verifica cierre, presión, venteo y acceso seguro. Mantenga cabeza y cuerpo fuera.",
      "Por válvula: compruebe la limpieza y coloque el descarte; retire el líquido retenido según el criterio de purga; recoja la cantidad solicitada sin tocar el interior con la salida; cierre y compruebe que no gotee.",
      "Por alturas: use el muestreador con cierre controlado desde el acceso superior seguro; bájelo cerrado al punto marcado, llénelo y ciérrelo antes de subir; recoja cada punto en su frasco SUP, MED o INF y registre las profundidades reales.",
      "Cierre el acceso y mantenga el venteo previsto. Complete rótulos y entregue las muestras en el plazo y condición de Parámetros de Dosificación.",
    ],
    criterio: "Las referencias 1/6, 1/2 y 5/6 de la profundidad del líquido (desde la superficie) se usan solo cuando el plan del tanque las adopta: Enología adapta los puntos al tanque y a los sólidos. La purga no forma parte de la muestra y una sola válvula no representa automáticamente todas las alturas. La muestra inferior no significa recoger sedimento del fondo.",
    registro: "Ficha del módulo Dosificación: código, punto, cantidad, hora y responsable; recepción y condición. Si la vía no está definida para mosto con sólidos, aclare antes de extraer. No devolver purgas, muestras ni pruebas al tanque.",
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
  6: {
    titulo: "Preparar la solución del ensayo",
    subtitulo: "Uso de laboratorio: 50 g de ácido llevados a 100 mL finales (50 % m/v).",
    actividad: "Actividad 10",
    pasos: PASOS_PREPARACION_SOLUCION,
    criterio: "Solución de 50 % masa/volumen: 50 g llevados a 100 mL finales. No añadir el ácido a 100 mL de agua.",
    registro: "Ensayo de Dosificación: solución e identificación. Verifique disolución antes de usar. La preparación acuosa se usa en laboratorio y no constituye la receta del tanque.",
  },
  7: {
    titulo: "Registrar el ensayo por incrementos",
    subtitulo: "50 mL de la muestra de trabajo; adiciones de 25 µL de la solución al 50 % m/v.",
    actividad: "Actividad 11 y tabla 5.2",
    pasos: [
      "Reserve un control sin ácido. Mida aparte 50 mL de la muestra de trabajo y registre su pH inicial.",
      "Agite suavemente y mantenga el electrodo separado de la barra.",
      "Añada 25 µL con micropipeta; espere lectura estable y registre pH.",
      "Repita en la misma porción registrando el volumen acumulado, hasta el objetivo o el tope previsto en Parámetros de Dosificación.",
    ],
    criterio: "25 µL equivalen a 0,025 mL. Cada incremento representa 0,25 g/L respecto de 50 mL iniciales con solución al 50 % m/v.",
    registro: "Ensayo de Dosificación: cada adición acumulada, pH, hora y motivo de parada. Si no hay respuesta adecuada, solicite evaluación. No medir contando gotas ni interpretar la serie como un máximo legal.",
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
