// ============================================================
// Textos del módulo Trasiego, tomados de docs/fuente-trasiego-guia.md
// (propuesta de implementación de SW-TRA-01 v1.3).
// ============================================================
import type { ClaveMontaje, ClaveRespuesta } from "./tipos";

export const TITULO_TRASIEGO = "Trasiego de vino";

export const PANTALLAS_TRASIEGO = ["Identificación", "Tanques y volumen", "Limpieza", "Montaje", "Transferencia", "Cierre", "Revisión y análisis"] as const;

export const PANTALLAS_CONSTRUIDAS_TRA = [1, 2, 3, 4, 5, 6, 7] as const;

/** Momentos de la incidencia (guía, «Registro de incidencias y reanudación»). */
export const MOMENTOS_TRASIEGO = ["Preparación", "Inicio", "50 %", "Final previo", "Cierre"] as const;

export const TIPOS_INCIDENCIA_TRASIEGO = [
  "Descarga alta / caída libre / salpicaduras",
  "Fuga o sospecha de entrada de aire",
  "Identidad, contaminación o capacidad incorrecta",
  "Control omitido",
  "Otro",
] as const;

/** Las cuatro respuestas de cada tarjeta de control (boceto de la pantalla 5). */
export const RESPUESTAS: { clave: ClaveRespuesta; texto: string; tipo: (typeof TIPOS_INCIDENCIA_TRASIEGO)[number] }[] = [
  { clave: "descargaEstable", texto: "Descarga estable", tipo: "Descarga alta / caída libre / salpicaduras" },
  { clave: "sinCaidaLibre", texto: "Sin caída libre", tipo: "Descarga alta / caída libre / salpicaduras" },
  { clave: "sinSalpicaduras", texto: "Sin salpicaduras", tipo: "Descarga alta / caída libre / salpicaduras" },
  { clave: "conexionesSinAnomalias", texto: "Conexiones sin anomalías", tipo: "Fuga o sospecha de entrada de aire" },
];

/** Mensajes sugeridos de la guía. */
export const MENSAJES_HALLAZGO: Record<string, string> = {
  "Descarga alta / caída libre / salpicaduras": "Detenga el flujo de forma segura. Reubique y fije la descarga. Registre la corrección y repita el control.",
  "Fuga o sospecha de entrada de aire": "Detenga el flujo. Revise conexiones y alimentación; si persiste, solicite evaluación de Calidad.",
  "Identidad, contaminación o capacidad incorrecta": "Detenga y proteja el vino. Calidad verifica el alcance; Enología decide la disposición.",
  "Control omitido": "Registre No realizado y motivo. No reconstruya una observación pasada.",
};

export interface GuiaTrasiego {
  titulo: string;
  subtitulo: string;
  actividad: string;
  campos: { campo: string; que: string }[];
  regla: string;
}

export const GUIA_TRASIEGO: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, GuiaTrasiego> = {
  1: {
    titulo: "Identificación del trasiego",
    subtitulo: "Vincular la transferencia al lote de vino existente.",
    actividad: "Actividades 1–3 · Anexo A, bloques A y B",
    campos: [
      { campo: "Código de lote / producto", que: "Buscador de lotes existentes. Mostrar el producto asociado en solo lectura." },
      { campo: "Orden de trasiego", que: "Texto obligatorio o selector de órdenes existentes; guardar su referencia." },
      { campo: "ID de trasiego, fecha y usuario", que: "Generación automática. Registrar además operario ejecutor (selector)." },
      { campo: "Identidad verificada; puesto listo", que: "Sí/No sin selección previa. Comparar etiqueta, orden y ficha; confirmar recursos y acceso seguro." },
      { campo: "Observación de preparación", que: "Texto obligatorio cuando alguna respuesta sea No; guardar borrador y avisar a Planta o Calidad según corresponda." },
    ],
    regla: "Si el lote no coincide, el producto no corresponde o falta un requisito, no habilitar el inicio. Buscar fichas abiertas antes de crear otra: un lote puede tener varios trasiegos, pero cada transferencia tiene un ID propio.",
  },
  2: {
    titulo: "Tanques y volumen",
    subtitulo: "Comprobar que existe vino y espacio suficiente para recibirlo.",
    actividad: "Actividades 3–4 · Anexo A, bloque A",
    campos: [
      { campo: "Tanques origen y receptor", que: "Selectores de códigos de tanque. Confirmar coincidencia con la orden." },
      { campo: "Volumen programado y disponible en origen", que: "Campos numéricos en L. El volumen programado debe ser positivo y no superar el disponible." },
      { campo: "Límite de llenado / contenido inicial", que: "Valores en L del inventario o ficha autorizada. Mostrar referencia de inventario; permitir captura si no hay integración." },
      { campo: "Litros libres / punto 50 %", que: "Automáticos: límite menos contenido; volumen programado × 0,50." },
      { campo: "Receptor vacío u ocupado", que: "Selector. Si ocupado: lote existente y referencia de autorización de Calidad obligatorios; no mezclar sin autorización." },
      { campo: "ID del contador", que: "Selector o texto; confirmar pantalla legible y verificación vigente, con referencia. Lectura inicial se registra en paso 5." },
    ],
    regla: "Bloquear si origen y receptor son iguales, litros libres menores que programados, contador no verificado o receptor ocupado sin autorización. Los 5 000 L son nominales de referencia, no límite de llenado automático.",
  },
  3: {
    titulo: "Limpieza de los equipos",
    subtitulo: "Revisar cada equipo antes de conectarlo.",
    actividad: "Actividad 5 · Anexo A, bloque B",
    campos: [
      { campo: "Receptor, manguera, bomba y accesorios", que: "Por cada equipo: ID, Sí/No de limpieza, código o fecha del registro vigente y responsable de la limpieza." },
      { campo: "Inspección física", que: "Sí/No por equipo: superficies accesibles sin suciedad, residuos ni daños visibles." },
      { campo: "Tapa, juntas y venteos", que: "Sí/No independientes: tapa y juntas íntegras; venteos y alivios operativos." },
      { campo: "Hallazgo y nueva comprobación", que: "Si No o falta referencia, solicitar limpieza o corrección. Guardar hallazgo, acción, hora, responsable y resultado de reinspección." },
    ],
    regla: "No se puede validar preparación si un equipo no está conforme. Nunca marcar respuestas automáticamente. Los registros de limpieza se consultan o referencian, no se sustituyen con un simple check.",
  },
  4: {
    titulo: "Montaje y preparación",
    subtitulo: "Confirmar que la línea está instalada sin caída libre del vino.",
    actividad: "Actividades 6–10 · Anexo A, bloque B",
    campos: [
      { campo: "Manguera e ID", que: "Selector o texto; checklist de uso alimentario compatible con vino, sin grietas, deformaciones ni dobleces, longitud suficiente y juntas completas." },
      { campo: "Bomba e instrucción", que: "ID obligatorio, referencia de arranque y parada; confirmar sin daños/fugas y funcionamiento comprobado." },
      { campo: "Ruta y conexiones", que: "Sí/No: ruta origen–receptor correcta, acoples firmes, juntas completas, ramales ajenos cerrados y línea preparada según instrucción." },
      { campo: "Tipo de entrada", que: "Inferior habilitada / Superior con extensión. Confirmar descarga próxima al fondo y fijada al soporte." },
      { campo: "Sin aireación intencional", que: "Sí/No. Si se requiere aireación deliberada, este procedimiento no aplica." },
      { campo: "Preparación validada", que: "Botón revisa pasos 1–4, lista faltantes y registra responsable y fecha de validación." },
    ],
    regla: "Habilitar el paso de ejecución solo si todos los requisitos están conformes. No incluir gas ni opción por gravedad. Ante una corrección, conservar el No original y la nueva verificación.",
  },
  5: {
    titulo: "Transferencia y control del aire",
    subtitulo: "Registrar observaciones reales durante el flujo de vino.",
    actividad: "Actividades 11–15 · Anexo A, bloques C y D",
    campos: [
      { campo: "Inicio real y lectura inicial", que: "Fecha/hora y lectura acumulada del contador antes del arranque. Registrar inicio real cuando circule vino." },
      { campo: "Lectura actual y avance", que: "Entrada manual en L; transferido = actual − inicial. Mostrar avance % = transferido / programado × 100." },
      { campo: "Tres tarjetas de control", que: "Inicio, 50 % y final previo. Cada una: hora real, lectura/volumen observado, cuatro respuestas Sí/No, responsable e incidencia/omisión." },
      { campo: "Control omitido o tardío", que: "Opción No realizado con motivo; conservar hora y volumen reales si se hizo tarde. La ventana del 50 % la define Enología en el piloto." },
      { campo: "Relevo e incidencias", que: "Botones disponibles durante el flujo: Registrar incidencia y Registrar relevo (saliente, entrante, hora)." },
    ],
    regla: "El inicio se observa con vino circulando; el final previo también. Un No exige detener físicamente y registrar incidencia. No bloquear una parada segura por controles pendientes. La web registra, no acciona la bomba.",
  },
  6: {
    titulo: "Finalización y cierre físico",
    subtitulo: "Registrar la parada y protección de ambos tanques.",
    actividad: "Actividades 16–18 · Anexo A, bloque E",
    campos: [
      { campo: "Fin del flujo / lectura final", que: "Fecha y hora real y lectura final acumulada; confirmar cese de flujo. Motivo de parada anticipada si corresponde." },
      { campo: "Cierre receptor / origen protegido", que: "Fecha y hora de cierre; Sí/No de receptor cerrado y origen protegido (No aplica si no queda vino)." },
      { campo: "Volumen real y diferencia", que: "Automáticos: final − inicial; real − programado. Motivo obligatorio cuando existe diferencia." },
      { campo: "Duración / intervalo de cierre", que: "Automáticos: fin − inicio, incluyendo pausas; cierre − fin. Calcular con fecha completa." },
      { campo: "Observaciones / incidencias", que: "Si no se pudo cerrar, registrar protección indicada por Calidad, causa y responsable. Si no circuló vino, usar No ejecutado con motivo y 0 L." },
    ],
    regla: "Permitir registrar el fin físico aunque falte un control; marcar pendiente de evaluación. No aprobar lecturas decrecientes ni cronología incoherente. No imponer límite universal de minutos para cierre.",
  },
  7: {
    titulo: "Revisión y seguimiento del lote",
    subtitulo: "Calidad evalúa la operación y vincula el análisis de acidez volátil.",
    actividad: "Actividades 19–21 · Anexo A, bloques F y G",
    campos: [
      { campo: "Resumen de la ficha", que: "Solo lectura: lote, tanques, volúmenes, tiempos, tres controles, historial e incidencias." },
      { campo: "Resultado operativo", que: "Calidad elige Conforme / Desviación corregida / Pendiente / No ejecutado. Fundamento, evidencia, revisor, fecha y aprobación." },
      { campo: "Disposición del lote", que: "Separada del resultado: continuar al destino indicado o retener. Si retenido: responsable y próxima revisión." },
      { campo: "Seguimiento de acidez volátil", que: "Estado Pendiente / Solicitado / Disponible / Observado. ID de muestra, tanque, fecha/hora, responsable, solicitud, informe, método, laboratorio, fecha de análisis y resultado." },
      { campo: "Especificación y evaluación", que: "Registrar especificación vigente de Calidad, resultado en g/L como ácido acético y evaluación; unidad distinta exige equivalencia validada." },
      { campo: "Cierre y enmiendas", que: "Solo Calidad cierra si no hay incidencias abiertas y disposición sustentada. Análisis posterior se vincula al mismo lote e ID sin sobrescribir." },
    ],
    regla: "Si falta informe, resultado vacío, no cero. Si discordante, Observado; si fuera de especificación, retener para Enología. Puede cerrarse operativamente con análisis pendiente solo si la disposición lo permite.",
  },
};

/** Pantalla 04: preguntas Sí/No por grupo (guía, pantalla 4). */
export const PREGUNTAS_MONTAJE: { grupo: string; preguntas: { clave: ClaveMontaje; texto: string }[] }[] = [
  {
    grupo: "Manguera",
    preguntas: [
      { clave: "mangueraAlimentaria", texto: "De uso alimentario y compatible con vino" },
      { clave: "mangueraSinDanos", texto: "Sin grietas, deformaciones ni dobleces" },
      { clave: "mangueraLongitud", texto: "Longitud suficiente" },
      { clave: "mangueraJuntas", texto: "Juntas completas" },
    ],
  },
  {
    grupo: "Bomba",
    preguntas: [
      { clave: "bombaSinDanos", texto: "Sin daños ni fugas" },
      { clave: "bombaFunciona", texto: "Funcionamiento comprobado" },
    ],
  },
  {
    grupo: "Ruta y conexiones",
    preguntas: [
      { clave: "rutaCorrecta", texto: "Ruta origen–receptor correcta" },
      { clave: "acoplesFirmes", texto: "Acoples firmes" },
      { clave: "juntasCompletas", texto: "Juntas completas" },
      { clave: "ramalesCerrados", texto: "Ramales ajenos cerrados" },
      { clave: "lineaPreparada", texto: "Línea preparada según instrucción" },
    ],
  },
  { grupo: "Descarga", preguntas: [{ clave: "descargaFijada", texto: "Descarga próxima al fondo y fijada al soporte" }] },
  { grupo: "Aireación", preguntas: [{ clave: "sinAireacion", texto: "Sin aireación intencional" }] },
];

export const NOMBRE_ENTRADA = { inferior: "Inferior habilitada", superior: "Superior con extensión" } as const;
export const NOTA_TRA_3 = "Cada equipo debe tener una referencia de limpieza vigente.";
export const NOTA_TRA_4 = "Verifique la preparación completa antes de habilitar el inicio.";
export const AVISO_AIREACION = "Si se requiere aireación deliberada, este procedimiento no aplica: no se valida la preparación.";

export const NOTA_TRA_1 = "Seleccione el lote existente; no genere un nuevo código de uva.";
export const NOTA_TRA_5 = "Ejemplo de control intermedio: lectura actual menos lectura inicial.";
export const NOTA_TRA_7 = "El cierre operativo no equivale a liberar el lote ni cerrar el análisis.";
export const NOTA_ALCANCE = "No se muestra «oxígeno = 0» ni un porcentaje de exposición calculado a partir de checks.";
