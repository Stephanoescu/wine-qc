// ============================================================
// Textos del módulo Maceración, tomados de docs/fuente-maceracion-guia.md
// (propuesta de implementación de SW-MAC-01 v1.2). Mientras no esté el
// procedimiento completo, «Ver cómo hacerlo» muestra la guía de cada
// pantalla: actividad, qué significa cada campo, quién lo define y la
// regla para avanzar.
// ============================================================

export const TITULO_MACERACION = "Control del tiempo de maceración";

export const PANTALLAS_MACERACION = [
  "Identificación",
  "Parámetros y capacidad",
  "Preparación",
  "Inicio y carga",
  "Vigilancia",
  "Separación",
  "Revisión",
] as const;

/** Pantallas disponibles (07: evaluación en 2b; metanol en 2c). */
export const PANTALLAS_DISPONIBLES = 7;

export interface GuiaCampo {
  campo: string;
  significa: string;
  quien: string;
}

export interface GuiaPantalla {
  titulo: string;
  subtitulo: string;
  actividad: string;
  campos: GuiaCampo[];
  regla: string;
}

export type NumeroPantalla = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const GUIA: Record<NumeroPantalla, GuiaPantalla> = {
  1: {
    titulo: "Identificación del lote",
    subtitulo: "Vincular la maceración a la uva recibida y a su orden.",
    actividad: "Actividad 4 · Anexo A, bloque A",
    campos: [
      { campo: "Código de lote", significa: "Identifica la uva recibida.", quien: "Lista de lotes existentes de recepción; el operario elige." },
      { campo: "Producto asociado", significa: "Vino que se elaborará.", quien: "Automático desde la orden vinculada al lote; solo lectura." },
      { campo: "Orden / entrega de trituración", significa: "Documento que identifica la uva entregada a maceración.", quien: "Seleccionar orden existente; si no está digitalizada, ingresar referencia comprobable." },
      { campo: "Campaña / fecha", significa: "Periodo de producción y fecha de operación.", quien: "Elegir campaña del catálogo; fecha local propuesta por la web, confirmar." },
      { campo: "Tanque de maceración", significa: "Recipiente donde permanecen mosto y pieles.", quien: "Lista de tanques asignados y disponibles; el operario confirma código físico." },
      { campo: "Variedad de uva", significa: "Tipo de uva del lote.", quien: "Automático desde recepción; no se escribe nuevamente." },
      { campo: "Operario ejecutor", significa: "Persona que realiza el trabajo.", quien: "Lista de usuarios de Producción; confirmar ejecutor. Guardar también usuario registrador." },
      { campo: "ID de maceración", significa: "Código único de esta operación, distinto del lote.", quien: "Generación automática; buscar ficha abierta para evitar duplicados." },
      { campo: "Identidad / contacto existente", significa: "Confirma coincidencia de etiqueta, orden y entrega.", quien: "Sí/No; si ya hubo trituración, permitir registrar hora real aunque falten requisitos." },
    ],
    regla: "No habilitar un inicio ordinario si la identidad no coincide. Si ya existe contacto, guardar el hecho y avisar a Calidad; no impedir que se registre.",
  },
  2: {
    titulo: "Parámetros y capacidad del tanque",
    subtitulo: "Cargar las condiciones aprobadas según la variedad y reservar equipos.",
    actividad: "Actividades 1, 2 y 5 · Anexo A, bloque A; anexos B y C",
    campos: [
      { campo: "Parámetros de maceración", significa: "Conjunto de condiciones autorizadas para la uva y producto.", quien: "Lista de perfiles aprobados compatibles; único perfil: carga automática; varios: seleccionar el autorizado." },
      { campo: "Tiempo mínimo", significa: "Menor duración de contacto permitida.", quien: "Enología fija el valor en configuración; web lo muestra sin editar." },
      { campo: "Tiempo objetivo", significa: "Duración que se busca alcanzar al completar la separación.", quien: "Enología lo fija; web lo recupera del perfil, no lo calcula por variedad." },
      { campo: "Tiempo máximo", significa: "Mayor duración autorizada.", quien: "Enología lo fija; web alerta si se excede." },
      { campo: "Límite real de trabajo (L)", significa: "Máxima carga autorizada del tanque, no capacidad nominal.", quien: "Catálogo de equipos (Anexo C), confirmado por Planta." },
      { campo: "Contenido existente (L)", significa: "Cantidad que ya hay dentro del tanque.", quien: "Operario verifica inventario y tanque; debe estar vacío para flujo habitual." },
      { campo: "Carga prevista (L)", significa: "Mezcla de uva triturada que se planea introducir.", quien: "Planta registra cantidad con soporte de medición; unidad compatible." },
      { campo: "Capacidad disponible (L)", significa: "Espacio que se puede usar.", quien: "Automático: límite real menos contenido; comparar con carga." },
      { campo: "Tiempo previsto para separar", significa: "Duración estimada del escurrido/prensado hasta terminar.", quien: "Planta estima por equipo, carga y registros; Enología aprueba. Se recupera de perfil/orden." },
      { campo: "Preparación / aviso previo", significa: "Margen para alistar equipos y anticipación total de aviso.", quien: "Margen aprobado por Planta/Enología; aviso = margen + separación." },
    ],
    regla:
      "Bloquear inicio ordinario sin perfil, límite real acreditado, capacidad suficiente o reserva confirmada. Las cifras del boceto son ilustrativas, no valores precargados de producción. Mostrar detalle del rango de temperatura, frecuencia, punto y criterio del perfil. Planta selecciona equipo, receptor y personal y confirma reserva.",
  },
  3: {
    titulo: "Preparación de equipos y alarmas",
    subtitulo: "Verificar físicamente los recursos antes del nuevo contacto.",
    actividad: "Actividades 3, 5 y 6 · Anexo A, bloque B; Anexo C",
    campos: [
      { campo: "Identidad del lote y orden", significa: "Coincidencia de códigos físicos y documentos.", quien: "Operario marca Sí/No después de revisar." },
      { campo: "Perfil aprobado y vigente", significa: "Condiciones firmadas antes de triturar.", quien: "Web verifica estado, vigencia y versión; operario confirma consulta." },
      { campo: "Recipiente y línea limpios", significa: "Ausencia de residuos, suciedad, daños y fugas.", quien: "Sí/No tras inspección y consulta de limpieza; fecha, ID y responsable." },
      { campo: "Capacidad / cierre / venteos", significa: "Espacio suficiente, cierre correcto y salidas de gases libres.", quien: "Sí/No tras revisión física y límite del catálogo." },
      { campo: "Equipo de carga, separación y receptor", significa: "Medios libres y aptos para operar.", quien: "Planta confirma reserva; operario comprueba códigos, conexiones y estado." },
      { campo: "Termómetro verificado", significa: "Instrumento con control vigente y sonda limpia.", quien: "Sí/No; registrar ID y referencia de verificación." },
      { campo: "Reloj, alarma y respaldo", significa: "Hora correcta, aviso recibido y temporizador alternativo.", quien: "Prueba real; guardar hora, resultado y responsable." },
      { campo: "Operario y relevo / acceso", significa: "Personal asignado y ficha disponible.", quien: "Sí/No; confirmar nombres y acceso de respaldo." },
      { campo: "Validar preparación", significa: "Comprueba todos los requisitos críticos.", quien: "Si No, registrar hallazgo, corregir y repetir sin borrar respuesta inicial." },
    ],
    regla: "Validar preparación solo con requisitos críticos acreditados. Si el contacto ya empezó, conservar inicio y registrar desviación sin bloquear las acciones físicas de protección.",
  },
  4: {
    titulo: "Inicio real y carga",
    subtitulo: "Registrar el primer contacto del mosto con los hollejos.",
    actividad: "Actividades 7 y 8 · Anexo A, bloque C",
    campos: [
      { campo: "Primer triturado (fecha y hora)", significa: "Primer contacto del mosto con las pieles.", quien: "Recuperar registro de trituración o ingresar hora real con soporte." },
      { campo: "Fuente de la hora", significa: "Evidencia de cuándo ocurrió el contacto.", quien: "Lista: registro de trituración / soporte de contingencia / otro documentado." },
      { campo: "Hora de digitación", significa: "Momento en que se guarda el dato en web.", quien: "Automática; distinta de hora real." },
      { campo: "Inicio / fin de carga", significa: "Horas en que se introduce la uva triturada.", quien: "Operario registra hechos reales, equipo y responsable." },
      { campo: "Cantidad real y unidad", significa: "Mezcla efectivamente cargada.", quien: "Campo numérico con unidad y soporte; comparar con capacidad en unidad compatible." },
      { campo: "Método de medición", significa: "Cómo se obtuvo la cantidad.", quien: "Seleccionar método habilitado del equipo o registrar soporte validado." },
      { campo: "Prealerta / objetivo / máximo", significa: "Horas calculadas para preparar y completar separación.", quien: "Automático desde inicio real y perfil; incluir fecha y fin mínimo." },
      { campo: "Tiempo desde primer contacto", significa: "Duración acumulada, incluye carga y esperas.", quien: "Automático: hora actual menos inicio real (en este modelo se calcula en el navegador desde la hora guardada)." },
      { campo: "Registrar contacto", significa: "Guarda el hecho y activa seguimiento.", quien: "Si inicio desconocido, guardar incidencia sin inventar hora; confirmar cierre/venteos y lote separado." },
    ],
    regla: "Registrar hechos reales incluso si son tardíos, fuera de rango o falta preparación. Una incoherencia se guarda como dato observado pendiente de aclaración, sin generar una duración ficticia.",
  },
  5: {
    titulo: "Vigilancia y alertas",
    subtitulo: "Supervisar temperatura, tiempo y disponibilidad de separación.",
    actividad: "Actividades 9–13 · Anexo A, bloques C, D y E",
    campos: [
      { campo: "Tiempo transcurrido", significa: "Contacto acumulado desde primer triturado.", quien: "Automático; no se pausa por averías ni relevo." },
      { campo: "Objetivo de fin", significa: "Hora a la que se busca terminar separación.", quien: "Automático: inicio + objetivo aprobado." },
      { campo: "Hora máxima", significa: "Última hora permitida por perfil.", quien: "Automático: inicio + máximo; si vence, alertar y registrar desviación." },
      { campo: "Prealerta", significa: "Aviso para preparar separación.", quien: "Se calcula desde el perfil; registrar atención, responsable y disponibilidad de equipo, receptor y personal." },
      { campo: "Temperatura medida (°C)", significa: "Lectura real del mosto y sólidos.", quien: "Operario ingresa lectura; web compara con rango aprobado." },
      { campo: "Punto / instrumento", significa: "Lugar de medición y termómetro empleado.", quien: "Punto del perfil; seleccionar instrumento verificado del catálogo." },
      { campo: "Fecha y hora real", significa: "Momento de la comprobación.", quien: "Operario confirma; guardar hora prevista y de registro aparte." },
      { campo: "Condición del recipiente", significa: "Estado observado durante el control.", quien: "Opciones: sin anomalías / fuga / suciedad / contaminación / otra; describir." },
      { campo: "Añadir control / No realizado", significa: "Registrar lectura inicial, periódica u omisión.", quien: "Una fila por control; si omitido, motivo; si tardío, hora real; no copiar ni escribir cero." },
      { campo: "Registrar relevo / Incidencia", significa: "Cambio de responsable o desviación.", quien: "Formulario con datos de ambos operarios o hallazgo, acción y aviso a Enología." },
      { campo: "Guardar control", significa: "Conserva medición y programa próximo control.", quien: "Guardar original y recontrol por separado; mostrar historial y siguiente hora según perfil." },
    ],
    regla: "El aviso no detiene la maceración. Si se supera el máximo, mantener conteo y escalar. La alerta debe funcionar aunque la pantalla no esté abierta; prever respaldo y prueba de entrega.",
  },
  6: {
    titulo: "Separación y fin físico",
    subtitulo: "Registrar la separación completa y calcular el tiempo real.",
    actividad: "Actividades 14–18 · Anexo A, bloques E y F; Anexo C",
    campos: [
      { campo: "Decisión de Enología", significa: "Autorización y criterio para separar.", quien: "Enología registra decisión, hora, motivo y responsable; revisar controles y disponibilidad." },
      { campo: "Equipo / receptor", significa: "Equipo usado y tanque que recibe el mosto.", quien: "Seleccionar códigos; confirmar limpieza y espacio." },
      { campo: "Inicio físico de separación", significa: "Momento en que empieza el escurrido o prensado.", quien: "Operario registra fecha/hora real y método." },
      { campo: "Fin físico del contacto", significa: "Momento en que líquido y sólidos quedan separados.", quien: "Operario registra fecha/hora real y verificador; conservar digitación." },
      { campo: "Separación completa", significa: "Confirma que no queda material en contacto en este ID.", quien: "Sí/No; si No, mantener conteo abierto." },
      { campo: "Duración real", significa: "Tiempo total desde inicio hasta fin, incluidas esperas.", quien: "Automático: fin − primer contacto; fechas completas." },
      { campo: "Diferencia frente al objetivo", significa: "Minutos de adelanto o retraso respecto a lo previsto.", quien: "Automático: duración real − objetivo." },
      { campo: "Evaluación temporal", significa: "Comparación con mínimo y máximo, sin redondear.", quien: "Automático: dentro / antes / después / no acreditado." },
      { campo: "Registrar fin físico", significa: "Guarda el fin real aunque incumpla el tiempo.", quien: "No cerrar reloj sin separación completa; si fuera de rango, abrir incidencia." },
      { campo: "Entrega y limpieza", significa: "Identifica destino de líquido y sólidos y limpieza posterior.", quien: "Formulario adicional: cantidad, unidad, receptor, destino, hora, responsable y registro Anexo C." },
    ],
    regla: "Permitir registrar el fin real aunque sea anticipado, tardío o tenga controles faltantes; exigir evaluación. Si falta evidencia de inicio/fin, duración no acreditada, nunca cero.",
  },
  7: {
    titulo: "Revisión y seguimiento del metanol",
    subtitulo: "Calidad evalúa la ejecución y vincula el resultado posterior.",
    actividad: "Actividades 19–21 · Anexo A, bloques G y H",
    campos: [
      { campo: "Resultado operativo", significa: "Evaluación de cómo se ejecutó maceración.", quien: "Calidad elige: Conforme / Desviación evaluada / Pendiente de evaluación; fundamento y firma." },
      { campo: "Disposición del producto", significa: "Decisión sobre el destino del lote.", quien: "Calidad selecciona continuar o retener; responsable y seguimiento." },
      { campo: "Guardar evaluación", significa: "Conserva decisión operativa y seguimiento analítico.", quien: "Calidad registra especificación vigente y evaluación." },
      { campo: "Seguimiento del metanol", significa: "Estado, muestra, resultado e informe del laboratorio.", quien: "Llega en la sub-fase 2c (independiente del cierre operativo; no se calcula desde el tiempo)." },
    ],
    regla: "Conforme solo con requisitos acreditados y sin desviaciones. Cierre operativo, disposición y estado analítico deben guardarse por separado. No calcular metanol a partir del tiempo.",
  },
};

/** Comprobaciones de la pantalla 03 (texto del boceto). */
export const COMPROBACIONES = [
  { clave: "identidad", texto: "Identidad del lote y orden coinciden" },
  { clave: "perfil", texto: "Perfil aprobado y vigente" },
  { clave: "limpieza", texto: "Recipiente y línea limpios, sin daños ni residuos" },
  { clave: "capacidad", texto: "Capacidad verificada; cierre y venteos operativos" },
  { clave: "equipos", texto: "Equipo de carga, separación y receptor disponibles" },
  { clave: "termometro", texto: "Termómetro verificado y sonda limpia" },
  { clave: "alarma", texto: "Reloj y alarma probados; respaldo disponible" },
  { clave: "personal", texto: "Operario y relevo asignados; acceso a ficha" },
] as const;

export type ClaveComprobacion = (typeof COMPROBACIONES)[number]["clave"];

export const NOTA_PANTALLA_3 = "Registrar la referencia y el responsable de cada comprobación.";
export const NOTA_PANTALLA_1 = "Seleccione un lote existente. No genere otro código para el mismo producto.";

/** Fuente de la hora del primer contacto (pantalla 04 de la guía). */
export const FUENTES_HORA = ["Registro de trituración", "Soporte de contingencia", "Otro documentado"] as const;

/** Tipos de incidencia de la guía (sección «Registro de incidencias»). */
export const TIPOS_INCIDENCIA_MACERACION = [
  "Identidad",
  "Capacidad",
  "Perfil",
  "Temperatura",
  "Fuga",
  "Contaminación",
  "Alarma",
  "Atraso",
  "Omisión",
  "Contacto no controlado",
  "Otro",
] as const;

/** Tipo de incidencia del contacto que ya ocurrió antes de completar la preparación. */
export const TIPO_CONTACTO_NO_CONTROLADO = "Contacto no controlado";

export const MOMENTOS_MACERACION = PANTALLAS_MACERACION.map((p, i) => `${String(i + 1).padStart(2, "0")} · ${p}`);

/** Condición del recipiente durante un control (pantalla 05). */
export const CONDICIONES_RECIPIENTE = ["Sin anomalías", "Fuga", "Suciedad", "Contaminación", "Otra"] as const;

/** Tipo de incidencia según la condición observada. */
export const INCIDENCIA_POR_CONDICION: Record<string, string> = { Fuga: "Fuga", Suciedad: "Contaminación", Contaminación: "Contaminación", Otra: "Otro" };

/** Método de separación (pantalla 06). */
export const METODOS_SEPARACION = ["Escurrido", "Prensado", "Escurrido y prensado"] as const;

export const DECISION_POR_DEFECTO = "Separar según criterio aprobado";

export const NOTA_PANTALLA_4 = "El reloj empieza en el primer contacto real, no al abrir la ficha ni al acabar la carga.";
export const NOTA_PANTALLA_6 = "El conteo solo termina cuando el líquido y los sólidos quedan separados.";
export const NOTA_PANTALLA_7 = "El cierre operativo no equivale a conformidad analítica del lote.";

export const MENSAJE_SIN_PERFIL = "No existe configuración aprobada para esta uva y producto";
