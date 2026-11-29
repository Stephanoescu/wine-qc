Construir un flujo por pantallas para que el operario complete la operación del tanque. Mostrar las acciones del momento, los campos necesarios y los resultados automáticos. **El procedimiento completo se consulta desde un botón de ayuda.**

## Cómo debe funcionar la navegación

**ARRIBA** poner tanque, código de operación, etapa y progreso. Mantener visible un botón **Ver resumen** para consultar los datos ya guardados.

**ABAJO** dejar **Anterior** a la izquierda, **Guardar avance** al centro y **Siguiente** a la derecha. Guardar antes de cambiar de pantalla y permitir continuar una operación existente.

**EN CADA ACTIVIDAD** mostrar una indicación breve. Al costado, poner **Ver cómo hacerlo**; al pulsarlo, desplegar el detalle de esa actividad del procedimiento. Los campos adicionales aparecen al elegir una opción.

**SI HAY OBSERVACIÓN** poner **Sí / No**. Si marca Sí, abrir comentario y botones **Tomar foto** y **Adjuntar evidencia**. Mantener disponible **Registrar incidencia** durante todo el flujo.

**PARA AVANZAR** comprobar los datos y checks requeridos en esa ruta. Permitir guardar lo incompleto y mostrar exactamente qué falta. Las pantallas que no correspondan se omiten y quedan como **No aplica**.

## Parámetros que debe leer la aplicación

En **Configuración de Dosificación**, Enología define y aprueba el perfil por producto y etapa. Guardar su versión con cada operación. El operario consulta estos datos; las comparaciones y fórmulas los utilizan automáticamente.

| **Dato**               | **Configuración**                                                                                                                                      |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| Producto y etapa       | Borgoña blanco semiseco y maceración como valores iniciales. Conservar BORGOÑA BLANCA como variedad seleccionada por defecto.                          |
| pH                     | Mostrar la referencia propuesta de 3,00 a 3,40, incluidos los extremos. Enología valida el intervalo y define el objetivo de trabajo dentro de él.     |
| Acidez titulable o AT  | Pedir mínimo y máximo en g/L como ácido tartárico, método y punto final. Mantener vacíos hasta que Enología los defina; no usar el rango de Recepción. |
| Otros datos del método | Muestreo, criterio de homogeneidad, producto real, tope del ensayo, tolerancia de pesaje, receta, mezcla y momento del control posterior.              |

Si faltan parámetros, mostrar **Parámetros por completar** y **Ver pendientes**. Permitir identificar y registrar muestras; mantener bloqueada la autorización de la dosis. Laboratorio registra análisis; Enología decide y autoriza; Producción y el operario confirman la ejecución; el revisor verifica cálculo y pesaje.

Base funcional: procedimiento SW DOS 01 versión 0.9. Estas indicaciones especifican la interfaz y su comportamiento.

# Pantalla 1 Abrir Dosificación e identificar el tanque

Actividades del procedimiento 1 y 2

**AL ENTRAR** abrir el **módulo Dosificación**. Poner dos botones: **Nueva operación** y **Continuar operación**. Al continuar, recuperar el último paso guardado.

**EN EL CENTRO** poner el selector **Tanque** y, al costado, **Confirmar tanque físico**. Debajo mostrar variedad, producto, etapa, condición de sólidos y **Fermentación iniciada: Sí / No**. Recuperar lo disponible del registro del tanque y pedir solo lo que falte.

**DEBAJO DEL TANQUE** mostrar los lotes que contiene. Cada fila debe incluir su código original y un botón **Ver ficha del módulo Recepción**, que abra °Brix, pH, AT y observaciones de ese origen. Si falta un vínculo, poner **Vincular lote de origen** para seleccionar una ficha existente.

**SI HAY VARIOS LOTES** crear tantas filas como orígenes tenga el tanque. Ejemplo: T 03 contiene L 01, L 02 y L 03; deben verse tres vínculos. Generar un código de operación de Dosificación conservando los tres códigos de origen.

**AL FINAL** poner **Volumen actual de mosto en L**, método o respaldo del volumen y **Ver adiciones anteriores**. Recuperar el volumen confirmado o solicitarlo; no calcularlo desde el peso de uva o la capacidad del tanque. Usar los análisis nuevos del contenido actual para decidir la corrección.

**SIGUIENTE** habilitarlo cuando estén confirmados tanque, orígenes, etapa y volumen. Si se cambia de variedad o etapa, cargar su perfil correspondiente y revisar los datos dependientes.

# Pantalla 2 Instrumentos equipos y materiales

Actividades del procedimiento 1

**PONER UN CHECKLIST** con nombres cortos: etiquetas y frascos; muestreador o válvula y descarte; medidor de pH y termómetro; medios de titulación; balanza y recipientes; matraz de 100 mL y vasos; micropipeta y puntas; ácido identificado y agua destilada de laboratorio; útiles de mezcla, protección y limpieza.

**MOSTRAR SOLO LO APLICABLE** según la ruta y la fase. Junto a cada nombre, poner **Ver condición requerida** para desplegar los detalles del procedimiento.

**SI FALTA ALGO** abrir un comentario con el elemento faltante y dejar esa actividad pendiente. Habilitar **Siguiente** cuando estén completos los checks aplicables. La confirmación de instrumentos y resultados de laboratorio corresponde a Laboratorio.

# Pantalla 3 Tomar y entregar las muestras

Actividades del procedimiento 3 a 7

**ARRIBA** poner **Plan de muestreo** con cantidad solicitada en mL, puntos y ruta aprobada. El número de muestras depende del plan del tanque, aunque haya dos o tres lotes de origen.

**PONER DOS OPCIONES** **Por válvula** y **Por alturas**. Habilitar únicamente las autorizadas. Si el método requiere mezcla previa, mostrar esa acción antes de la toma.

| **Al seleccionar** | **Campos y controles que aparecen**                                                                                                                                            |
|--------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Por válvula        | Punto de acceso, criterio de purga y cantidad de muestra en mL. Checks: acceso habilitado, válvula limpia, purga realizada y cierre comprobado.                                |
| Por alturas        | Crear una fila por punto previsto. Si son tres: SUP, MED e INF, con profundidad real y cantidad en mL. Mostrar las profundidades aprobadas y mantener separados sus registros. |

**EN CADA FILA** poner **Registrar toma**, que guarde código de muestra, fecha, hora y responsable. En la ayuda, explicar el uso del muestreador y las referencias de profundidad 1/6, 1/2 y 5/6 cuando el plan las adopte. No fijarlas para todos los tanques.

**AL TERMINAR** poner los checks **Acceso cerrado con venteo requerido** y **Muestras rotuladas**. Después, **Entregar a Laboratorio**. Laboratorio confirma recepción, condición y hora. Si una muestra no es válida, habilitar **Repetir muestra** conservando la anterior.

# Pantalla 4 Registrar los análisis actuales

Actividades del procedimiento 8 y revisión de 7

**PONER CAMPOS** **pH**, **AT en g/L como ácido tartárico**, temperatura en °C, método, punto final de AT e identificación del informe. Al costado, **Adjuntar informe**. No completar resultados con cero ni copiar los de Recepción.

**SI HAY VARIOS PUNTOS** mostrar una fila por muestra SUP, MED o INF. Conservar cada resultado. Calcular las diferencias que indique el criterio de homogeneidad; usar límites separados para cada parámetro y su unidad. Si falta el criterio, no mostrar Homogéneo.

**DEBAJO** poner **Resultado válido** y **Requiere confirmación**. Si requiere confirmación, abrir un nuevo registro con **Registrar repetición** y mantener el primero. Si no hay uniformidad, mostrar **Pendiente de evaluación** antes de preparar la muestra de trabajo.

**SIGUIENTE** habilitar la evaluación de Enología cuando estén completos los análisis válidos y la muestra de trabajo esté definida conforme al plan.

# Pantalla 5 Mostrar la decisión antes de dosificar

Actividades del procedimiento 9

**ARRIBA** mostrar pH actual junto a su intervalo numérico y AT actual junto a su mínimo y máximo. Leer los valores del perfil guardado en la operación. Si falta AT o aprobación, mostrar primero **Evaluación pendiente** y **Completar parámetros**.

Para el intervalo propuesto de pH 3,00 a 3,40, aplicar esta lógica una vez aprobado el perfil:

| **Resultado actual confirmado**                   | **Mensaje y acción de la app**                                                                                                                         |
|---------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| pH de 3,00 a 3,40 y AT dentro de sus límites      | Proponer Sin corrección de acidez. Enología registra la decisión. Saltar ensayo, pesaje e incorporación y pasar al cierre con el seguimiento indicado. |
| pH mayor de 3,40                                  | Mostrar Revisar acidificación. Enología revisa AT e historial. Habilitar Realizar ensayo solo si Enología indica acidificar.                           |
| pH menor de 3,00                                  | Mostrar Evaluar otro tratamiento. Mantener deshabilitada esta ruta de adición de ácido.                                                                |
| pH dentro del intervalo y AT fuera de sus límites | Mostrar Evaluación por Enología. No proponer una dosis automáticamente.                                                                                |

**ABAJO** poner **Registrar decisión**, visible para Enología, con motivo y siguiente acción. Una lectura dudosa abre **Confirmar análisis**. Al adoptar otro intervalo, los comparadores usan sus nuevos límites. Ningún pH por sí solo genera gramos de ácido.

# Pantalla 6 Preparar la solución del ensayo

Actividades del procedimiento 10

**MOSTRAR ESTA PANTALLA** solo cuando se haya autorizado realizar el ensayo. Poner la etiqueta **Uso de laboratorio** y recuperar producto, marca y ficha del corrector previsto.

**PONER CAMPOS** lote del producto, identificación de la solución, responsable y vigencia. Mostrar el protocolo de referencia: **50 g de ácido llevados a 100 mL finales**, equivalente a 50 % masa/volumen.

**EN CHECKLIST** **Producto verificado**, **Disolución completa**, **Volumen final de 100 mL** y **Solución rotulada**. La secuencia detallada se abre en **Ver preparación**. Aclarar allí que no se agregan 50 g a 100 mL de agua y que esta solución no se incorpora al tanque.

**BOTÓN INFERIOR** **Solución preparada**. Laboratorio confirma para habilitar el ensayo. Si cambia la concentración, solicitar revisión del protocolo y recalcular las equivalencias antes de continuar.

# Pantalla 7 Registrar el ensayo por incrementos

Actividades del procedimiento 11

**ARRIBA** mostrar muestra de trabajo, **50 mL iniciales**, solución al **50 % masa/volumen**, objetivo de pH y tope autorizado del ensayo. Sin tope aprobado, deshabilitar el registro de adiciones. Pedir el pH inicial en una primera fila **Sin adición**.

**DEBAJO** poner **Registrar adición de 25 µL**. Al confirmar la adición realizada, crear una fila con volumen acumulado, dosis equivalente y un campo para el nuevo pH. Poner **Guardar lectura** al lado del campo de pH.

**LA APP CALCULA** el acumulado y la dosis con el número de incrementos efectivamente registrados. Para este protocolo:

$Volumen\ acumulado\ en\ µL\  = \ 25\  \times \ n$

$Dosis\ equivalente\ en\ g/L\  = \ 0,25\  \times \ n$

Ejemplos de visualización: **25 µL → 0,25 g/L; 50 µL → 0,50 g/L; 75 µL → 0,75 g/L**. Son equivalencias del ensayo; no son dosis ya autorizadas para el tanque.

**ACTIVAR LA SIGUIENTE FILA** solo después de guardar la lectura estable de la fila actual. Guardar hora y responsable. No generar de frente todos los campos ni permitir dos adiciones pendientes de lectura.

**DETENER LA SERIE** al alcanzar el objetivo, el tope autorizado o una condición de revisión. Mostrar **Finalizar ensayo**, pedir el motivo y pasar a confirmar las dosis candidatas. El tope debe venir del perfil; la serie hasta 2,00 g/L del procedimiento no es un límite legal universal.

# Pantalla 8 Comparar y seleccionar las dosis candidatas

Actividades del procedimiento 12

**PRIMERA FILA** poner **Control sin ácido** con dosis 0 g/L y campos pH y AT. Debajo, **Agregar dosis candidata**, que abra una fila nueva; generar únicamente las porciones que se ensayen.

**CADA FILA DEBE TENER** dosis en g/L tomada del ensayo, pH, AT, momento de lectura y check **Porción nueva de 50 mL**. Conservar la relación con la misma muestra de trabajo y con el producto realmente usado.

**AL COSTADO** mostrar **Cumple**, **No cumple** o **Pendiente** según pH, AT y los datos requeridos. Incorporar la evaluación sensorial únicamente cuando corresponda al producto y al plan.

**AL FINAL** poner un selector junto a cada candidata y el botón **Confirmar selección**, exclusivo de Enología. Guardar dosis seleccionada, informe, motivo y firma. La app no elige automáticamente una candidata por tener el pH más bajo.

**SI NINGUNA CUMPLE** mostrar **Solicitar otra evaluación** y mantener bloqueada la orden. Si cambia el corrector, revisar el ensayo antes de reutilizar sus resultados.

# Pantalla 9 Calcular la cantidad y autorizar la orden

Actividades del procedimiento 13 y 14

**MOSTRAR DOS DATOS** **Dosis seleccionada en g/L** y **Volumen confirmado de mosto en L**. Recuperarlos de los pasos anteriores. No pedir al operario que escriba de nuevo la dosis.

**DEBAJO EN GRANDE** mostrar **Cantidad total de ácido en g** y su equivalente en kg. La fórmula es:

$m\  = \ d\  \times \ V$

m = gramos de producto; d = dosis en g/L; V = litros de mosto. Si la unidad de origen es g/hL, convertir a g/L dividiendo entre 100. Para mostrar kg, dividir los gramos entre 1 000.

Ejemplo para comprobar el cálculo: **0,75 g/L y 1 500 L → 1 125 g → 1,125 kg**. No precargar estos números como resultados reales.

**AL COSTADO DEL RESUMEN** poner **Ver cálculo** y **Enviar a revisión**. La orden recupera tanque, producto y lote, dosis, volumen, ensayo, receta, punto y ritmo de adición, equipo, mezcla y control posterior.

**BOTÓN DE AUTORIZACIÓN** poner **Autorizar orden** solo para Enología, después de la revisión del cálculo. Si falta un dato, indicar cuál y mantenerla pendiente. Un cambio de tanque, volumen, etapa, producto o dosis exige revisar cálculo y autorización.

# Pantalla 10 Pesar y preparar el ácido

Actividades del procedimiento 15 y 16

**ARRIBA** dejar visible la cantidad autorizada y el producto. Poner **Peso real del ácido en g**, balanza y revisor. Calcular la diferencia con la cantidad autorizada y compararla con la tolerancia aprobada. Si falta esa tolerancia o se excede, solicitar revisión.

**DEBAJO** mostrar **Mosto necesario para preparar en kg**, calculado con el peso real de ácido revisado y la receta del producto. Aplicar 10 kg de mosto por 1 kg de ácido solo si la ficha real y Enología lo autorizan. Así, 1,125 kg de ácido requiere 11,250 kg de mosto con esa receta.

**AL COSTADO** poner **Ver en litros**. Solo al pulsarlo, pedir densidad medida en kg/L y calcular litros como kg de mosto divididos entre densidad. Sin densidad, conservar el resultado en kg.

**CAMPOS Y CHECKS** peso real de mosto y código del recipiente; **Producto y lote verificados**, **Balanza tarada**, **Pesaje revisado**, **Disolución completa** y **Preparación rotulada**. El mosto se toma del mismo tanque y ya pertenece a su volumen de tratamiento.

**BOTÓN INFERIOR** **Preparación lista**. Habilitarlo cuando estén registrados los pesos, la revisión y los checks. La forma de disolver y rotular se consulta en **Ver cómo hacerlo**.

# Pantalla 11 Registrar la incorporación al tanque

Actividades del procedimiento 17

**ARRIBA** mostrar tanque, orden autorizada, preparación y cantidad prevista. Poner tres checks: **Tanque físico coincide**, **Preparación coincide con la orden** y **Punto y conexiones verificados**. Registrar operario y revisor.

**EN EL CENTRO** poner **Registrar inicio de incorporación**. Guardar la hora y cambiar el estado a **En incorporación**. Al lado, **Registrar interrupción**, disponible mientras la operación esté abierta.

**SI HAY INTERRUPCIÓN** abrir motivo, cantidad conocida, remanente, pérdida y **Cantidad incierta: Sí / No**, además de la evidencia. Pedir la unidad e indicar si se registra ácido o preparación; no restar kg de preparación a g de ácido.

**SI LA CANTIDAD ES INCIERTA** dejar la operación pendiente de conciliación por Enología. Conservar lo ya registrado y mostrar **Registrar evaluación**. No volver a proponer la preparación completa para repetirla.

**AL TERMINAR** poner **Confirmar incorporación finalizada**. Guardar hora, cantidad conciliada e incidencias. Desactivar el botón mientras se guarda y, al reabrir, mostrar que esa incorporación ya fue registrada. Un segundo clic no debe crear otra adición.

**SIGUIENTE** habilitarlo cuando esté conciliada la cantidad incorporada y exista disposición sobre cualquier interrupción o pérdida.

# Pantalla 12 Registrar la mezcla

Actividades del procedimiento 18

**ARRIBA** mostrar equipo, ciclo y ajustes que figuran en la orden. Si falta la instrucción aprobada, mostrar **Mezcla pendiente de definición**.

**PONER DOS BOTONES** **Registrar inicio de mezcla** y **Registrar fin de mezcla**. Guardar ambas horas y calcular la duración real. Mostrar, junto a ella, el tiempo o criterio establecido para esa operación, cuando corresponda.

**DEBAJO** poner **¿Hubo falla o desviación? Sí / No**. Si marca Sí, abrir la incidencia y dejar el contenido pendiente de evaluación. Registrar los ajustes realmente usados cuando difieran de lo previsto.

**AL FINAL** poner **Ir al control posterior** y mostrar cuándo corresponde tomar las nuevas muestras según el plan. Cumplir el tiempo de mezcla no debe marcar automáticamente el tanque como homogéneo o conforme.

**AYUDA DESPLEGABLE** mostrar únicamente al pulsar **Ver cómo hacerlo** la secuencia física, el acceso seguro y las acciones de parada del procedimiento.

# Pantalla 13 Registrar y evaluar el control posterior

Actividades del procedimiento 19

**ARRIBA** poner **Generar muestras posteriores**. Recuperar puntos, ruta y cantidades del plan aprobado, con códigos nuevos. Registrar toma, entrega y análisis como registros posteriores, sin reemplazar los iniciales.

**EN EL CENTRO** mostrar una tabla con pH y AT iniciales, resultados posteriores y objetivos numéricos. Si hay análisis por alturas, mantener visibles las filas separadas. Evaluar homogeneidad con el criterio configurado.

**AL COSTADO DEL RESULTADO** mostrar **Cumple**, **No cumple** o **Pendiente**. Si hay desviación, abrir **Solicitar evaluación** y conservar el historial de ácido añadido; no calcular automáticamente otra adición.

**ABAJO** poner **Autorizar continuación** y **Retener para evaluación**, disponibles para Enología, con motivo y siguiente control. Una nueva intervención requiere otra orden vinculada a la anterior.

# Pantalla 14 Cerrar la operación y ver el reporte

Actividades del procedimiento 20

**ANTES DEL REPORTE** mostrar los checks **Equipo y acceso en condición segura**, **Tanque identificado**, **Útiles y sobrantes atendidos** y **Registros completos**. Después, poner **Cerrar operación**, con la disposición y siguiente etapa firmadas.

**SI NO REQUIRIÓ ÁCIDO** llegar aquí desde la decisión de Enología; dejar ensayo, preparación e incorporación como **No aplica**. Registrar **Sin corrección de acidez** como resultado, sin exigir datos de una aplicación que no ocurrió.

**AL CERRAR** abrir un resumen con tanque y lotes de origen, pH y AT antes y después, objetivos, dosis seleccionada, cantidad autorizada y registrada, producto y lote, incidencias y decisión final. Mostrar **No aplica** o **Pendiente** cuando corresponda, en lugar de ceros inventados.

**ARRIBA DEL RESUMEN** poner **Descargar informe**, **Editar información** y **Ver historial**. Mantener un acceso a las fichas del módulo Recepción y a los informes de laboratorio.

**AL EDITAR** pedir motivo, guardar usuario y fecha y crear una revisión. Si cambia un dato que afecta la dosis, los resultados o la autorización, recalcular lo dependiente y solicitar nueva revisión. Conservar los valores y versiones anteriores.

## Reglas que deben mantenerse en todas las pantallas

Aceptar coma o punto decimal y mostrar siempre la unidad. Distinguir un dato vacío de un cero. Exigir valores positivos para volumen, densidad y cantidades a aplicar. Las lecturas solo son conformes con resultados válidos y parámetros aprobados. Las decisiones, firmas y acciones físicas quedan asociadas al usuario que las registró.

Guardar la información en los registros vinculados de **Parámetros de Dosificación**, **Ficha del módulo Dosificación**, **Ensayo de Dosificación**, **Orden de Dosificación** e **Incidencias de Dosificación**, conservando el código de operación y el tanque.
