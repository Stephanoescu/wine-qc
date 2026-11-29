# Plan v3 — VitiControl-IE: plataforma compartida + Maceración, Dosificación y Trasiego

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

| Tema | Decisión |
|---|---|
| Nombre | La app pasa a llamarse **VitiControl-IE**. La marca de la bodega se mantiene (Viña D' Los Campos). |
| Datos | Se pasa a una **base de datos compartida en Supabase** (Postgres + Auth + Storage). Se deja de depender de localStorage. |
| Usuarios | **Inicio de sesión con correo y contraseña.** Cada usuario tiene uno o varios **roles**. Las firmas toman automáticamente el usuario de la sesión (nombre, rol y fecha y hora), y ya no se escriben a mano. |
| Roles | Operario/a, Producción/Planta, Mantenimiento, Laboratorio, Calidad, Enología, Recepción, Administrador. Los botones "solo para Enología" (o el rol que indique la fuente) se muestran deshabilitados con su motivo a quien no tenga ese rol. |
| Alertas (Maceración) | **Notificaciones web push** al celular (la app instalable como PWA) más un **centro de avisos** dentro de la app. Las emite el **servidor** (función programada en Supabase), no el navegador. El correo queda como opción futura. |
| Producto y orden | **Catálogo simple de productos** (por ejemplo "Borgoña Blanco Semiseco") y **referencia de orden** como texto con selector de órdenes ya usadas. No se crea un módulo de órdenes de producción. |
| Orden de los módulos | Maceración → Dosificación → Trasiego, que sigue el flujo real del proceso. |
| Datos históricos para SPC | Se permite **importar un CSV** de duraciones y metanol históricos. Los registros sin duración se importan sin duración: no se inventan. |

---

## FASE 0 — Plataforma compartida (base de datos, sesión y roles)

**Objetivo:** que Recepción y Trituración funcionen igual que hoy, pero con datos compartidos entre dispositivos y con usuarios.

### 0.1 Configuración de Supabase
- **Guíame paso a paso** para crear la cuenta y los proyectos en supabase.com. Recomiendo dos proyectos:
  - **desarrollo**, para las vistas previas;
  - **producción**, para `main`.
- Guíame también para cargar las variables de entorno en Vercel por entorno (Preview / Production).
- Las claves nunca se suben al repositorio (`.env.local` en `.gitignore`).
- Las migraciones SQL quedan versionadas en el repositorio (`supabase/migrations/`).

### 0.2 Modelo y seguridad
- Tablas para:
  - lotes de Recepción;
  - registros de Trituración;
  - versiones de la tabla de gaps y comprobaciones del Registro D;
  - bitácoras de cambios y eliminaciones;
  - usuarios y roles.
- **Fotos en Supabase Storage** (bucket privado), comprimidas en el cliente como hoy.
- **Row Level Security:**
  - solo usuarios con sesión leen;
  - cada acción de escritura o aprobación se valida **en el servidor** según el rol, no solo ocultando botones.
- Fechas y horas guardadas en UTC y mostradas en **America/Lima**.
- Se conserva la **capa de almacenamiento** (`lib/almacen/...`): se cambia la implementación local por Supabase, sin reescribir los componentes.

### 0.3 Sesión, usuarios y firmas
- Pantalla de inicio de sesión y cierre de sesión. El encabezado muestra el usuario y su rol activo.
- **Pantalla de Administración** (solo Administrador): invitar usuarios por correo, asignar roles y desactivar usuarios.
- **Firmas:**
  - "Autorizado por", "Confirmado por (Enología)", "Editado por", etc. se completan con el usuario de la sesión, y el rol se elige entre los que el usuario tiene;
  - se mantiene la fecha y hora de confirmación;
  - las firmas antiguas, escritas a mano, se siguen mostrando tal cual.
- **Permisos de las pantallas existentes:**
  - aprobar la tabla de gaps: Enología o Producción;
  - firmas de Calidad/Enología: rol Calidad o Enología;
  - administración: Administrador;
  - el resto como hoy.

### 0.4 Continuidad sin conexión (lo exigen las guías)
- El borrador de cada asistente se guarda también localmente y se **sincroniza** al recuperar la conexión, con un indicador "Sin conexión · cambios pendientes de sincronizar".
- **Sin duplicados:** los IDs se generan en el cliente (UUID) y el guardado es idempotente. Un registro que se reintenta no se crea dos veces.
- Las acciones de "confirmación única" (por ejemplo, incorporar el ácido) no se pueden repetir por un doble clic ni por un reintento.

### 0.5 Migración de datos
- Herramienta para Administrador **"Importar respaldo JSON a la base de datos"**: usa los respaldos v1/v2 que ya exporta la app, conserva los IDs, bitácoras y fotos, y no duplica al reimportar.
- Al final de la fase, el respaldo JSON sigue existiendo como **exportación** (descargar datos), y la importación queda solo como herramienta de migración.
- Se quitan los avisos de "los datos se guardan en este dispositivo", porque dejan de ser ciertos.

### 0.6 Renombrar
- Título, portada, encabezados, `<title>` y manifest: **VitiControl-IE**.

### Pruebas de la Fase 0
1. Un lote registrado en el celular aparece en la PC con otro usuario.
2. Un Operario no puede aprobar la tabla de gaps: el botón aparece deshabilitado y el servidor rechaza el intento si se fuerza.
3. Importar un respaldo v2 real: vuelven los lotes, las trituraciones, los gaps y las fotos; una segunda importación no duplica nada.
4. Sin conexión: completar dos pasos y recuperar la conexión sincroniza sin duplicar.
5. Recepción y Trituración pasan todas las pruebas existentes.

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
  - se calcula en el servidor a partir de la hora real del primer contacto;
  - no se pausa por relevos ni averías;
  - funciona con fechas completas, incluido el cruce de medianoche.
- **Alertas** (prealerta, objetivo, máximo y control de temperatura vencido):
  - una función programada en Supabase revisa cada minuto y envía **web push** a los usuarios con rol Producción/Planta y Enología asignados a la operación;
  - cada alerta queda en el **centro de avisos** con su estado (emitida / vista / atendida, quién y cuándo) y no se duplica;
  - incluye un botón **"Probar alarma"** (pantalla 03), que registra el resultado.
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

### Sub-fases sugeridas
- **2a:** perfiles de maceración, pantallas 01–03.
- **2b:** pantallas 04–05, el reloj, los controles y las alertas push.
- **2c:** pantallas 06–07, el metanol y el informe.
- **2d:** la vista SPC.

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
- **Permisos por rol** (validados en el servidor):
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
- **3a:** parámetros y pantallas 1–4.
- **3b:** pantallas 5–8 (decisión, solución, ensayo, candidatas).
- **3c:** pantallas 9–11 (orden, pesaje, incorporación).
- **3d:** pantallas 12–14 (mezcla, control posterior, cierre, informe, edición e historial).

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

### Sub-fases sugeridas
- **4a:** pantallas 01–04.
- **4b:** 05–06 e incidencias.
- **4c:** 07 e informe.

### Pruebas
Las de la guía, por ejemplo:
- 4 800 L → 50 % en 2 400 L;
- lectura inicial 1 200 L y actual 3 600 L → 2 400 L transferidos.

---

## Al final de cada fase
- Resumen de los cambios y decisiones, y los pasos para probarlo en la vista previa de Vercel (rama propia).
- No hagas commit; yo lo hago.
