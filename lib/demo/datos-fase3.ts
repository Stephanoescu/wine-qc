// ============================================================
// Datos de demostración de Dosificación (Fase 3, pantallas clave):
// - PD-001 v1 aprobado: pH 3,00–3,40 (referencia de la fuente) y el
//   resto de los parámetros FICTICIOS, marcados «DEMO — valores ficticios».
// - DOS-0001: T-03 con DEMO-007/008/009 (1 500 L): materiales y puesto,
//   tomas SUP/MED/INF, pH 3,52 → Revisar acidificación → ensayo → solución
//   SOL-50-001 → incrementos hasta 1,00 g/L (objetivo 3,35 alcanzado) →
//   0,75 g/L → 1 125 g = 1,125 kg, revisada por Calidad y autorizada por
//   Enología → pesaje 1 127 g (+2 g, dentro de ± 5 g) revisado por
//   Producción → 11,270 kg de mosto → incorporación sin interrupción →
//   remontado de 20 min → control 2 h después (pH 3,35–3,37, coherente con
//   el 3,36 del ensayo) → continuación autorizada → cerrada (hecho ayer).
// - DOS-0002: T-01 (DEMO-006, en maceración), solo con el tanque
//   identificado y detenida en la pantalla 2, para probar 2 → 14 a mano.
// - DOS-0003: T-02 (DEMO-005), por válvula, pH 3,28 y AT 6,4 g/L dentro de
//   sus intervalos → «Sin corrección de acidez» → cerrada (6–13 No aplica).
// Se arman con las mismas reglas del módulo.
// ============================================================
import type { Resultado } from "@/lib/almacen/local";
import type { Rol } from "@/lib/config/roles";
import { guardarDosificacion, getDosificacion } from "@/lib/dosificacion/almacen";
import { finalizarEnsayo, guardarLectura, lecturaDelEnsayo, prepararSolucion, registrarAdicion } from "@/lib/dosificacion/ensayo";
import { elegirVia, entregarMuestras, marcarItem, recibirMuestras, registrarToma } from "@/lib/dosificacion/muestreo";
import { cerrarOperacion, confirmarChecksCierre, decidirContinuacion, dePosterior, generarMuestrasPosteriores, vistaPosterior } from "@/lib/dosificacion/cierre";
import {
  finalizarIncorporacion,
  finalizarMezcla,
  iniciarIncorporacion,
  iniciarMezcla,
  prepararCorrector,
  registrarDensidad,
  registrarPesaje,
  registrarVerificacion,
  confirmarRevisor,
  revisarPesaje,
} from "@/lib/dosificacion/ejecucion";
import { agregarAnalisis, agregarCandidata, autorizarOrden, confirmarSeleccion, enviarARevision, fichaNueva, lotesDelTanque, muestraTrabajo, registrarDecision, revisarCalculo } from "@/lib/dosificacion/reglas";
import { estadoDerivado } from "@/lib/dosificacion/flujo";
import { CHECKS_CIERRE, CHECKS_INCORPORACION, CHECKS_PESAJE, CHECKS_PREPARACION_CORRECTOR, CHECKS_SOLUCION, ITEMS_PREPARACION, type GrupoPreparacion } from "@/lib/dosificacion/textos";
import type { AnalisisDos, FichaDosificacion } from "@/lib/dosificacion/tipos";
import { aISO, sumarMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { formatear } from "@/lib/recepcion/validacion";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { getPerfiles, guardarPerfiles, usarPerfil, type PerfilParametros } from "@/lib/operacion/perfiles";
import type { LoteV2 } from "@/lib/recepcion/tipos";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { USUARIOS_POR_DEFECTO, getUsuarios } from "./usuarios";

const MARCA = "DEMO — valores ficticios";
export const ID_PERFIL_DOS_DEMO = "demo-perfil-pd001";

function usuario(id: string) {
  return getUsuarios().find((u) => u.id === id) ?? USUARIOS_POR_DEFECTO.find((u) => u.id === id)!;
}
const hecho = (id: string, rol: Rol): FirmaHecho => ({ nombre: usuario(id).nombre, rol, usuarioId: id });
const firma = (id: string, rol: Rol, fecha: string): FirmaRol => ({ nombre: usuario(id).nombre, rol, fecha, usuarioId: id });

export function perfilDosificacionDemo(ahora: string, vigenteDesde: string): "creado" | "ya_estaba" | "omitido" {
  const todos = getPerfiles();
  if (todos.some((p) => p.id === ID_PERFIL_DOS_DEMO)) return "ya_estaba";
  if (todos.some((p) => p.tipo === "dosificacion")) return "omitido";
  const eno = firma("demo-enologia", "Enología", ahora);
  const p: PerfilParametros = {
    id: ID_PERFIL_DOS_DEMO,
    tipo: "dosificacion",
    codigo: "PD-001",
    version: 1,
    estado: "aprobado",
    alcance: { variedad: "Borgoña Blanca", productoId: "demo-producto-bbs", etapa: "Maceración" },
    valores: {
      corrector: `Ácido L(+) tartárico en polvo · marca y ficha de ejemplo (${MARCA})`,
      phMin: "3,00",
      phMax: "3,40",
      phObjetivo: "3,35",
      atMin: "5,5",
      atMax: "7,5",
      metodoAT: `Titulación con NaOH 0,1 N hasta pH 8,2 (${MARCA})`,
      muestreo: `Por alturas: SUP 1/6, MED 1/2 e INF 5/6 de la profundidad del líquido; 250 mL por punto. La válvula lateral queda autorizada para tanques sin sólidos en suspensión (${MARCA})`,
      viaValvula: "Sí",
      puntoValvula: `Válvula lateral de toma de muestras (${MARCA})`,
      criterioPurga: `Descartar el líquido retenido hasta que salga mosto del tanque, con un mínimo de 500 mL (${MARCA})`,
      viaAlturas: "Sí",
      profSup: "1/6 de la profundidad del líquido, desde la superficie",
      profMed: "1/2 de la profundidad del líquido",
      profInf: "5/6 de la profundidad del líquido (no es el sedimento del fondo)",
      volumenMuestraMl: "250",
      mezclaPrevia: "No",
      entregaMuestras: `Frascos cerrados y rotulados, refrigerados, entregados a Laboratorio dentro de 30 min (${MARCA})`,
      homogeneidadPh: "0,05",
      homogeneidadAt: "0,3",
      topeEnsayo: "2,00",
      metodoVolumen: `Regla del tanque (${MARCA})`,
      toleranciaPesaje: "5",
      recetaMosto: "Sí",
      receta: `Disolver en mosto del mismo tanque, 10 kg por kg de ácido (${MARCA})`,
      incorporacion: `Por la válvula superior con BOM-01, ritmo lento y constante (${MARCA})`,
      mezcla: `Remontado de 20 min con BOM-01 (${MARCA})`,
      tiempoMezclaMin: "20",
      controlPosterior: `Muestreo SUP, MED e INF 2 h después de la mezcla (${MARCA})`,
      esperaControlMin: "120",
    },
    fundamento: `${MARCA}. El intervalo de pH 3,00–3,40 es la referencia propuesta del procedimiento; AT, homogeneidad, tope, tolerancia, receta, mezcla y control posterior son inventados para la demostración.`,
    vigenteDesde,
    vigenteHasta: "",
    creadoPor: eno,
    creadoEn: ahora,
    updatedAt: ahora,
    aprobacion: eno,
    demo: true,
  };
  guardarPerfiles([...todos, p]);
  return "creado";
}

/** Tanque identificado (pantalla 1) de una operación DEMO. */
function base(o: { id: string; tanqueId: string; volumenL: string; inicio: FechaHora; lote: LoteV2 }): FichaDosificacion | string {
  const perfil = getPerfiles().find((p) => p.id === ID_PERFIL_DOS_DEMO);
  if (!perfil) return "Sin el perfil PD-001 DEMO";
  const iso = (min: number) => aISO(sumarMinutos(o.inicio, min));
  const hasta = iso(0);
  const lotes = lotesDelTanque(o.tanqueId, getMovimientos().filter((m) => m.fecha <= hasta));
  if (!lotes.length) return "El tanque no tiene lotes en los movimientos";
  const f = fichaNueva(hecho("demo-operario", "Operario/a"), o.inicio.slice(0, 10), iso(0));
  return {
    ...f,
    id: o.id,
    demo: true,
    creadoEn: iso(0),
    identificacion: {
      ...f.identificacion,
      tanqueId: o.tanqueId,
      tanqueConfirmado: true,
      variedad: o.lote.variedad,
      productoId: "demo-producto-bbs",
      etapa: "Maceración",
      condicionSolidos: `Mosto con hollejos en maceración (${MARCA})`,
      fermentacionIniciada: false,
      lotes,
      volumenL: o.volumenL,
      metodoVolumen: `Regla del tanque (${MARCA})`,
    },
    parametros: { perfil: usarPerfil(perfil, iso(0)) },
  };
}

const todos = (l: readonly { id: string }[]) => Object.fromEntries(l.map((c) => [c.id, true]));

const QUIEN_CONFIRMA: Record<string, [string, Rol]> = {
  puestoDos: ["demo-produccion", "Producción/Planta"],
  materialesDos: ["demo-operario", "Operario/a"],
  instrumentosDos: ["demo-laboratorio", "Laboratorio"],
};

/** Marca «ok» los ítems de un grupo con el rol que corresponde a cada uno. */
function confirmarGrupo(f: FichaDosificacion, g: GrupoPreparacion, fecha: string): FichaDosificacion {
  return ITEMS_PREPARACION.filter((i) => i.grupo === g).reduce((x, i) => marcarItem(x, i.id, { estado: "ok" }, hecho(...QUIEN_CONFIRMA[i.confirma]), fecha), f);
}

/** DOS-0001 completa hasta el cierre (pH 3,52 → 0,75 g/L × 1 500 L = 1 125 g → pH posterior 3,35–3,37). */
function dos0001(inicio: FechaHora, lote: LoteV2): FichaDosificacion | string {
  const b = base({ id: "demo-dos-0001", tanqueId: "demo-tanque-t03", volumenL: "1500", inicio, lote });
  if (typeof b === "string") return b;
  let f: FichaDosificacion = { ...b, codigo: "DOS-0001" };
  const iso = (min: number) => aISO(sumarMinutos(inicio, min));
  const t = (min: number) => sumarMinutos(inicio, min);
  const lab = hecho("demo-laboratorio", "Laboratorio");
  const ope = hecho("demo-operario", "Operario/a");

  // Pantalla 2: puesto (Producción), materiales (operario) e instrumentos (Laboratorio)
  f = confirmarGrupo(f, "puesto", iso(5));
  f = confirmarGrupo(f, "muestreo", iso(10));

  // Pantalla 3: por alturas, SUP/MED/INF con 250 mL; entrega y recepción
  f = elegirVia(f, "alturas");
  f = { ...f, muestreo: { ...f.muestreo, checks: { sinMovimientos: true, accesoSuperior: true, muestreadorCerrado: true } } };
  const prof = ["≈ 1/6 de la profundidad del líquido", "≈ 1/2 de la profundidad del líquido", "≈ 5/6 de la profundidad del líquido"];
  (["SUP", "MED", "INF"] as const).forEach((punto, k) => {
    f = registrarToma(f, { punto, profundidad: `${prof[k]} (${MARCA})`, cantidadMl: "250", fecha: t(20 + k * 5) }, ope, iso(20 + k * 5));
  });
  f = entregarMuestras(f, { accesoCerrado: true, rotuladas: true }, ope, iso(35));
  f = recibirMuestras(f, { hora: t(40), condicion: `Recibidas rotuladas y refrigeradas, sin pérdida de identidad (${MARCA})`, noValidas: [] }, lab, iso(40));

  // Pantalla 4
  const an = (muestra: string, punto: AnalisisDos["punto"], ph: string, at: string, min: number) => {
    f = agregarAnalisis(
      f,
      { muestra, punto, ph, at, temperatura: "18", metodo: "pH-metro y titulación potenciométrica (DEMO)", puntoFinal: "pH 8,2 (DEMO)", informe: `INF-DOS-0001 (${MARCA})`, resultado: "valido" },
      lab,
      iso(min),
    );
  };
  an("DOS-0001-M1", "SUP", "3,51", "6,1", 80);
  an("DOS-0001-M2", "MED", "3,52", "6,0", 82);
  an("DOS-0001-M3", "INF", "3,53", "6,0", 84);
  an("DOS-0001-MT", "Trabajo", "3,52", "6,0", 90);

  // Pantalla 5
  f = registrarDecision(f, {
    tipo: "ensayo",
    motivo: `pH 3,52 sobre el intervalo 3,00–3,40; AT 6,0 g/L dentro de sus límites; sin adiciones previas en T-03 (${MARCA}).`,
    siguienteAccion: "Preparar la solución y realizar el ensayo por incrementos",
    firma: firma("demo-enologia", "Enología", iso(110)),
  });

  // Pantalla 6: materiales del ensayo y solución al 50 % m/v
  f = confirmarGrupo(f, "ensayo", iso(115));
  f = {
    ...f,
    solucion: {
      loteProducto: `LT-ACT-2026 (${MARCA})`,
      identificacion: "SOL-50-001 (DEMO)",
      responsable: usuario("demo-laboratorio").nombre,
      vigencia: "Uso del día (DEMO)",
      checks: Object.fromEntries(CHECKS_SOLUCION.map((c) => [c.id, true])),
      concentracionDistinta: false,
      preparada: null,
    },
  };
  f = prepararSolucion(f, lab, iso(125));

  // Pantalla 7: pH inicial y 4 adiciones de 25 µL hasta alcanzar el objetivo 3,35
  const ph = ["3,52", "3,47", "3,41", "3,36", "3,31"];
  f = guardarLectura(f, { ph: ph[0], hora: t(140) }, lab);
  for (let n = 1; n < ph.length; n++) {
    f = registrarAdicion(f, { hora: t(140 + n * 5 - 3) }, lab);
    f = guardarLectura(f, { ph: ph[n], hora: t(140 + n * 5) }, lab);
  }
  f = finalizarEnsayo(f, { tipo: "objetivo", detalle: "" }, lab, iso(162));

  // Pantalla 8: el pH de cada confirmación es la lectura del ensayo con esa dosis (el control, la de
  // «Sin adición»); la AT sale de la muestra de trabajo (control) y de las confirmaciones DEMO.
  const mt = muestraTrabajo(f)!;
  const cand = (dosisGL: number, at: string) => {
    const control = dosisGL === 0;
    const ph = lecturaDelEnsayo(f, dosisGL)!.ph;
    f = agregarCandidata(f, { control, dosis: control ? "0" : formatear(dosisGL, 2, 2), ph, at, momento: t(200), porcionNueva: !control }, lab, iso(200));
  };
  cand(0, mt.at);
  cand(0.5, "6,4");
  cand(0.75, "6,7");
  cand(1, "7,0");
  const elegida = f.candidatas.find((c) => c.dosis === "0,75")!;
  const alta = f.candidatas.find((c) => c.dosis === "1,00")!;
  const v = f.parametros.perfil!.valores;
  f = confirmarSeleccion(f, {
    candidataId: elegida.id,
    informe: `INF-ENS-DOS-0001 (${MARCA})`,
    motivo: `0,75 g/L deja pH ${elegida.ph} y AT ${elegida.at} g/L: cumple el intervalo ${v.phMin}–${v.phMax} y la AT ${v.atMin}–${v.atMax} g/L, aunque no alcanza el objetivo de trabajo pH ${v.phObjetivo}. Se prefiere la menor dosis que cumple; 1,00 g/L (pH ${alta.ph}) alcanza el objetivo pero agrega más ácido. La app no elige por el pH más bajo (${MARCA}).`,
    firma: firma("demo-enologia", "Enología", iso(230)),
  });

  // Pantalla 9
  f = { ...f, orden: { ...f.orden, loteProducto: `LT-ACT-2026 (${MARCA})` } };
  f = enviarARevision(f, hecho("demo-enologia", "Enología"), iso(240));
  f = revisarCalculo(f, { firma: firma("demo-calidad", "Calidad", iso(250)), nota: "Dosis, unidades, volumen y masa conformes; sin adiciones previas (DEMO)" });
  f = autorizarOrden(f, firma("demo-enologia", "Enología", iso(260)));

  // Pantalla 10: grupo de pesaje y mezcla, pesaje 1 127 g (+2 g) revisado por Producción, densidad y preparación
  const prod = hecho("demo-produccion", "Producción/Planta");
  f = confirmarGrupo(f, "pesaje", iso(265));
  f = registrarPesaje(f, { gramos: "1127", balanza: `BAL-02, resolución 1 g (${MARCA})`, checks: todos(CHECKS_PESAJE), hora: t(270) }, ope, iso(270));
  f = revisarPesaje(f, prod, iso(275));
  f = registrarDensidad(f, "1,08", lab, iso(280));
  f = { ...f, pesaje: { ...f.pesaje, mostoKg: "11,27", recipiente: `REC-PREP-01 (${MARCA})`, checks: todos(CHECKS_PREPARACION_CORRECTOR) } };
  f = prepararCorrector(f, ope, iso(295));

  // Pantalla 11: verificación (operario y revisor), incorporación sin interrupciones
  f = { ...f, incorporacion: { ...f.incorporacion, checks: todos(CHECKS_INCORPORACION) } };
  f = registrarVerificacion(f, ope, iso(300));
  f = confirmarRevisor(f, prod, iso(302));
  f = iniciarIncorporacion(f, t(305), ope, iso(305));
  f = finalizarIncorporacion(f, t(320), ope, iso(320));

  // Pantalla 12: remontado de 20 min sin falla
  f = iniciarMezcla(f, { equipo: `BOM-01, remontado (${MARCA})`, hora: t(325) }, prod, iso(325));
  f = finalizarMezcla(f, { hora: t(345), falla: false, ajustesReales: "", descripcionFalla: "" }, "", prod, iso(345));

  // Pantalla 13: control 2 h después de la mezcla, SUP/MED/INF por el mismo plan
  f = generarMuestrasPosteriores(f, ope);
  let vx = vistaPosterior(f);
  vx = { ...vx, muestreo: { ...vx.muestreo, checks: { sinMovimientos: true, accesoSuperior: true, muestreadorCerrado: true } } };
  (["SUP", "MED", "INF"] as const).forEach((punto, k) => {
    vx = registrarToma(vx, { punto, profundidad: `${prof[k]} (${MARCA})`, cantidadMl: "250", fecha: t(465 + k * 5) }, ope, iso(465 + k * 5));
  });
  vx = entregarMuestras(vx, { accesoCerrado: true, rotuladas: true }, ope, iso(480));
  vx = recibirMuestras(vx, { hora: t(485), condicion: `Recibidas rotuladas y refrigeradas (${MARCA})`, noValidas: [] }, lab, iso(485));
  const post: [string, AnalisisDos["punto"], string, string][] = [
    ["DOS-0001-MP1", "SUP", "3,37", "6,7"],
    ["DOS-0001-MP2", "MED", "3,36", "6,7"],
    ["DOS-0001-MP3", "INF", "3,35", "6,8"],
  ];
  post.forEach(([muestra, punto, ph, at], k) => {
    vx = agregarAnalisis(
      vx,
      { muestra, punto, ph, at, temperatura: "18", metodo: "pH-metro y titulación potenciométrica (DEMO)", puntoFinal: "pH 8,2 (DEMO)", informe: `INF-POST-DOS-0001 (${MARCA})`, resultado: "valido" },
      lab,
      iso(525 + k * 2),
    );
  });
  f = dePosterior(f, vx);
  f = decidirContinuacion(
    f,
    {
      tipo: "continuar",
      motivo: `pH ${post.map((x) => x[2]).join(", ")} y AT ${post.map((x) => x[3]).join(", ")} g/L por punto: cumplen el intervalo ${v.phMin}–${v.phMax} y la AT ${v.atMin}–${v.atMax} g/L; homogéneo; 1 127 g conciliados sin incidencias. Coherente con el ensayo (pH ${elegida.ph} con 0,75 g/L) (${MARCA}).`,
      siguienteControl: `pH y AT a las 24 h de iniciada la fermentación (${MARCA})`,
      firma: firma("demo-enologia", "Enología", iso(540)),
    },
    [],
  );

  // Pantalla 14: condición final (Producción) y cierre (Enología)
  f = { ...f, cierre: { ...f.cierre, checks: todos(CHECKS_CIERRE) } };
  f = confirmarChecksCierre(f, prod, iso(550));
  f = cerrarOperacion(f, { siguienteEtapa: `Fermentación alcohólica: pH y AT a las 24 h (${MARCA})`, motivo: "", firma: firma("demo-enologia", "Enología", iso(560)) }, []);
  return { ...f, pantalla: 14, estado: estadoDerivado(f) };
}

/** DOS-0003: sin corrección de acidez (por válvula; pH y AT dentro de sus intervalos) y cerrada. */
function dos0003(inicio: FechaHora, lote: LoteV2): FichaDosificacion | string {
  const b = base({ id: "demo-dos-0003", tanqueId: "demo-tanque-t02", volumenL: "560", inicio, lote });
  if (typeof b === "string") return b;
  let f: FichaDosificacion = { ...b, codigo: "DOS-0003" };
  const iso = (min: number) => aISO(sumarMinutos(inicio, min));
  const t = (min: number) => sumarMinutos(inicio, min);
  const lab = hecho("demo-laboratorio", "Laboratorio");
  const ope = hecho("demo-operario", "Operario/a");
  f = confirmarGrupo(f, "puesto", iso(5));
  f = confirmarGrupo(f, "muestreo", iso(10));
  f = elegirVia(f, "valvula");
  f = { ...f, muestreo: { ...f.muestreo, checks: { sinMovimientos: true, accesoHabilitado: true, valvulaLimpia: true, purgaRealizada: true, cierreComprobado: true } } };
  f = registrarToma(f, { punto: "Válvula", profundidad: `Válvula lateral de toma de muestras (${MARCA})`, purga: `500 mL descartados hasta salir mosto del tanque (${MARCA})`, cantidadMl: "250", fecha: t(20) }, ope, iso(20));
  f = entregarMuestras(f, { accesoCerrado: true, rotuladas: true }, ope, iso(25));
  f = recibirMuestras(f, { hora: t(30), condicion: `Recibida rotulada y refrigerada (${MARCA})`, noValidas: [] }, lab, iso(30));
  f = agregarAnalisis(
    f,
    { muestra: "DOS-0003-M1", punto: "Válvula", ph: "3,28", at: "6,4", temperatura: "18", metodo: "pH-metro y titulación potenciométrica (DEMO)", puntoFinal: "pH 8,2 (DEMO)", informe: `INF-DOS-0003 (${MARCA})`, resultado: "valido" },
    lab,
    iso(60),
  );
  f = registrarDecision(f, {
    tipo: "sin_correccion",
    motivo: `pH 3,28 dentro del intervalo 3,00–3,40 y AT 6,4 g/L dentro de 5,5–7,5 g/L; sin adiciones previas en T-02 (${MARCA}).`,
    siguienteAccion: `Cerrar la operación y continuar la maceración con el control de rutina (${MARCA})`,
    firma: firma("demo-enologia", "Enología", iso(75)),
  });
  f = { ...f, cierre: { ...f.cierre, checks: todos(CHECKS_CIERRE) } };
  f = confirmarChecksCierre(f, hecho("demo-produccion", "Producción/Planta"), iso(85));
  f = cerrarOperacion(f, { siguienteEtapa: `Continuar la maceración; control de rutina de pH y AT (${MARCA})`, motivo: "", firma: firma("demo-enologia", "Enología", iso(90)) }, []);
  return { ...f, pantalla: 14, estado: estadoDerivado(f) };
}

/** DOS-0002: solo el tanque identificado; continúa en la pantalla 2 (materiales). */
function dos0002(inicio: FechaHora, lote: LoteV2): FichaDosificacion | string {
  const b = base({ id: "demo-dos-0002", tanqueId: "demo-tanque-t01", volumenL: "550", inicio, lote });
  if (typeof b === "string") return b;
  return { ...b, pantalla: 2, estado: estadoDerivado(b) };
}

export function dosificacionesDemo(o: { inicio0001: FechaHora; inicio0002: FechaHora; inicio0003: FechaHora; lote0001: LoteV2; lote0002: LoteV2; lote0003: LoteV2 }): Resultado & { creadas?: number } {
  let creadas = 0;
  // En este orden: DOS-0002 recibe su código al guardarse (después de DOS-0001).
  const pasos: [string, () => FichaDosificacion | string, FechaHora][] = [
    ["demo-dos-0001", () => dos0001(o.inicio0001, o.lote0001), sumarMinutos(o.inicio0001, 560)],
    ["demo-dos-0002", () => dos0002(o.inicio0002, o.lote0002), sumarMinutos(o.inicio0002, 5)],
    ["demo-dos-0003", () => dos0003(o.inicio0003, o.lote0003), sumarMinutos(o.inicio0003, 90)],
  ];
  for (const [id, armar, fin] of pasos) {
    if (getDosificacion(id)) continue;
    let f: FichaDosificacion | string;
    try {
      f = armar();
    } catch (e) {
      return { ok: false, error: `Dosificación DEMO: ${e instanceof Error ? e.message : String(e)}` };
    }
    if (typeof f === "string") return { ok: false, error: `Dosificación DEMO: ${f}` };
    const r = guardarDosificacion(f, aISO(fin));
    if (!r.ok) return r;
    creadas++;
  }
  return { ok: true, creadas };
}
