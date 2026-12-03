# Plan v3 (modelo) — VitiControl-IE: Maceración, Dosificación y Trasiego

Proyecto: **wine-qc** (Next.js, en producción en https://wine-qc.vercel.app). Ya están en producción **Recepción** (`docs/mejoras-recepcion.md`) y **Despalillado, clasificación y trituración** (`docs/mejoras-v2-recepcion-trituracion.md`, `docs/sw-trituracion.md`).

Este documento ordena el trabajo que falta. Las fuentes de la bodega están en `docs/` y **son la autoridad para textos, campos, reglas y cálculos**:

| Archivo | Contenido |
|---|---|
| `docs/fuente-maceracion-guia.md` (+ `docs/img/maceracion/`) | Guía de pantallas del módulo Maceración (SW-MAC-01 v1.2), con bocetos |
| `docs/fuente-dosificacion-poe.md` | Procedimiento SW DOS 01 v0.9: actividades 1–20, criterios, fórmulas y formatos |
| `docs/fuente-dosificacion-pantallas.md` | Especificación de las 14 pantallas de Dosificación |
| `docs/fuente-trasiego-guia.md` (+ `docs/img/trasiego/`) | Guía de pantallas del módulo Trasiego (SW-TRA-01 v1.3), con bocetos |

Los bocetos son **referencia visual**. Sus valores son ficticios y **nunca** se precargan como datos reales.

---

## Reglas de trabajo (para Claude Code)

1. **Antes de cada fase:** lee las fuentes que correspondan, explora el código y preséntame un **plan** (modelo de datos, archivos, migraciones). No implementes hasta que lo apruebe.
2. **Una fase a la vez.** Al terminar cada una:
   - ejecuta lint, type-check, build y las pruebas de la lógica;
   - avísame con el resumen, las decisiones que tomaste y los pasos para probar.
3. **No inventes valores numéricos de proceso.** Si la fuente deja un dato "por definir" (límites de AT, tope de ensayo, tolerancias, tiempos de maceración, especificación de acidez volátil o de metanol, etc.):
   - el campo queda **vacío** y la acción que depende de él queda **bloqueada** con el aviso "Parámetros por completar";
   - un vacío **nunca** es cero.
4. **Si algo es ambiguo, pregúntame** antes de decidir. Si decides algo menor, dilo en el resumen.
5. **Mantén el estilo visual actual** (el mismo de Recepción y Trituración), la interfaz en español, la coma decimal (se acepta coma o punto al escribir) y el diseño para celular de ~390 px.
6. **Reutiliza lo que ya existe:** asistentes por pasos, listas de verificación, avisos, fotos, firmas con rol, bitácora, informe imprimible y respaldo.

---

## Decisiones ya tomadas

**Este proyecto es un MODELO / PROTOTIPO demostrativo, no un sistema en producción para la bodega.** Por eso:

| Tema | Decisión |
|---|---|
| Nombre | La app pasa a llamarse **VitiControl-IE**. La marca de la bodega se mantiene (Viña D' Los Campos). |
| Datos | **Sin base de datos ni servidor.** Todo sigue en el navegador (localStorage + IndexedDB para fotos) con la capa de almacenamiento actual, y el respaldo JSON para exportar e importar. **No usar Supabase.** |
| Usuarios y roles | **Sin inicio de sesión ni contraseñas.** Hay un **selector de usuario de demostración** en el encabezado ("Actuando como: nombre · rol"), con usuarios de ejemplo editables. Las firmas toman ese usuario y rol automáticamente. Los botones restringidos por rol ("solo Enología", etc.) se muestran deshabilitados con su motivo si el usuario activo no tiene ese rol. Así el modelo **demuestra** los permisos sin seguridad real. |
| Roles | Operario/a, Producción/Planta, Mantenimiento, Laboratorio, Calidad, Enología, Recepción y Administrador. |
| Alertas (Maceración) | **Dentro de la app:** centro de avisos, banner y sonido, más una notificación del navegador (Notification API) **mientras la app está abierta**. Se calculan a partir de la hora real guardada, así que al volver a abrir la app se muestran las vencidas. No hay push desde servidor; se indica en pantalla como limitación del modelo. |
| Producto y orden | Catálogo simple de productos y **referencia de orden** como texto con selector de órdenes ya usadas. |
| Orden de los módulos | Maceración → Dosificación → Trasiego, siguiendo el flujo real del proceso. |
| Datos históricos para SPC | Se permite **importar un CSV** de duraciones y metanol históricos. Los registros sin duración se importan sin duración: no se inventan. |
| Datos de demostración | Botón **"Cargar datos de demostración"** (y "Borrar todo") en Administración, para presentar el modelo con lotes, tanques y operaciones de ejemplo, claramente marcados como DEMO. |

## FASE 0 — Ajustes de base del modelo (sin servidor)

1. **Renombrar** a **VitiControl-IE**: título, portada, encabezados, `<title>` y manifest.
2. **Selector de usuario de demostración:**
   - pantalla **Administración** para crear y editar usuarios de ejemplo (nombre y uno o varios roles);
   - en el encabezado, "Actuando como: nombre · rol", con cambio rápido de usuario y de rol;
   - las firmas existentes (Recepción y Trituración) pasan a tomar el usuario y rol activos; las firmas antiguas, escritas a mano, se siguen mostrando tal cual;
   - tabla de permisos por firma:
     - aprobar la tabla de gaps: Enología o Producción/Planta;
     - firmas de Calidad/Enología (incluido "Autorizado por" de Recepción): Calidad o Enología;
     - Mantenimiento: Mantenimiento;
     - conformidad, cierre y "verifica la salida": Producción/Planta;
     - "Entregado por": Recepción;
     - "Recibe" y limpieza: Operario/a o Producción/Planta;
     - Registrado por y Editado por: cualquiera.
3. **Limpieza:** quitar `/api/lotes`, `data/` y las pantallas de demostración sin uso (`/dashboard`, `/operario`, `/alertas`, `lib/mock-data.ts`).
4. **Datos de demostración:** "Cargar datos de demostración" y "Borrar todo", con confirmación.
5. Mantener el respaldo JSON (exportar e importar) incluyendo usuarios demo y catálogos.

### Pruebas de la Fase 0
- Cambiar a un usuario Operario deshabilita "Aprobar versión" de la tabla de gaps, con su motivo.
- Una firma nueva muestra el usuario y rol activos.
- Recepción y Trituración pasan todas las pruebas existentes.

---

## FASE 1 — Base común para los módulos nuevos

### 1.1 Catálogos (pantalla "Configuración" con acceso por rol)
- **Tanques:**
  - código, tipo (maceración / fermentación / almacenamiento / otro) y ubicación;
  - capacidad nominal (referencia) y **límite real de trabajo**, ambos en L y con su fuente (Anexo C);
  - estado (disponible / en uso / fuera de servicio);
  - **contenido actual en L y lotes que contiene**.
- **Equipos** (Anexo C de Maceración y equipos de Trasiego):
  - ID, tipo (bomba, manguera, equipo de separación o prensa, mezclador, despalilladora, trituradora…), ubicación, marca, modelo y ficha;
  - capacidad, entrada y salida;
  - referencias de limpieza, mantenimiento, calibración y prueba de alarma, con su **vigencia** y responsable;
  - adjuntos.
- **Instrumentos:** termómetros, pH-metros, balanzas, micropipetas y contadores de litros, cada uno con ID y **verificación vigente hasta (fecha)**. Un instrumento vencido aparece como "No verificado" y no se puede elegir donde la fuente exige verificación.
- **Productos** y **campañas**.

### 1.2 Movimientos de tanque (trazabilidad del contenido)
- El contenido de un tanque se calcula a partir de **movimientos** (entrada / salida / ajuste), que siempre registran L, lote(s), operación de origen, usuario y fecha.
- En **Trituración, paso 6 (Entrega)**: el destino pasa a ser un **selector de tanques del catálogo**. Se conserva el texto libre para registros antiguos. La entrega genera un movimiento de entrada al tanque con el lote vinculado.
- Ajuste manual de contenido: solo Producción o Calidad, con motivo, y queda en la bitácora.
- **No calcular litros a partir de kg de uva ni de la capacidad del tanque.** Si un volumen no está confirmado, se pide al usuario (así lo exigen Dosificación y Maceración).

### 1.3 Componentes compartidos (iguales en los tres módulos)
- **Estructura de pantalla:**
  - **arriba:** tanque, código de operación, etapa, progreso y el botón **Ver resumen**;
  - **abajo:** **Anterior** a la izquierda, **Guardar avance** al centro y **Siguiente** a la derecha;
  - debajo, la lista de lo que falta, como en Recepción.
- **"Ver cómo hacerlo"** en cada actividad: despliega el texto del procedimiento de esa actividad.
- **Pantallas "No aplica":** se omiten según la ruta y quedan marcadas en el informe, nunca con ceros inventados.
- **Observación Sí/No:** si es Sí, se abren comentario, **Tomar foto** y **Adjuntar evidencia**.
- **Registrar incidencia** disponible en todo el flujo:
  - ID automático, módulo, momento o actividad, tipo, hecho, cantidad conocida e incierta, acción inmediata, contención, corrección, recontrol, evaluación y disposición;
  - estados: abierta / corregida y verificada / pendiente de evaluación / cerrada;
  - nunca se borra la respuesta original.
- **Registrar relevo:** saliente, entrante, hora, último control, próxima acción y pendientes. No reinicia relojes.
- **Enmiendas:** editar un dato guardado pide motivo y evidencia opcional, conserva el valor anterior y el nuevo, registra autor y fecha, y recalcula lo que depende de ese dato.
- **Perfiles de parámetros versionados** (genérico, usado por Maceración, Dosificación y Trasiego):
  - estados borrador / aprobado / obsoleto, vigencia, aprobación con rol, código y versión;
  - cada operación **guarda la versión que usó**;
  - cambiar un perfil no modifica operaciones anteriores.
- **Informe imprimible** por operación, más **exportación CSV**.
- **Listado del módulo:** buscador por lote o ID, filtro por estado, "Nuevo" y "Abrir / continuar". Si ya existe una ficha abierta de la misma operación, se continúa en lugar de duplicarla.

### 1.4 Inicio
- Tarjetas: Recepción, Trituración, **Maceración**, **Dosificación** y **Trasiegos**. Las de los módulos nuevos aparecen "Próximamente" hasta que su fase esté lista.
- Acceso a **Configuración** (catálogos y perfiles), según el rol.

### Pruebas de la Fase 1
1. Una entrega de Trituración a T-05 hace que T-05 muestre el lote y sus litros.
2. Un instrumento vencido no se puede seleccionar.
3. Aprobar la versión 2 de un perfil no altera una operación que usó la versión 1.
4. Una incidencia corregida conserva el hallazgo original.

---

## FASE 2 — Módulo Maceración

**Fuente:** `docs/fuente-maceracion-guia.md`, con sus bocetos en `docs/img/maceracion/`. Implementa todas las pantallas, campos, reglas, mensajes y pruebas de esa guía.

### Notas de integración
- **Pantalla 01:**
  - el **lote** viene de Recepción y la **entrega de Trituración** del registro vinculado;
  - el primer triturado se puede tomar de la hora de entrega de Trituración, siempre con su "Fuente de la hora".
- **Pantalla 02:** el tanque de maceración y su **límite real** vienen del catálogo; los **perfiles de maceración** son perfiles versionados de la Fase 1. Sin perfil aprobado:
  - se bloquea el inicio ordinario;
  - se permite igualmente **registrar un contacto que ya ocurrió**, con una incidencia.
- **Reloj:**
  - se calcula a partir de la hora real del primer contacto;
  - no se pausa por relevos ni averías;
  - funciona con fechas completas, incluido el cruce de medianoche.
- **Alertas** (prealerta, objetivo, máximo y control de temperatura vencido):
  - se calculan en la app a partir de la hora real guardada y se muestran en el **centro de avisos**, con banner, sonido y notificación del navegador mientras la app está abierta;
  - al reabrir, se muestran las vencidas;
  - cada alerta guarda su estado (emitida / vista / atendida, quién y cuándo) y no se duplica;
  - incluye un botón **"Probar alarma"** (pantalla 03), que registra el resultado;
  - mostrar la nota "Modelo: las alertas requieren la app abierta".
- **Separación:**
  - receptor del catálogo de tanques;
  - registra un movimiento de salida del tanque de maceración y de entrada al receptor.
- **Metanol:** estado analítico separado del cierre operativo; el campo queda vacío mientras esté pendiente.
- **Vista SPC (solo Calidad):**
  - cartas I y MR de duración y de metanol, con filtros por campaña, producto y perfil;
  - fórmulas de la guía: I = media ± 2,66·MR medio; MR: LC = MR medio, LSC = 3,267·MR medio;
  - el MR no se calcula entre datos separados por faltantes, y se excluyen lotes con motivo;
  - "Registrar señal";
  - **importación CSV** de históricos (sin inventar duraciones).

### Sub-fases (reordenadas el 2026-12-02)
- **2a (hecha):** perfiles de maceración, pantallas 01–03.
- **2b (hecha):**
  - pantallas 04–07 hasta la evaluación de Calidad: inicio y carga, vigilancia básica (reloj, controles de temperatura, prealerta en pantalla), separación con fin físico y evaluación;
  - el fin físico genera los movimientos de vaciado: litros de líquido declarados (salida del tanque y entrada al receptor con el lote) y, con «Separación completa = Sí», el resto como «Salida de sólidos» con destino y responsable;
  - «Conforme» queda bloqueado con cualquier desviación o incidencia de la ficha, aunque esté cerrada (lo correcto es «Desviación evaluada»);
  - datos DEMO: A (DEMO-004, 370 min, Conforme), B (DEMO-005, 385 min, «Atraso», pendiente y retener) y C (DEMO-006, en contacto con el reloj corriendo).
- **2c (implementada, pendiente de revisión):**
  - alertas en la app: prealerta, objetivo, hora máxima y control vencido, emitidas una sola vez según las horas guardadas (aviso tardío si la app estuvo cerrada); estados emitida / vista / atendida; campana en el encabezado, banner, sonido y notificación del navegador; «Modelo: las alertas requieren la app abierta»;
  - atender una prealerta con algún No crea la incidencia «Alarma»; «Atraso» sigue creándose en el fin físico;
  - metanol en la pantalla 07: registros con repeticiones, ID único entre fichas, mg/L vacío si está pendiente, especificación como campo de cada registro (solo Calidad la edita);
  - informe A–H imprimible (`/maceracion/[id]/informe`) con CSV de controles, alertas e incidencias, y CSV del listado de fichas (base del SPC);
  - enmiendas en las pantallas 04 y 06 (incluye la fuente de la hora): corrige y firma Calidad o Enología; recalcula duración, evaluación e incidencia, anula y recrea los movimientos y marca la evaluación como desactualizada;
  - DEMO: A y B con prealerta y objetivo atendidos; B con la hora máxima vista y cerrada al fin físico; metanol pendiente.
- **2d (implementada, pendiente de revisión):** vista SPC en `/maceracion/spc` (enlazada desde el listado), según la Figura 9:
  - filtros de campaña, producto y perfil y versión (inicial: el perfil y la versión más recientes; «Todos» con aviso si se mezclan versiones), selector de serie y «Lotes válidos: n de N»;
  - cartas I y MR en SVG: duración real (min, con horas de referencia) y metanol (solo resultados validados; «Sin datos» si no hay). Se excluyen las fichas sin fin físico, con duración no acreditada o con «Evaluación desactualizada», además de las que Calidad excluya con motivo. El MR solo se calcula entre lotes válidos consecutivos, y un faltante corta la línea;
  - límites calculados de los datos (I: media ± 2,66 · MR medio; MR: LSC = 3,267 · MR medio). «Calcular seguimiento» los fija como versión; los lotes posteriores se comparan contra esa versión hasta que Calidad recalcule con motivo, y las versiones se conservan. Con menos de 10 lotes se avisa que son exploratorios. Llevan la marca DEMO cuando vienen de datos DEMO;
  - señales: regla 1 (punto fuera de LSC o LIC). «Registrar señal» guarda investigación, acción, responsable, verificación y estado (abierta o cerrada);
  - «Exportar datos» (CSV de la serie) e «Importar CSV» de históricos con vista previa (válidas, sin duración, duplicadas, omitidas y con error). El CSV del listado de fichas suma las columnas Campaña y Producto;
  - consultan todos; importar, excluir, calcular y registrar señales es solo de Calidad. El respaldo incluye las importaciones, los históricos, las versiones, las señales y las exclusiones;
  - DEMO: 10 históricos ficticios (HIST-01…10, «DEMO — valores ficticios», HIST-06 sin duración) importados al cargar la demostración.
  - ajustes tras la revisión:
    - **(A)** al recalcular, si la versión incluiría lotes que son señal frente a la versión vigente, se avisa «Esta versión incluye N señales; ensanchan los límites». Para cada lote hay que elegir entre excluirlo con causa asignable (queda como exclusión registrada) o mantenerlo con una justificación escrita, y la elección se guarda en la versión. El primer cálculo no lo pide, porque aún no hay límites fijos;
    - **(B)** un metanol del CSV sin columna de estado, o con un estado distinto de «Validado», se importa como «No validado»: conserva el valor, queda fuera de la serie de metanol y muestra un aviso.

**Prioridad acordada para la tesis:** antes de la 2c se adelantan las pantallas clave de Dosificación y de Trasiego, con datos DEMO terminados y capturas a 1200 px (ver Fases 3 y 4).

### Pruebas
Las de la tabla "Pruebas mínimas antes de entregar" de la guía, con estos ejemplos:
- inicio 08:00 → prealerta 13:15, objetivo 14:00, máximo 14:15;
- de 22:00 a 04:10 del día siguiente → 6 h 10 min;
- fin 14:25 → 385 min, fuera del máximo.

---

## FASE 3 — Módulo Dosificación de correctores de acidez

**Fuentes:**
- `docs/fuente-dosificacion-pantallas.md`, que **define las 14 pantallas y su comportamiento**;
- `docs/fuente-dosificacion-poe.md`, que contiene el procedimiento, los textos de "Ver cómo hacerlo", las tablas de decisión, las equivalencias y los formatos.

Implementa todo lo que piden ambos.

### Notas de integración
- **Pantalla 1:**
  - el tanque viene del catálogo y sus **lotes de origen** se toman de los movimientos de tanque (por ejemplo, T-03 con L-01, L-02 y L-03), cada uno con **"Ver ficha del módulo Recepción"**;
  - se incluye "Vincular lote de origen" manual;
  - el **volumen de mosto** se pide o se toma del confirmado; **nunca** se calcula desde la capacidad ni desde el peso.
- **Parámetros de Dosificación:**
  - es un perfil versionado (Fase 1) por producto y etapa;
  - por defecto, Borgoña blanco semiseco / maceración, con pH de referencia 3,00–3,40 (extremos incluidos);
  - **AT mínima y máxima vacías** hasta que Enología las defina; **no se usa el rango de Recepción**;
  - sin parámetros completos aparecen "Parámetros por completar" y "Ver pendientes";
  - se puede muestrear y analizar, pero **la autorización de la dosis queda bloqueada**.
- **Permisos por rol** (según el usuario de demostración activo):
  - Laboratorio registra análisis, la solución y el ensayo;
  - Enología decide, confirma la selección y autoriza la orden;
  - el revisor (Calidad) verifica el cálculo y el pesaje;
  - Producción y el Operario ejecutan.
- **Cálculos** (con pruebas unitarias):
  - dosis del ensayo = 0,25 g/L × n (25 µL por incremento);
  - m (g) = d (g/L) × V (L), y g/hL ÷ 100 = g/L;
  - kg = g ÷ 1000;
  - mosto de preparación = 10 kg por kg de ácido, **solo si el perfil lo autoriza**;
  - litros = kg ÷ densidad medida.
  - Ejemplo de comprobación: 0,75 g/L × 1 500 L = 1 125 g = 1,125 kg → 11,250 kg de mosto.
- **Ensayo:**
  - una fila a la vez;
  - la siguiente se activa solo después de guardar la lectura;
  - sin tope aprobado no se pueden registrar adiciones.
- **Incorporación:**
  - la confirmación es única: un doble clic o un reintento no crea otra adición;
  - genera un registro en el **historial de adiciones del tanque**.
- **Ruta "Sin corrección":** el ensayo, la preparación y la incorporación quedan como **No aplica**.
- Los registros vinculados por el código de operación y el tanque son: Parámetros, Ficha, Ensayo, Orden e Incidencias de Dosificación.

### Sub-fases sugeridas
- **3a (hecha):** perfil PD y pantallas clave 1, 4, 5, 8 y 9, con DOS-0001 hasta la orden autorizada.
- **3b (hecha, 2026-12-02):** pantallas 2, 3, 6 y 7.
  - **Perfil PD:** campos estructurados de muestreo: vías autorizadas, punto de válvula y criterio de purga, profundidades SUP/MED/INF (vacío = punto no previsto), mL por punto, mezcla previa y condición y plazo de entrega. Sin vía definida, la toma se bloquea; los demás faltantes no bloquean el muestreo.
  - **Pantalla 2:** checklist por fases: puesto (Producción), muestreo y análisis (exigido para continuar), ensayo (antes de «Solución preparada») y pesaje y mezcla (en la 3c). «Falta» lleva comentario y la actividad queda pendiente; Laboratorio confirma sus instrumentos.
  - **Pantalla 3:** vía, checks de la toma, «Registrar toma» (DOS-xxxx-Mn), entrega con acceso cerrado y muestras rotuladas, recepción de Laboratorio con hora y condición, y «Repetir muestra» (-R1), que conserva la anterior.
  - **Pantalla 6:** solución al 50 % m/v; una concentración distinta bloquea el ensayo hasta revisar el protocolo.
  - **Pantalla 7:** fila «Sin adición»; adiciones de 25 µL de una en una; se detiene sola al alcanzar el pH objetivo o el tope; «Finalizar ensayo» con motivo.
  - **Pantalla 8:** solo acepta dosis alcanzadas en el ensayo.
  - **DEMO:** DOS-0002 empieza en la pantalla 2.
- **3c (hecha, 2026-12-02):** pantallas 10 a 14, en dos bloques (10–12 y 13–14); la 3d prevista quedó incluida.
  - **Perfil PD:** dos campos obligatorios nuevos, «Tiempo de mezcla» y «Espera del control posterior» (minutos). La DEMO se recarga.
  - **Pantalla 10:**
    - el pesaje exige el grupo «pesaje y mezcla» de la pantalla 2 y la orden autorizada;
    - la diferencia con lo autorizado se compara con la tolerancia del perfil;
    - un pesaje fuera de tolerancia bloquea la preparación: se registra uno nuevo y el anterior se conserva;
    - el revisor es otra persona (Producción o Calidad);
    - mosto = peso real revisado × 10, solo si ficha y orden lo autorizan; los litros solo se muestran con la densidad medida por Laboratorio.
  - **Pantalla 11:**
    - verificación del operario más un revisor distinto;
    - inicio, interrupciones en g de ácido o en kg de preparación (con incidencia) y reanudación;
    - el fin se confirma una sola vez.
    - Sin interrupciones, la conciliación es automática (= peso real). Con interrupciones, Enología concilia en g y da una disposición por cada interrupción; si la cantidad es incierta, el flujo no avanza.
  - **Pantalla 12:**
    - Producción registra el ciclo (equipo, inicio, fin y duración frente al tiempo del perfil).
    - Una falla abre una incidencia y deja la mezcla «Pendiente de evaluación»; un ciclo adicional requiere la instrucción de Enología.
    - Hora del control = fin de la mezcla + la espera del perfil.
  - **Pantalla 13:**
    - muestras MPn por la misma vía y los mismos puntos del plan, con las reglas de toma, entrega y recepción de la pantalla 3 y los análisis de la 4;
    - tabla inicial · posterior · objetivo;
    - «Cumple» = pH y AT dentro del intervalo y homogeneidad conforme; el objetivo 3,35 es informativo.
    - «Autorizar continuación» solo si todo cumple y no hay incidencias abiertas; si no, solo «Retener» (con «Solicitar evaluación» e incidencia).
  - **Pantalla 14:**
    - resumen final («No aplica» o «Pendiente», nunca 0);
    - condición final (Producción) y cierre firmado por Enología con la siguiente etapa;
    - una operación retenida se cierra «Retenida para evaluación» si no hay incidencias abiertas, y ofrece «Nueva operación vinculada»;
    - «Editar información» (Calidad o Enología, con motivo): una corrección recalcula la conciliación automática y anula el cierre firmado;
    - «Ver historial» con la línea de tiempo;
    - informe imprimible en `/dosificacion/[id]/informe`, más CSV de resultados e incidencias.
  - **Historial de adiciones del tanque:**
    - en las pantallas 1, 5 y 9 aparece como «Adiciones anteriores a esta operación»: solo otras operaciones del tanque incorporadas antes de abrir esta, más las órdenes autorizadas sin incorporar;
    - en la pantalla 14 y en el informe aparece como «Historial de adiciones del tanque», que incluye la incorporación de la propia operación.
  - **Pantalla 9:** el aviso de la orden autorizada depende del estado:
    - «continúa con el pesaje» solo antes de pesar;
    - «Orden en ejecución · estado», con enlace a la pantalla en curso;
    - «Orden ejecutada y operación cerrada», con enlace al cierre.
  - **DEMO:**
    - DOS-0001 llega al cierre: 1 127 g, 11,27 kg de mosto, incorporación sin interrupciones, remontado de 20 min, MP1–MP3 con pH 3,37/3,36/3,35, continuación y cierre.
    - DOS-0003 (T-02) se cierra «Sin corrección»: pantallas 6–13 No aplica.

---

## FASE 4 — Módulo Trasiego

**Fuente:** `docs/fuente-trasiego-guia.md`, con sus bocetos en `docs/img/trasiego/`. Implementa sus 7 pantallas, el registro de incidencias y reanudación, las reglas comunes y las pruebas.

### Notas de integración
- Los tanques de origen y receptor vienen del catálogo, con su contenido, límite real y lote. El cierre genera los **movimientos** de salida y entrada con el volumen real.
- La **manguera, la bomba y el contador** vienen del catálogo de equipos e instrumentos, con limpieza y verificación vigentes.
- **Lecturas del contador:** se ingresan a mano y se rechazan las lecturas decrecientes.
- **Estados:** Borrador → Preparación validada → En ejecución ↔ Pausada → Finalización física → Pendiente de evaluación → Cerrada / No ejecutado. El estado analítico de la acidez volátil es independiente.
- La **especificación de acidez volátil** es un parámetro versionado de Calidad. Sin especificación no se evalúa: el estado queda "Pendiente".
- **No mostrar ningún "oxígeno = 0" ni porcentaje de exposición calculado.**

### Sub-fases (orden real)
- **Pantallas clave (hecho):** 01, 02, 05, 06 y 07 con incidencias, DEMO TRA-0001 cerrada y capturas de la Figura 13.
- **4b (hecho):** 03 Limpieza y 04 Montaje.
  - 03: tarjetas por equipo (receptor, manguera, bomba y accesorios) con comprobación, hallazgo + acción y reinspección; el No original se conserva. La referencia de limpieza del catálogo se consulta, no se reemplaza: si está vencida, la reinspección exige una nueva limpieza con otro código. El catálogo no se modifica. Los hallazgos quedan en la ficha (no son incidencias).
  - 04: la manguera y la bomba de la 03 (solo lectura), tipo de entrada, instrucción de bomba y 13 preguntas Sí/No; un Sí después de un No exige la corrección. «Validar preparación» (Operario/a o Producción/Planta) deja 01–04 de solo lectura.
  - Las fichas guardadas antes se normalizan sin inventar respuestas.
  - DEMO: TRA-0001 con 03/04 completas (todo Sí); TRA-0002 detenida en la 03 (MAN-01 con LIM-020 vencida para probar el hallazgo).
- **4c (hecho):** informe imprimible de la ficha en `/trasiego/[id]/informe`, con los bloques A–G del Anexo A (A: 01–02 · B: 03–04 · C: 05 · D: incidencias y reanudación · E: 06 · F: evaluación de Calidad · G: acidez volátil) más los relevos.
  - CSV de preparación, controles, acidez volátil e incidencias; el listado exporta las fichas.
  - Los datos faltantes quedan vacíos (no cero); los registros originales (No, hallazgos, controles omitidos) se exportan junto a su corrección.

### Pruebas
Las de la guía, por ejemplo:
- 4 800 L → 50 % en 2 400 L;
- lectura inicial 1 200 L y actual 3 600 L → 2 400 L transferidos.

---

## Al final de cada fase
- Resumen de los cambios y decisiones, y los pasos para probarlo en la vista previa de Vercel (rama propia).
- No hagas commit; yo lo hago.
