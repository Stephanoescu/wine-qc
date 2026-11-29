**PROPUESTA DE IMPLEMENTACIÓN**

# Módulo web de trasiego

Guía de pantallas, campos y validaciones para el programador

Objetivo: trasladar el Standard Work de exposición al oxígeno a VitiControl-IE, manteniendo la misma experiencia visual del módulo de recepción de uva. Esta guía describe qué debe aparecer en la web; no reemplaza las instrucciones físicas del operario.

## Acceso al módulo

Desde Inicio, agregar la tarjeta «Trasiegos» → abrir listado de operaciones con buscador por lote o ID, filtro por estado y botón «Nuevo trasiego». Cada fila muestra ID, lote, origen, receptor, fecha, estado y acción «Abrir / continuar». Si ya existe una ficha abierta de la misma transferencia, continuarla en lugar de duplicarla.

## Recorrido propuesto

| **Pantalla**                 | **Finalidad**                                  |
|------------------------------|------------------------------------------------|
| **01 · Identificación**      | Seleccionar lote y confirmar orden.            |
| **02 · Tanques y volumen**   | Comprobar capacidad y programar litros.        |
| **03 · Limpieza**            | Registrar evidencias de limpieza.              |
| **04 · Montaje**             | Verificar manguera, bomba y descarga.          |
| **05 · Transferencia**       | Registrar inicio, 50 % y final previo.         |
| **06 · Cierre**              | Registrar parada, protección y cálculos.       |
| **07 · Revisión y análisis** | Evaluar y vincular análisis de acidez volátil. |

## Referencia visual entregada

<img src="img/trasiego/media/image1.png" style="width:5.35in;height:3.24713in" />

Figura 1. Captura del módulo de recepción facilitada por la usuaria. Mantener encabezado, barra de progreso, tarjetas, campos obligatorios y mensajes de validación.

Fuente funcional: SW-TRA-01, versión 1.3, actividades 1–21, sección 8 y Anexo A (bloques A–G). Los nombres de pantallas, botones y controles de interfaz son una propuesta; los valores de las figuras son ficticios.

# 01 Identificación del trasiego

Actividades 1–3 · Anexo A, bloques A y B

Vincular la transferencia al lote de vino existente.

<img src="img/trasiego/media/image2.png" style="width:6.94in;height:3.75917in" />

Figura 2. Boceto de pantalla 1; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**                   | **Qué debe implementar**                                                                                          |
|----------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| **Código de lote / producto**          | Buscador de lotes existentes. Mostrar el producto asociado en solo lectura.                                       |
| **Orden de trasiego**                  | Texto obligatorio o selector de órdenes existentes; guardar su referencia.                                        |
| **ID de trasiego, fecha y usuario**    | Generación automática. Registrar además operario ejecutor (selector).                                             |
| **Identidad verificada; puesto listo** | Sí/No sin selección previa. Comparar etiqueta, orden y ficha; confirmar recursos y acceso seguro.                 |
| **Observación de preparación**         | Texto obligatorio cuando alguna respuesta sea No; guardar borrador y avisar a Planta o Calidad según corresponda. |

**Regla para avanzar:** Si el lote no coincide, el producto no corresponde o falta un requisito, no habilitar el inicio. Buscar fichas abiertas antes de crear otra: un lote puede tener varios trasiegos, pero cada transferencia tiene un ID propio.

# 02 Tanques y volumen

Actividades 3–4 · Anexo A, bloque A

Comprobar que existe vino y espacio suficiente para recibirlo.

<img src="img/trasiego/media/image3.png" style="width:6.94in;height:3.75917in" />

Figura 3. Boceto de pantalla 2; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**                          | **Qué debe implementar**                                                                                                    |
|-----------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| **Tanques origen y receptor**                 | Selectores de códigos de tanque. Confirmar coincidencia con la orden.                                                       |
| **Volumen programado y disponible en origen** | Campos numéricos en L. El volumen programado debe ser positivo y no superar el disponible.                                  |
| **Límite de llenado / contenido inicial**     | Valores en L del inventario o ficha autorizada. Mostrar referencia de inventario; permitir captura si no hay integración.   |
| **Litros libres / punto 50 %**                | Automáticos: límite menos contenido; volumen programado × 0,50.                                                             |
| **Receptor vacío u ocupado**                  | Selector. Si ocupado: lote existente y referencia de autorización de Calidad obligatorios; no mezclar sin autorización.     |
| **ID del contador**                           | Selector o texto; confirmar pantalla legible y verificación vigente, con referencia. Lectura inicial se registra en paso 5. |

**Regla para avanzar:** Bloquear si origen y receptor son iguales, litros libres menores que programados, contador no verificado o receptor ocupado sin autorización. Los 5 000 L son nominales de referencia, no límite de llenado automático.

# 03 Limpieza de los equipos

Actividad 5 · Anexo A, bloque B

Revisar cada equipo antes de conectarlo.

<img src="img/trasiego/media/image4.png" style="width:6.94in;height:3.75917in" />

Figura 4. Boceto de pantalla 3; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**                       | **Qué debe implementar**                                                                                                            |
|--------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| **Receptor, manguera, bomba y accesorios** | Por cada equipo: ID, Sí/No de limpieza, código o fecha del registro vigente y responsable de la limpieza.                           |
| **Inspección física**                      | Sí/No por equipo: superficies accesibles sin suciedad, residuos ni daños visibles.                                                  |
| **Tapa, juntas y venteos**                 | Sí/No independientes: tapa y juntas íntegras; venteos y alivios operativos.                                                         |
| **Hallazgo y nueva comprobación**          | Si No o falta referencia, solicitar limpieza o corrección. Guardar hallazgo, acción, hora, responsable y resultado de reinspección. |

**Regla para avanzar:** No se puede validar preparación si un equipo no está conforme. Nunca marcar respuestas automáticamente. Los registros de limpieza se consultan o referencian, no se sustituyen con un simple check.

# 04 Montaje y preparación

Actividades 6–10 · Anexo A, bloque B

Confirmar que la línea está instalada sin caída libre del vino.

<img src="img/trasiego/media/image5.png" style="width:6.94in;height:3.75917in" />

Figura 5. Boceto de pantalla 4; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**          | **Qué debe implementar**                                                                                                                            |
|-------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| **Manguera e ID**             | Selector o texto; checklist de uso alimentario compatible con vino, sin grietas, deformaciones ni dobleces, longitud suficiente y juntas completas. |
| **Bomba e instrucción**       | ID obligatorio, referencia de arranque y parada; confirmar sin daños/fugas y funcionamiento comprobado.                                             |
| **Ruta y conexiones**         | Sí/No: ruta origen–receptor correcta, acoples firmes, juntas completas, ramales ajenos cerrados y línea preparada según instrucción.                |
| **Tipo de entrada**           | Inferior habilitada / Superior con extensión. Confirmar descarga próxima al fondo y fijada al soporte.                                              |
| **Sin aireación intencional** | Sí/No. Si se requiere aireación deliberada, este procedimiento no aplica.                                                                           |
| **Preparación validada**      | Botón revisa pasos 1–4, lista faltantes y registra responsable y fecha de validación.                                                               |

**Regla para avanzar:** Habilitar el paso de ejecución solo si todos los requisitos están conformes. No incluir gas ni opción por gravedad. Ante una corrección, conservar el No original y la nueva verificación.

# 05 Transferencia y control del aire

Actividades 11–15 · Anexo A, bloques C y D

Registrar observaciones reales durante el flujo de vino.

<img src="img/trasiego/media/image6.png" style="width:6.94in;height:3.75917in" />

Figura 6. Boceto de pantalla 5; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**              | **Qué debe implementar**                                                                                                                |
|-----------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| **Inicio real y lectura inicial** | Fecha/hora y lectura acumulada del contador antes del arranque. Registrar inicio real cuando circule vino.                              |
| **Lectura actual y avance**       | Entrada manual en L; transferido = actual − inicial. Mostrar avance % = transferido / programado × 100.                                 |
| **Tres tarjetas de control**      | Inicio, 50 % y final previo. Cada una: hora real, lectura/volumen observado, cuatro respuestas Sí/No, responsable e incidencia/omisión. |
| **Control omitido o tardío**      | Opción No realizado con motivo; conservar hora y volumen reales si se hizo tarde. La ventana del 50 % la define Enología en el piloto.  |
| **Relevo e incidencias**          | Botones disponibles durante el flujo: Registrar incidencia y Registrar relevo (saliente, entrante, hora).                               |

**Regla para avanzar:** El inicio se observa con vino circulando; el final previo también. Un No exige detener físicamente y registrar incidencia. No bloquear una parada segura por controles pendientes. La web registra, no acciona la bomba.

# 06 Finalización y cierre físico

Actividades 16–18 · Anexo A, bloque E

Registrar la parada y protección de ambos tanques.

<img src="img/trasiego/media/image7.png" style="width:6.94in;height:3.75917in" />

Figura 7. Boceto de pantalla 6; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**                   | **Qué debe implementar**                                                                                                                      |
|----------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| **Fin del flujo / lectura final**      | Fecha y hora real y lectura final acumulada; confirmar cese de flujo. Motivo de parada anticipada si corresponde.                             |
| **Cierre receptor / origen protegido** | Fecha y hora de cierre; Sí/No de receptor cerrado y origen protegido (No aplica si no queda vino).                                            |
| **Volumen real y diferencia**          | Automáticos: final − inicial; real − programado. Motivo obligatorio cuando existe diferencia.                                                 |
| **Duración / intervalo de cierre**     | Automáticos: fin − inicio, incluyendo pausas; cierre − fin. Calcular con fecha completa.                                                      |
| **Observaciones / incidencias**        | Si no se pudo cerrar, registrar protección indicada por Calidad, causa y responsable. Si no circuló vino, usar No ejecutado con motivo y 0 L. |

**Regla para avanzar:** Permitir registrar el fin físico aunque falte un control; marcar pendiente de evaluación. No aprobar lecturas decrecientes ni cronología incoherente. No imponer límite universal de minutos para cierre.

# 07 Revisión y seguimiento del lote

Actividades 19–21 · Anexo A, bloques F y G

Calidad evalúa la operación y vincula el análisis de acidez volátil.

<img src="img/trasiego/media/image8.png" style="width:6.94in;height:3.75917in" />

Figura 8. Boceto de pantalla 7; datos ilustrativos. Los campos complementarios se detallan abajo.

## Campos y comportamiento

| **Campo / elemento**              | **Qué debe implementar**                                                                                                                                                        |
|-----------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Resumen de la ficha**           | Solo lectura: lote, tanques, volúmenes, tiempos, tres controles, historial e incidencias.                                                                                       |
| **Resultado operativo**           | Calidad elige Conforme / Desviación corregida / Pendiente / No ejecutado. Fundamento, evidencia, revisor, fecha y aprobación.                                                   |
| **Disposición del lote**          | Separada del resultado: continuar al destino indicado o retener. Si retenido: responsable y próxima revisión.                                                                   |
| **Seguimiento de acidez volátil** | Estado Pendiente / Solicitado / Disponible / Observado. ID de muestra, tanque, fecha/hora, responsable, solicitud, informe, método, laboratorio, fecha de análisis y resultado. |
| **Especificación y evaluación**   | Registrar especificación vigente de Calidad, resultado en g/L como ácido acético y evaluación; unidad distinta exige equivalencia validada.                                     |
| **Cierre y enmiendas**            | Solo Calidad cierra si no hay incidencias abiertas y disposición sustentada. Análisis posterior se vincula al mismo lote e ID sin sobrescribir.                                 |

**Regla para avanzar:** Si falta informe, resultado vacío, no cero. Si discordante, Observado; si fuera de especificación, retener para Enología. Puede cerrarse operativamente con análisis pendiente solo si la disposición lo permite.

# Registro de incidencias y reanudación

Accesible desde el montaje, la transferencia y el cierre. Actividades 14–15 · Anexo A, bloque D.

Al detectar una anomalía durante el flujo, el operario primero detiene físicamente el equipo y protege los tanques. Después pulsa «Registrar incidencia». La web conserva el control original y cambia el estado a Pausada. Debe permitir registrar múltiples incidencias para el mismo ID.

| **Campo / elemento**       | **Qué debe implementar**                                                                                                                                |
|----------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Datos del hallazgo**     | ID automático; momento (preparación, inicio, 50 %, final previo o cierre); fecha/hora real; volumen conocido (L); hecho observado y responsable.        |
| **Tipo de incidencia**     | Descarga alta / caída libre / salpicaduras; fuga o sospecha de entrada de aire; identidad, contaminación o capacidad incorrecta; control omitido; otro. |
| **Acción inmediata**       | Texto obligatorio, responsable y persona de Calidad informada cuando corresponda. Confirmar parada física si había flujo.                               |
| **Corrección y recontrol** | Acción, ejecutor, fecha/hora, evidencia, verificador y resultado; registrar recontrol inmediato con circulación controlada si se requiere.              |
| **Reanudación**            | Hora real, autorización cuando corresponda y resultado de la verificación. Si persiste, volver a detener y marcar Pendiente de evaluación.              |
| **Estado y seguimiento**   | Abierta / corregida y verificada / pendiente de evaluación; responsable y próxima revisión. Nunca borrar la respuesta original.                         |

## Mensajes sugeridos

| **Hallazgo**                              | **Mensaje en la web**                                                                                      |
|-------------------------------------------|------------------------------------------------------------------------------------------------------------|
| **Caída libre o salpicadura**             | Detenga el flujo de forma segura. Reubique y fije la descarga. Registre la corrección y repita el control. |
| **Fuga o entrada de aire**                | Detenga el flujo. Revise conexiones y alimentación; si persiste, solicite evaluación de Calidad.           |
| **Identidad / contaminación / capacidad** | Detenga y proteja el vino. Calidad verifica el alcance; Enología decide la disposición.                    |
| **Control omitido**                       | Registre No realizado y motivo. No reconstruya una observación pasada.                                     |

## Botones de la ficha de incidencia

«Guardar incidencia» · «Registrar corrección» · «Registrar recontrol» · «Confirmar reanudación» · «Enviar a Calidad». Los botones representan registros y estados digitales, no órdenes directas a equipos.

# Reglas comunes para implementar

Aplican a todo el módulo y evitan inconsistencias entre pantallas.

| **Campo / elemento**          | **Qué debe implementar**                                                                                                                                                                                                                                                |
|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Navegación y guardado**     | Anterior / Continuar / Guardar borrador. Conservar los datos al salir. Reiniciar solo borrador no ejecutado con confirmación; nunca borrar historial de una transferencia real.                                                                                         |
| **Estados de la operación**   | Borrador → preparación validada → En ejecución ↔ Pausada → Finalización física → Pendiente de evaluación → Cerrada. No ejecutado si se confirma que no circuló vino. Estado operativo y analítico son independientes.                                                   |
| **Roles**                     | Operario registra y comprueba; Planta atiende recursos; Calidad/Enología decide, autoriza y cierra; laboratorio aporta informe. Usuario y hora de registro quedan identificados.                                                                                        |
| **Contingencia**              | Si falla la web: usar Anexo A con autorización antes de iniciar; durante flujo mantener controles y pausar si no hay trazabilidad. Al volver, transcribir en ficha existente, adjuntar o referenciar soporte y conservar hora real y hora de ingreso; Calidad verifica. |
| **Correcciones de datos**     | Conservar dato anterior, nuevo, motivo, evidencia, autor y fecha. Nunca eliminar incidencias ni convertir omisiones en controles conformes.                                                                                                                             |
| **Seguimiento y exportación** | Mostrar ficha única con bloques A–G y permitir consulta/exportación del historial; propuesta de implementación para facilitar revisión por Calidad.                                                                                                                     |
| **Alcance de medición**       | No mostrar «oxígeno = 0» ni un porcentaje de exposición calculado a partir de checks. Solo incorporar lectura de oxígeno si existe sensor habilitado y plan específico aprobado.                                                                                        |

## Pruebas mínimas antes de entregar el módulo

| **Prueba**                    | **Resultado esperado**                                                                                                                             |
|-------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| **1. Preparación incompleta** | No permite iniciar si tanques iguales, capacidad insuficiente o alguna comprobación es No.                                                         |
| **2. Cálculo y controles**    | 4 800 L programados → 2 400 L al 50 %. Lectura inicial 1 200 L y actual 3 600 L → 2 400 L transferidos.                                            |
| **3. Incidencia y cierre**    | Un No conserva hallazgo y abre incidencia; puede registrar parada física aunque falte un control; no cerrar Conforme con desviación u omisión.     |
| **4. Acidez y trazabilidad**  | Sin informe, valor vacío. Análisis posterior mantiene lote e ID; correcciones conservan historial. Verificar continuidad tras pérdida de conexión. |

Pendientes para confirmar con la bodega y el desarrollador: catálogos de tanques y equipos, disponibilidad e integración del contador, fuentes de inventario y limpieza, permisos de usuario, ventana del 50 % y especificación vigente de acidez volátil. Se propone ingreso manual de lecturas mientras no se confirme integración automática.
