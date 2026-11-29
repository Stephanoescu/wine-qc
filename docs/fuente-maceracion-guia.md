**PROPUESTA DE IMPLEMENTACIÓN**

# Módulo web de maceración

Guía de pantallas, campos y validaciones para el programador

Objetivo: trasladar el Standard Work de control del tiempo de maceración a VitiControl-IE, conservando el diseño del módulo de recepción y la guía de trasiego. Describe qué construir en la web; no sustituye la ejecución física.

## Acceso al módulo

Desde Inicio, agregar la tarjeta «Maceración». Abrir listado con buscador por lote/ID, filtro por estado y botón «Nueva maceración». Cada fila muestra lote, ID, tanque, parámetros aplicados, inicio real, tiempo transcurrido, próxima alerta, estado y «Abrir / continuar». Acceso separado a «Parámetros de maceración», «Equipos» y «Seguimiento SPC» para usuarios autorizados.

## Recorrido propuesto

| **Pantalla**                    | **Finalidad**                                                  |
|---------------------------------|----------------------------------------------------------------|
| **01 · Identificación**         | Seleccionar lote, orden y recipiente.                          |
| **02 · Parámetros y capacidad** | Cargar parámetros aprobados por variedad, capacidad y reserva. |
| **03 · Preparación**            | Comprobar recursos y probar alarmas.                           |
| **04 · Inicio y carga**         | Registrar primer triturado y carga real.                       |
| **05 · Vigilancia**             | Temporizador, temperatura, alertas e incidencias.              |
| **06 · Separación**             | Decisión, separación física y duración real.                   |
| **07 · Revisión**               | Evaluación y seguimiento posterior del metanol.                |
| **Vista de Calidad · SPC**      | Analizar duración y metanol por campaña.                       |

## Referencia visual entregada

<img src="img/maceracion/media/image1.png" style="width:5in;height:3.0347in" />

Figura 1. Módulo de recepción facilitado por la usuaria: conservar encabezado, barra de progreso, campos y mensajes.

Fuente funcional: SW-MAC-01 v1.2, actividades 1–22, sección 8 y anexos A–E. Las pantallas y botones son propuestas; todos los valores de los bocetos son demostrativos.

# 01 Identificación del lote

Actividad 4 · Anexo A, bloque A

Vincular la maceración a la uva recibida y a su orden.

<img src="img/maceracion/media/image2.png" style="width:6.1in;height:3.30417in" />

Figura 2. Boceto de pantalla 1; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**             | **¿Qué significa?**                                     | **¿Quién lo define / cómo se llena?**                                                     | **Ejemplo ilustrativo**     |
|------------------------------------|---------------------------------------------------------|-------------------------------------------------------------------------------------------|-----------------------------|
| **Código de lote**                 | Identifica la uva recibida.                             | Lista de lotes existentes de recepción; el operario elige.                                | LOT-2026-7751               |
| **Producto asociado**              | Vino que se elaborará.                                  | Automático desde la orden vinculada al lote; solo lectura.                                | Borgoña Blanco Semiseco     |
| **Orden / entrega de trituración** | Documento que identifica la uva entregada a maceración. | Seleccionar orden existente; si no está digitalizada, ingresar referencia comprobable.    | TRIT-024                    |
| **Campaña / fecha**                | Periodo de producción y fecha de operación.             | Elegir campaña del catálogo; fecha local propuesta por la web, confirmar.                 | Campaña piloto / 27-11-2026 |
| **Tanque de maceración**           | Recipiente donde permanecen mosto y pieles.             | Lista de tanques asignados y disponibles; el operario confirma código físico.             | MC-02                       |
| **Variedad de uva**                | Tipo de uva del lote.                                   | Automático desde recepción; no se escribe nuevamente.                                     | Borgoña Blanca              |
| **Operario ejecutor**              | Persona que realiza el trabajo.                         | Lista de usuarios de Producción; confirmar ejecutor. Guardar también usuario registrador. | Operario OP-01              |
| **ID de maceración**               | Código único de esta operación, distinto del lote.      | Generación automática; buscar ficha abierta para evitar duplicados.                       | MAC-0001                    |
| **Identidad / contacto existente** | Confirma coincidencia de etiqueta, orden y entrega.     | Sí/No; si ya hubo trituración, permitir registrar hora real aunque falten requisitos.     | Sí; primer triturado 08:00  |
| **Continuar / Guardar borrador**   | Avanza o conserva datos sin iniciar el proceso.         | Botones; guardar y validar identidad.                                                     | Borrador guardado           |

**Regla para avanzar:** No habilitar un inicio ordinario si la identidad no coincide. Si ya existe contacto, guardar el hecho y avisar a Calidad; no impedir que se registre.

# 02 Parámetros y capacidad del tanque

Actividades 1, 2 y 5 · Anexo A, bloque A; anexos B y C

Cargar las condiciones aprobadas según la variedad y reservar equipos.

<img src="img/maceracion/media/image3.png" style="width:5.8in;height:3.14167in" />

Figura 3. Boceto de pantalla 2; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**           | **¿Qué significa?**                                         | **¿Quién lo define / cómo se llena?**                                                                       | **Ejemplo ilustrativo**                               |
|----------------------------------|-------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|-------------------------------------------------------|
| **Parámetros de maceración**     | Conjunto de condiciones autorizadas para la uva y producto. | Lista de perfiles aprobados compatibles; único perfil: carga automática; varios: seleccionar el autorizado. | PM-001 v1 (solo ejemplo)                              |
| **Tiempo mínimo**                | Menor duración de contacto permitida.                       | Enología fija el valor en configuración; web lo muestra sin editar.                                         | 5 h 45 min; con inicio 08:00, fin mínimo 13:45        |
| **Tiempo objetivo**              | Duración que se busca alcanzar al completar la separación.  | Enología lo fija; web lo recupera del perfil, no lo calcula por variedad.                                   | 6 h; fin objetivo 14:00                               |
| **Tiempo máximo**                | Mayor duración autorizada.                                  | Enología lo fija; web alerta si se excede.                                                                  | 6 h 15 min; fin máximo 14:15                          |
| **Límite real de trabajo (L)**   | Máxima carga autorizada del tanque, no capacidad nominal.   | Catálogo de equipos (Anexo C), confirmado por Planta.                                                       | 8 500 L únicamente ejemplo; nominal estimada 10 000 L |
| **Contenido existente (L)**      | Cantidad que ya hay dentro del tanque.                      | Operario verifica inventario y tanque; debe estar vacío para flujo habitual.                                | 0 L                                                   |
| **Carga prevista (L)**           | Mezcla de uva triturada que se planea introducir.           | Planta registra cantidad con soporte de medición; unidad compatible.                                        | 8 333 L, estimación ilustrativa                       |
| **Capacidad disponible (L)**     | Espacio que se puede usar.                                  | Automático: límite real menos contenido; comparar con carga.                                                | 8 500 − 0 = 8 500 L                                   |
| **Tiempo previsto para separar** | Duración estimada del escurrido/prensado hasta terminar.    | Planta estima por equipo, carga y registros; Enología aprueba. Se recupera de perfil/orden.                 | 30 min; iniciar a las 13:30                           |
| **Preparación / aviso previo**   | Margen para alistar equipos y anticipación total de aviso.  | Margen aprobado por Planta/Enología; aviso = margen + separación.                                           | 15 + 30 = 45 min; aviso 13:15                         |

Regla para avanzar: Bloquear inicio ordinario sin perfil, límite real acreditado, capacidad suficiente o reserva confirmada. Las cifras del boceto son ilustrativas, no valores precargados de producción. Mostrar detalle del rango de temperatura, frecuencia, punto y criterio del perfil. Planta selecciona equipo, receptor y personal y confirma reserva.

# 03 Preparación de equipos y alarmas

Actividades 3, 5 y 6 · Anexo A, bloque B; Anexo C

Verificar físicamente los recursos antes del nuevo contacto.

<img src="img/maceracion/media/image4.png" style="width:6.1in;height:3.30417in" />

Figura 4. Boceto de pantalla 3; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**                     | **¿Qué significa?**                                            | **¿Quién lo define / cómo se llena?**                                       | **Ejemplo ilustrativo**              |
|--------------------------------------------|----------------------------------------------------------------|-----------------------------------------------------------------------------|--------------------------------------|
| **Identidad del lote y orden**             | Coincidencia de códigos físicos y documentos.                  | Operario marca Sí/No después de revisar.                                    | Sí: ambos LOT-2026-7751              |
| **Perfil aprobado y vigente**              | Condiciones firmadas antes de triturar.                        | Web verifica estado, vigencia y versión; operario confirma consulta.        | PM-001 v1 aprobado (ejemplo)         |
| **Recipiente y línea limpios**             | Ausencia de residuos, suciedad, daños y fugas.                 | Sí/No tras inspección y consulta de limpieza; fecha, ID y responsable.      | Sí; LIM-024                          |
| **Capacidad / cierre / venteos**           | Espacio suficiente, cierre correcto y salidas de gases libres. | Sí/No tras revisión física y límite del catálogo.                           | Sí; sin obstrucción                  |
| **Equipo de carga, separación y receptor** | Medios libres y aptos para operar.                             | Planta confirma reserva; operario comprueba códigos, conexiones y estado.   | Sí; EQ-SEP-01 / T-05                 |
| **Termómetro verificado**                  | Instrumento con control vigente y sonda limpia.                | Sí/No; registrar ID y referencia de verificación.                           | TM-01 / VER-015                      |
| **Reloj, alarma y respaldo**               | Hora correcta, aviso recibido y temporizador alternativo.      | Prueba real; guardar hora, resultado y responsable.                         | Sí; prueba 07:50                     |
| **Operario y relevo / acceso**             | Personal asignado y ficha disponible.                          | Sí/No; confirmar nombres y acceso de respaldo.                              | Sí; OP-01 y OP-02                    |
| **Validar preparación**                    | Comprueba todos los requisitos críticos.                       | Si No, registrar hallazgo, corregir y repetir sin borrar respuesta inicial. | No: termómetro pendiente; no iniciar |

**Regla para avanzar:** Validar preparación solo con requisitos críticos acreditados. Si el contacto ya empezó, conservar inicio y registrar desviación sin bloquear las acciones físicas de protección.

# 04 Inicio real y carga

Actividades 7 y 8 · Anexo A, bloque C

Registrar el primer contacto del mosto con los hollejos.

<img src="img/maceracion/media/image5.png" style="width:6.1in;height:3.30417in" />

Figura 5. Boceto de pantalla 4; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**              | **¿Qué significa?**                                    | **¿Quién lo define / cómo se llena?**                                                                  | **Ejemplo ilustrativo**             |
|-------------------------------------|--------------------------------------------------------|--------------------------------------------------------------------------------------------------------|-------------------------------------|
| **Primer triturado (fecha y hora)** | Primer contacto del mosto con las pieles.              | Recuperar registro de trituración o ingresar hora real con soporte.                                    | 27/11/2026 08:00                    |
| **Fuente de la hora**               | Evidencia de cuándo ocurrió el contacto.               | Lista: registro de trituración / soporte de contingencia / otro documentado.                           | Entrega TRIT-024                    |
| **Hora de digitación**              | Momento en que se guarda el dato en web.               | Automática; distinta de hora real.                                                                     | 08:10                               |
| **Inicio / fin de carga**           | Horas en que se introduce la uva triturada.            | Operario registra hechos reales, equipo y responsable.                                                 | 08:05 / 08:30                       |
| **Cantidad real y unidad**          | Mezcla efectivamente cargada.                          | Campo numérico con unidad y soporte; comparar con capacidad en unidad compatible.                      | 8 300 L                             |
| **Método de medición**              | Cómo se obtuvo la cantidad.                            | Seleccionar método habilitado del equipo o registrar soporte validado.                                 | Registro de carga RC-024            |
| **Prealerta / objetivo / máximo**   | Horas calculadas para preparar y completar separación. | Automático desde inicio real y perfil; incluir fecha y fin mínimo.                                     | 13:15 / 14:00 / 14:15; mínimo 13:45 |
| **Tiempo desde primer contacto**    | Duración acumulada, incluye carga y esperas.           | Automático: hora actual menos inicio real, persistente en servidor.                                    | 08:30 → 30 min                      |
| **Registrar contacto**              | Guarda el hecho y activa seguimiento.                  | Si inicio desconocido, guardar incidencia sin inventar hora; confirmar cierre/venteos y lote separado. | En contacto desde 08:00             |

**Regla para avanzar:** Registrar hechos reales incluso si son tardíos, fuera de rango o falta preparación. Una incoherencia se guarda como dato observado pendiente de aclaración, sin generar una duración ficticia.

# 05 Vigilancia y alertas

Actividades 9–13 · Anexo A, bloques C, D y E

Supervisar temperatura, tiempo y disponibilidad de separación.

<img src="img/maceracion/media/image6.png" style="width:6.1in;height:3.30417in" />

Figura 6. Boceto de pantalla 5; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**            | **¿Qué significa?**                             | **¿Quién lo define / cómo se llena?**                                                                      | **Ejemplo ilustrativo**                     |
|-----------------------------------|-------------------------------------------------|------------------------------------------------------------------------------------------------------------|---------------------------------------------|
| **Tiempo transcurrido**           | Contacto acumulado desde primer triturado.      | Automático; no se pausa por averías ni relevo.                                                             | 05 h 15 min a las 13:15                     |
| **Objetivo de fin**               | Hora a la que se busca terminar separación.     | Automático: inicio + objetivo aprobado.                                                                    | 14:00                                       |
| **Hora máxima**                   | Última hora permitida por perfil.               | Automático: inicio + máximo; si vence, alertar y registrar desviación.                                     | 14:15                                       |
| **Prealerta**                     | Aviso para preparar separación.                 | Servidor calcula y emite; registrar atención, responsable y disponibilidad de equipo, receptor y personal. | 13:15; atender y confirmar Sí/No            |
| **Temperatura medida (°C)**       | Lectura real del mosto y sólidos.               | Operario ingresa lectura; web compara con rango aprobado.                                                  | 12,1 °C, solo ejemplo                       |
| **Punto / instrumento**           | Lugar de medición y termómetro empleado.        | Punto del perfil; seleccionar instrumento verificado del catálogo.                                         | P-01 / TM-01                                |
| **Fecha y hora real**             | Momento de la comprobación.                     | Operario confirma; guardar hora prevista y de registro aparte.                                             | 27/11/2026 13:15                            |
| **Condición del recipiente**      | Estado observado durante el control.            | Opciones: sin anomalías / fuga / suciedad / contaminación / otra; describir.                               | Sin anomalías                               |
| **Añadir control / No realizado** | Registrar lectura inicial, periódica u omisión. | Una fila por control; si omitido, motivo; si tardío, hora real; no copiar ni escribir cero.                | No realizado: instrumento averiado          |
| **Registrar relevo / Incidencia** | Cambio de responsable o desviación.             | Formulario con datos de ambos operarios o hallazgo, acción y aviso a Enología.                             | OP-01 entrega a OP-02 a las 12:00           |
| **Guardar control**               | Conserva medición y programa próximo control.   | Guardar original y recontrol por separado; mostrar historial y siguiente hora según perfil.                | Control guardado; próxima hora según perfil |

**Regla para avanzar:** El aviso no detiene la maceración. Si se supera el máximo, mantener conteo y escalar. La alerta debe funcionar aunque la pantalla no esté abierta; prever respaldo y prueba de entrega.

# 06 Separación y fin físico

Actividades 14–18 · Anexo A, bloques E y F; Anexo C

Registrar la separación completa y calcular el tiempo real.

<img src="img/maceracion/media/image7.png" style="width:6.1in;height:3.30417in" />

Figura 7. Boceto de pantalla 6; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**            | **¿Qué significa?**                                           | **¿Quién lo define / cómo se llena?**                                                            | **Ejemplo ilustrativo**       |
|-----------------------------------|---------------------------------------------------------------|--------------------------------------------------------------------------------------------------|-------------------------------|
| **Decisión de Enología**          | Autorización y criterio para separar.                         | Enología registra decisión, hora, motivo y responsable; revisar controles y disponibilidad.      | Separar según perfil; 13:30   |
| **Equipo / receptor**             | Equipo usado y tanque que recibe el mosto.                    | Seleccionar códigos; confirmar limpieza y espacio.                                               | EQ-SEP-01 / T-05              |
| **Inicio físico de separación**   | Momento en que empieza el escurrido o prensado.               | Operario registra fecha/hora real y método.                                                      | 27/11/2026 13:30              |
| **Fin físico del contacto**       | Momento en que líquido y sólidos quedan separados.            | Operario registra fecha/hora real y verificador; conservar digitación.                           | 27/11/2026 14:10              |
| **Separación completa**           | Confirma que no queda material en contacto en este ID.        | Sí/No; si No, mantener conteo abierto.                                                           | Sí                            |
| **Duración real**                 | Tiempo total desde inicio hasta fin, incluidas esperas.       | Automático: fin − primer contacto; fechas completas.                                             | 14:10 − 08:00 = 6 h 10 min    |
| **Diferencia frente al objetivo** | Minutos de adelanto o retraso respecto a lo previsto.         | Automático: duración real − objetivo.                                                            | 370 − 360 = +10 min           |
| **Evaluación temporal**           | Comparación con mínimo y máximo, sin redondear.               | Automático: dentro / antes / después / no acreditado.                                            | 370 min dentro de 345–375 min |
| **Registrar fin físico**          | Guarda el fin real aunque incumpla el tiempo.                 | No cerrar reloj sin separación completa; si fuera de rango, abrir incidencia.                    | 14:25 → exceso de 10 min      |
| **Entrega y limpieza**            | Identifica destino de líquido y sólidos y limpieza posterior. | Formulario adicional: cantidad, unidad, receptor, destino, hora, responsable y registro Anexo C. | T-05; LIM-025                 |

**Regla para avanzar:** Permitir registrar el fin real aunque sea anticipado, tardío o tenga controles faltantes; exigir evaluación. Si falta evidencia de inicio/fin, duración no acreditada, nunca cero.

# 07 Revisión y seguimiento del metanol

Actividades 19–21 · Anexo A, bloques G y H

Calidad evalúa la ejecución y vincula el resultado posterior.

<img src="img/maceracion/media/image8.png" style="width:6.1in;height:3.30417in" />

Figura 8. Boceto de pantalla 7; los datos mostrados no son registros reales.

## Guía de lectura de cada campo

| **Campo de la imagen**       | **¿Qué significa?**                                  | **¿Quién lo define / cómo se llena?**                                                                           | **Ejemplo ilustrativo**                      |
|------------------------------|------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|----------------------------------------------|
| **Resultado operativo**      | Evaluación de cómo se ejecutó maceración.            | Calidad elige: Conforme / Desviación evaluada / Pendiente de evaluación; fundamento y firma.                    | Pendiente de evaluación                      |
| **Disposición del producto** | Decisión sobre el destino del lote.                  | Calidad selecciona continuar o retener; responsable y seguimiento.                                              | Retener hasta revisión                       |
| **Estado de metanol**        | Situación del análisis posterior.                    | Opciones: Pendiente / Validado / Observado (propuesta); independiente del cierre operativo.                     | Pendiente                                    |
| **Etapa de muestreo**        | Momento en que se toma muestra.                      | Fijo según SW: vino terminado antes del envasado.                                                               | Vino terminado                               |
| **ID de muestra**            | Código de muestra vinculado al lote y operaciones.   | Generar/registrar código único; no duplicar por repetición.                                                     | ME-024                                       |
| **Volumen de muestra**       | Cantidad de vino recogida para ensayo.               | Mostrar 250 mL según SW; confirmar toma real y etiqueta.                                                        | 250 mL                                       |
| **Metanol (mg/L)**           | Concentración determinada por laboratorio.           | Ingresar resultado validado en mg/L; si pendiente, dejar vacío. No calcular desde tiempo.                       | Sin resultado (pendiente)                    |
| **Informe de laboratorio**   | Evidencia del resultado analítico.                   | Adjuntar/referenciar informe, método, laboratorio, fecha y unidad; guardar repeticiones.                        | INF-ME-024                                   |
| **Guardar evaluación**       | Conserva decisión operativa y seguimiento analítico. | Calidad registra especificación vigente y evaluación; 250 mg/L es referencia del proyecto, no límite universal. | Fuera de especificación → revisión/retención |
| **Detalle de muestreo**      | Trazabilidad de toma, conservación y entrega.        | Formulario adicional: tanque/punto, fecha/hora, muestreador, etiqueta, entrega y receptor.                      | T-05 / punto definido por Calidad            |

**Regla para avanzar:** Conforme solo con requisitos acreditados y sin desviaciones. Cierre operativo, disposición y estado analítico deben guardarse por separado. No calcular metanol a partir del tiempo.

# Vista de Calidad · Seguimiento SPC

Actividad 22 · sección 7.2 y Anexo D

Acceso desde el listado del módulo, no como requisito para que el operario termine una maceración.

<img src="img/maceracion/media/image9.png" style="width:6.1in;height:3.30417in" />

Figura 9. Boceto de las cartas I y MR; puntos esquemáticos, no datos de la bodega.

## Guía de lectura de cada campo

| **Campo de la imagen**                    | **¿Qué significa?**                                                  | **¿Quién lo define / cómo se llena?**                                                                        | **Ejemplo ilustrativo**             |
|-------------------------------------------|----------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|-------------------------------------|
| **Campaña / producto / perfil y versión** | Filtros para comparar operaciones semejantes.                        | Calidad selecciona del catálogo; incluir periodo y método analítico.                                         | Piloto / Borgoña Blanco / PM-001 v1 |
| **Serie**                                 | Variable que se analizará.                                           | Lista: Duración (h) o Metanol (mg/L). Graficar separadamente.                                                | Duración (h)                        |
| **Lotes válidos**                         | Cantidad de lotes con datos acreditados y comparables.               | Automático; 10 lotes del piloto, una observación por lote; excluir con motivo.                               | 10 de 10, ejemplo                   |
| **Carta I**                               | Gráfico de valores individuales por orden de inicio.                 | Automático: media y límites estadísticos del SW (ver sección 7.2).                                           | Una duración de 6,00 h              |
| **Carta MR**                              | Gráfico de diferencia absoluta entre dos lotes consecutivos válidos. | Automático: no unir datos separados por faltantes; primera fila sin MR.                                      | \|6,25 − 6,00\| = 0,25 h            |
| **LC / LIC / LSC**                        | Línea central y límites inferior y superior de control estadístico.  | Calcular I: media ± 2,66 MR medio; MR: media MR, 0 y 3,267 MR medio.                                         | No son límites operativos           |
| **Ver metanol**                           | Cambia a serie de resultados analíticos por lote.                    | Solo informes validados, sin inventar faltantes.                                                             | Metanol (mg/L)                      |
| **Registrar señal**                       | Documenta hallazgo estadístico.                                      | Calidad revisa MR primero; registra investigación, acción, responsable y verificación.                       | Punto fuera de LSC                  |
| **Exportar datos / Calcular seguimiento** | Descarga tabla o actualiza cartas.                                   | Guardar n, medias, límites, versión y datos incluidos. Sin límites concluyentes con un dato o MR medio cero. | Exportar campaña piloto             |

**Regla para avanzar:** No inventar tiempos para los 30 registros históricos sin duración. No rellenar faltantes; no recalcular límites para ocultar señales. Una carta dentro de límites no demuestra conformidad; 10 lotes generan límites preliminares.

# Configuración previa · Parámetros de maceración

Vista independiente para Enología · Anexo B del Standard Work. No es una pantalla que el operario deba llenar por cada lote.

## Cómo se crea el primer perfil

En Inicio \> Maceración \> Parámetros de maceración, Enología pulsa «Nuevo perfil». Selecciona variedad, producto, etapa y condición de uva; completa tiempos, temperatura y criterios con sustento técnico y pruebas de bodega. Planta aporta los tiempos de preparación y separación. La web genera el código y versión al guardar; solo después de la aprobación el perfil aparece en la lista del operario. No se genera un perfil por cada lote.

## Campos del formulario y tabla de consulta

| **Campo de la imagen**          | **¿Qué significa?**                                     | **¿Quién lo define / cómo se llena?**                                                               | **Ejemplo ilustrativo**                                        |
|---------------------------------|---------------------------------------------------------|-----------------------------------------------------------------------------------------------------|----------------------------------------------------------------|
| **Variedad / producto / etapa** | Identifica para qué proceso se aprueban los parámetros. | Lista de variedades de recepción; producto y etapa de orden. Enología selecciona condición de uva.  | Borgoña Blanca / Borgoña Blanco Semiseco / etapa por confirmar |
| **Tiempo mínimo**               | Menor duración aceptada para terminar contacto.         | Enología establece con criterio técnico y pruebas de bodega; ingresar horas y minutos.              | 5 h 45 min (345 min)                                           |
| **Tiempo objetivo**             | Duración deseada para terminar contacto.                | Enología ingresa horas/minutos; no se elige por costumbre ni se deduce automáticamente.             | 6 h (360 min)                                                  |
| **Tiempo máximo**               | Mayor duración autorizada.                              | Enología ingresa horas/minutos; sistema valida mínimo ≤ objetivo ≤ máximo.                          | 6 h 15 min (375 min)                                           |
| **Temperatura mínima/máxima**   | Intervalo de temperatura permitido.                     | Campos numéricos °C; Enología fija ambos según proceso y prueba.                                    | Valores pendientes de aprobación                               |
| **Frecuencia / punto / método** | Cuándo, dónde y cómo medir.                             | Enología configura minutos, punto y método; desplegable de instrumentos habilitados.                | Cada 60 min; P-01 (ejemplos)                                   |
| **Separación prevista**         | Tiempo para retirar mosto de sólidos.                   | Planta estima con carga y rendimiento del equipo; Enología aprueba. Campo min.                      | 30 min (ejemplo, no medido)                                    |
| **Margen de preparación**       | Tiempo para alistar personal, equipo y receptor.        | Planta estima con observación del trabajo; Enología aprueba. Campo min.                             | 15 min (ejemplo)                                               |
| **Criterio / aprobación**       | Qué revisar antes de separar y quién autoriza.          | Texto de criterio y acción; fecha, vigencia, firma, fundamento. Botones Guardar borrador / Aprobar. | PM-001 v1; estado Borrador hasta aprobación                    |

Ejemplo de opciones que verá el operario al seleccionar su lote. Estos registros son demostrativos; en producción solo se muestran perfiles aprobados y vigentes.

| Variedad / producto                      | Perfil         | Mín. / objetivo / máx. | Estado              |
|------------------------------------------|----------------|------------------------|---------------------|
| Borgoña Blanca / Borgoña Blanco Semiseco | PM-001 v1      | 5:45 / 6:00 / 6:15 h   | Ejemplo sin aprobar |
| Otra variedad o condición                | Por configurar | Sin valores aprobados  | No seleccionable    |

## Carga automática al elegir lote

Si coincide un único perfil aprobado, mostrarlo automáticamente. Si hay varios compatibles, seleccionar el que Enología autorice. Si no hay ninguno, mostrar «No existe configuración aprobada para esta uva y producto» y bloquear el inicio ordinario. El primer contacto ya ocurrido siempre se puede registrar con incidencia.

Ejemplo: primer contacto 08:00; mínimo 13:45, objetivo de fin 14:00 y máximo 14:15. La web muestra las tres horas; el operario no escoge una duración. Planta prepara equipos a las 13:15 (45 min antes) y se prevé comenzar a separar a las 13:30. Enología decide según perfil y controles; el fin real se registra aunque quede fuera del intervalo. Todos los valores del ejemplo están pendientes de validación.

# Incidencias, relevos y configuración

Accesos transversales a la ficha · Anexo A, bloques D y E; anexos B y C.

## Registro de incidencias

Mostrar «Registrar incidencia» desde todas las pantallas de operación. Si el contacto existe, el reloj sigue contando. No se bloquea la separación física necesaria para proteger el producto.

| **Campo / elemento**     | **Qué debe implementar**                                                                                                                                                                                               |
|--------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Hallazgo**             | ID automático, tipo (identidad, capacidad, perfil, temperatura, fuga, contaminación, alarma, atraso, omisión u otro), fecha/hora real, descripción y responsable; lectura original si aplica.                          |
| **Acción y seguimiento** | Persona informada y hora, acción autorizada, ejecutor, evidencia, fecha/hora, nueva verificación, resultado, decisión de Enología, destino y pendientes con responsable y fecha. Conservar original aunque se corrija. |
| **Relevo**               | Saliente, entrante, hora, último control, próxima acción, alertas/incidencias pendientes y confirmación de recepción de avisos. No reiniciar el reloj.                                                                 |

## Mensajes sugeridos

| **Hallazgo**                                  | **Mensaje en la web**                                                                                    |
|-----------------------------------------------|----------------------------------------------------------------------------------------------------------|
| **Temperatura fuera de rango**                | Registre la lectura, informe a Enología y repita con instrumento verificado. Conserve el valor original. |
| **Prealerta no atendida / equipo ocupado**    | Avise a Planta y Enología. Prepare respaldo; el tiempo de contacto sigue transcurriendo.                 |
| **Hora desconocida / fin fuera de intervalo** | Registre el hecho real y solicite evaluación. No cambie el perfil ni reconstruya datos.                  |

## Configuración previa (usuarios autorizados)

| **Campo / elemento**     | **Qué debe implementar**                                                                                                                                                                                                                                                                                                             |
|--------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Parámetros · Anexo B** | Configurar y aprobar desde la vista independiente descrita en la página anterior. Conservar código, versión, vigencia y condiciones aplicadas en cada ficha; no modificar registros previos cuando cambie un parámetro.                                                                                                              |
| **Equipos · Anexo C**    | Catálogo de equipo, ID, ubicación, marca/modelo/ficha, capacidad nominal y límite real con unidad, medio de carga/separación, entrada/salida, duración y fuente; referencias de limpieza, mantenimiento, calibración, reloj y prueba de alarma, vigencia y responsable. Adjuntar soporte original; no reemplazar programas técnicos. |

# Reglas comunes y pruebas de entrega

Validaciones digitales (Poka-Yoke) y continuidad del registro. Anexo E del Standard Work.

| **Campo / elemento**           | **Qué debe implementar**                                                                                                                                                                                                                                                         |
|--------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Navegación y estados**       | Anterior / Continuar / Guardar borrador. Estados propuestos: Borrador → Preparación validada → En contacto → En separación → Fin físico → Evaluación. Si no hubo contacto, cancelar con motivo; si ya hubo, nunca reiniciar ni borrar. Estado analítico y disposición separados. |
| **Persistencia y alertas**     | Guardar eventos con fecha/hora completa local de bodega y hora de registro. Avisos persistentes del lado servidor y canal por confirmar; mostrar vencidos al volver, evitar duplicar emisión y conservar atención. Respaldo físico si falla.                                     |
| **Roles y correcciones**       | Operario registra; Planta reserva y atiende recursos; Mantenimiento verifica instrumentos; Enología aprueba perfil, intervenciones y disposición; Calidad evalúa; laboratorio aporta informe. Enmienda con anterior/nuevo, motivo, evidencia, autor, fecha y autorización.       |
| **Contingencia y exportación** | Si falla web, usar Anexo A en papel, reloj de respaldo, ID provisional si necesario; al volver buscar ficha y transcribir una sola vez, conservar horas y soporte, Calidad verifica. Exportar ficha A–H y registros B–E.                                                         |

## Pruebas mínimas antes de entregar

| **Prueba**                       | **Resultado esperado**                                                                                                                                                                                                    |
|----------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Identidad, perfil, capacidad** | Bloquear inicio ordinario si faltan; permitir registrar contacto existente e incidencia.                                                                                                                                  |
| **Reloj y prealerta**            | Inicio 08:00, digitación 08:10; objetivo 6 h, separación 30 min y margen 15 → prealerta 13:15, objetivo 14:00, máximo ilustrativo 14:15. Relevo/recarga no reinicia. Aviso tardío queda registrado.                       |
| **Cronología y separación**      | 22:00 a 04:10 del día siguiente → 6 h 10 min. Fin 14:25 desde 08:00 → 385 min, fuera del máximo ilustrativo; guardar fin y exigir evaluación. Fin incompleto no detiene reloj. Fechas incoherentes: no calcular ficticio. |
| **Temperatura, metanol y SPC**   | Control omitido sin cero; lectura tardía conserva hora; metanol pendiente vacío; MR no atraviesa faltantes. Verificar que la carta y especificación sean independientes.                                                  |
| **Falla de conexión y enmienda** | No duplicar ID al transcribir; conservar hechos y horas de ingreso. Corrección posterior preserva original y autorización. Comparar eventos con observador independiente sin provocar desviaciones.                       |

Pendientes de validar: perfil real (tiempos, temperatura, frecuencia y criterio), capacidad y equipos instalados, fuente de trituración y mediciones, canal de alertas y permisos, especificación vigente de metanol. Se propone ingreso manual de datos mientras no se confirme integración; el sistema no controla maquinaria ni sustituye las decisiones de Enología.
