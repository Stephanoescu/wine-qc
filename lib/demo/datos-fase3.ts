// ============================================================
// Datos de demostración de Dosificación (Fase 3, pantallas clave):
// - PD-001 v1 aprobado: pH 3,00–3,40 (referencia de la fuente) y el
//   resto de los parámetros FICTICIOS, marcados «DEMO — valores ficticios».
// - DOS-0001: T-03 con DEMO-007/008/009 (1 500 L), pH 3,52 → Revisar
//   acidificación → ensayo → 0,75 g/L → 1 125 g = 1,125 kg, revisada por
//   Calidad y autorizada por Enología (hecho ayer).
// - DOS-0002: T-01 (DEMO-006, en maceración), con tanque, materiales y
//   muestras listos y detenida en el análisis, para probar las pantallas.
// Se arman con las mismas reglas del módulo.
// ============================================================
import type { Resultado } from "@/lib/almacen/local";
import type { Rol } from "@/lib/config/roles";
import { guardarDosificacion, getDosificacion } from "@/lib/dosificacion/almacen";
import { agregarAnalisis, agregarCandidata, autorizarOrden, confirmarSeleccion, enviarARevision, estadoDerivado, fichaNueva, lotesDelTanque, registrarDecision, revisarCalculo } from "@/lib/dosificacion/reglas";
import { CHECKS_PREPARACION } from "@/lib/dosificacion/textos";
import type { AnalisisDos, FichaDosificacion } from "@/lib/dosificacion/tipos";
import { aISO, sumarMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import { getMovimientos } from "@/lib/movimientos/almacen";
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
      muestreo: `Por alturas: SUP 1/6, MED 1/2 e INF 5/6 de la altura; 250 mL por punto (${MARCA})`,
      homogeneidadPh: "0,05",
      homogeneidadAt: "0,3",
      topeEnsayo: "2,00",
      metodoVolumen: `Regla del tanque (${MARCA})`,
      toleranciaPesaje: "5",
      recetaMosto: "Sí",
      receta: `Disolver en mosto del mismo tanque, 10 kg por kg de ácido (${MARCA})`,
      incorporacion: `Por la válvula superior con BOM-01, ritmo lento y constante (${MARCA})`,
      mezcla: `Remontado de 20 min con BOM-01 (${MARCA})`,
      controlPosterior: `Muestreo SUP, MED e INF 2 h después de la mezcla (${MARCA})`,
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

/** Tanque, materiales y muestras (pantallas 1–3) de una operación DEMO. */
function base(o: { id: string; tanqueId: string; volumenL: string; inicio: FechaHora; via: "alturas" | "valvula"; codigoBase: string; lote: LoteV2 }): FichaDosificacion | string {
  const perfil = getPerfiles().find((p) => p.id === ID_PERFIL_DOS_DEMO);
  if (!perfil) return "Sin el perfil PD-001 DEMO";
  const t = (min: number) => sumarMinutos(o.inicio, min);
  const iso = (min: number) => aISO(t(min));
  const hasta = iso(0);
  const lotes = lotesDelTanque(o.tanqueId, getMovimientos().filter((m) => m.fecha <= hasta));
  if (!lotes.length) return "El tanque no tiene lotes en los movimientos";
  const f = fichaNueva(hecho("demo-operario", "Operario/a"), o.inicio.slice(0, 10), iso(0));
  const operario = usuario("demo-operario").nombre;
  const muestras =
    o.via === "alturas"
      ? (["SUP", "MED", "INF"] as const).map((punto, k) => ({ id: `${o.id}-m${k + 1}`, codigo: `${o.codigoBase}-M${k + 1}`, punto, profundidad: ["1/6 de la altura", "1/2 de la altura", "5/6 de la altura"][k], cantidadMl: "250", fecha: t(20 + k * 5), responsable: operario }))
      : [{ id: `${o.id}-m1`, codigo: `${o.codigoBase}-M1`, punto: "Válvula" as const, profundidad: "", cantidadMl: "250", fecha: t(20), responsable: operario }];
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
    preparacion: { checks: Object.fromEntries(CHECKS_PREPARACION.map((c) => [c.id, true])), faltante: "", confirmadoPor: { por: hecho("demo-laboratorio", "Laboratorio"), fecha: iso(10) } },
    muestreo: { via: o.via, muestras, entrega: { por: hecho("demo-laboratorio", "Laboratorio"), fecha: iso(40), condicion: `Recibidas rotuladas y refrigeradas (${MARCA})` } },
  };
}

/** DOS-0001 completa hasta la orden autorizada (pH 3,52 → 0,75 g/L × 1 500 L = 1 125 g). */
function dos0001(inicio: FechaHora, lote: LoteV2): FichaDosificacion | string {
  const b = base({ id: "demo-dos-0001", tanqueId: "demo-tanque-t03", volumenL: "1500", inicio, via: "alturas", codigoBase: "DOS-0001", lote });
  if (typeof b === "string") return b;
  let f = b;
  const iso = (min: number) => aISO(sumarMinutos(inicio, min));
  const t = (min: number) => sumarMinutos(inicio, min);
  const lab = hecho("demo-laboratorio", "Laboratorio");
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
  f = registrarDecision(f, {
    tipo: "ensayo",
    motivo: `pH 3,52 sobre el intervalo 3,00–3,40; AT 6,0 g/L dentro de sus límites; sin adiciones previas en T-03 (${MARCA}).`,
    siguienteAccion: "Preparar la solución y realizar el ensayo por incrementos",
    firma: firma("demo-enologia", "Enología", iso(110)),
  });
  f = { ...f, solucion: { loteProducto: `LT-ACT-2026 (${MARCA})`, identificacion: "SOL-50-001 (DEMO)", responsable: usuario("demo-laboratorio").nombre, vigencia: "Uso del día (DEMO)", preparada: { por: lab, fecha: iso(125) } } };
  const ph = ["3,52", "3,47", "3,41", "3,36", "3,31"];
  f = { ...f, ensayo: { filas: ph.map((p, n) => ({ n, ph: p, hora: t(140 + n * 5), por: lab.nombre })), motivoFin: `Se alcanzó el objetivo de pH 3,35 (${MARCA})`, finalizado: { por: lab, fecha: iso(165) } } };
  const cand = (control: boolean, dosis: string, phc: string, at: string) => {
    f = agregarCandidata(f, { control, dosis, ph: phc, at, momento: t(200), porcionNueva: !control }, lab, iso(200));
  };
  cand(true, "0", "3,52", "6,0");
  cand(false, "0,50", "3,42", "6,4");
  cand(false, "0,75", "3,37", "6,7");
  cand(false, "1,00", "3,31", "7,0");
  const elegida = f.candidatas.find((c) => c.dosis === "0,75")!;
  f = confirmarSeleccion(f, {
    candidataId: elegida.id,
    informe: `INF-ENS-DOS-0001 (${MARCA})`,
    motivo: `Cumple pH y AT; 1,00 g/L también cumple pero no es necesaria. La app no elige por el pH más bajo (${MARCA}).`,
    firma: firma("demo-enologia", "Enología", iso(230)),
  });
  f = { ...f, orden: { ...f.orden, loteProducto: `LT-ACT-2026 (${MARCA})` } };
  f = enviarARevision(f, hecho("demo-enologia", "Enología"), iso(240));
  f = revisarCalculo(f, { firma: firma("demo-calidad", "Calidad", iso(250)), nota: "Dosis, unidades, volumen y masa conformes; sin adiciones previas (DEMO)" });
  f = autorizarOrden(f, firma("demo-enologia", "Enología", iso(260)));
  return { ...f, pantalla: 9, estado: estadoDerivado(f) };
}

/** DOS-0002: lista para el análisis (pantalla 4). */
function dos0002(inicio: FechaHora, lote: LoteV2): FichaDosificacion | string {
  const b = base({ id: "demo-dos-0002", tanqueId: "demo-tanque-t01", volumenL: "550", inicio, via: "valvula", codigoBase: "DOS-0002", lote });
  if (typeof b === "string") return b;
  return { ...b, pantalla: 4, estado: estadoDerivado(b) };
}

export function dosificacionesDemo(o: { inicio0001: FechaHora; inicio0002: FechaHora; lote0001: LoteV2; lote0002: LoteV2 }): Resultado & { creadas?: number } {
  let creadas = 0;
  const pasos: [string, () => FichaDosificacion | string, FechaHora][] = [
    ["demo-dos-0001", () => dos0001(o.inicio0001, o.lote0001), sumarMinutos(o.inicio0001, 260)],
    ["demo-dos-0002", () => dos0002(o.inicio0002, o.lote0002), sumarMinutos(o.inicio0002, 40)],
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
