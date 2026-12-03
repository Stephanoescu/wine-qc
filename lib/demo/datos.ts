// ============================================================
// Datos de demostración para presentar el modelo. Todo queda
// marcado como DEMO (ids «demo-…», códigos «DEMO-…» y `demo: true`).
// Los valores son ficticios: no son datos reales de la bodega.
// Los lotes se arman con las mismas reglas de la app (construirLote).
// ============================================================
import { borrarClave, type Resultado } from "@/lib/almacen/local";
import {
  CHECK_ACIDEZ,
  CHECK_BRIX,
  CHECK_CARGA,
  CHECK_ELECTRODO,
  CHECK_FINAL,
  CHECK_INSTRUMENTOS,
  CHECK_MUESTRA_BAYAS,
  CHECK_PESADO,
  CHECK_PH,
  CHECK_PREPARACION_MUESTRA,
  CHECK_TEMPERATURA,
} from "@/lib/config/recepcion-textos";
import { getLotes, saveLote } from "@/lib/recepcion/almacen";
import { crearBorradorVacio } from "@/lib/recepcion/borrador";
import { asegurarSeleccion } from "@/lib/recepcion/evaluacion";
import { borrarTodasLasFotos } from "@/lib/recepcion/fotos";
import { aplicarDecision, construirLote } from "@/lib/recepcion/lote";
import type { BorradorLote, EstadoLote, LoteV2 } from "@/lib/recepcion/tipos";
import { aprobarVersion, getVersiones } from "@/lib/trituracion/config-gaps";
import type { FirmaRol, VersionTablaGaps } from "@/lib/trituracion/tipos";
import { historicosDemo } from "./datos-fase2d";
import { USUARIOS_POR_DEFECTO, getUsuarios, reemplazarUsuarios, type UsuarioDemo } from "./usuarios";
import { catalogosDemo, trituracionDemo } from "./datos-fase1";
import { perfilMaceracionDemo } from "./datos-fase2";
import { maceracionDemo, type GuionMaceracion } from "./datos-fase2b";
import { dosificacionesDemo, perfilDosificacionDemo } from "./datos-fase3";
import { inventarioT04, trasiegoDemo, trasiegoDemoPendiente } from "./datos-fase4";
import { aISO, ahoraLocal, aMinutos, deMinutos, sumarMinutos } from "@/lib/maceracion/tiempo";

export const MARCA_DEMO = "DEMO — valores ficticios";

/** ¿Es un registro de demostración? */
export function esDemo(x: { id?: string; demo?: boolean; codigoLote?: string } | null | undefined): boolean {
  return !!x && (x.demo === true || (x.id ?? "").startsWith("demo-") || (x.codigoLote ?? "").startsWith("DEMO-"));
}

function usuarioDemo(id: string): UsuarioDemo {
  return getUsuarios().find((u) => u.id === id) ?? USUARIOS_POR_DEFECTO.find((u) => u.id === id)!;
}

function firmaDe(id: string, rol: FirmaRol["rol"], fecha: string): FirmaRol {
  return { nombre: usuarioDemo(id).nombre, rol, fecha, usuarioId: id };
}

const TODAS_LAS_LISTAS = [
  CHECK_INSTRUMENTOS,
  CHECK_CARGA,
  CHECK_PESADO,
  CHECK_PREPARACION_MUESTRA,
  CHECK_TEMPERATURA,
  CHECK_MUESTRA_BAYAS,
  CHECK_BRIX,
  CHECK_PH,
  CHECK_ELECTRODO,
  CHECK_ACIDEZ,
  CHECK_FINAL,
].flat();

interface OpcionesLote {
  codigo: string;
  jabas: number;
  lleno: string;
  tara: string;
  /** N° de jabas (1 = primera) con la tara pendiente. */
  taraPendiente?: number[];
  brix: string[];
  ph: string[];
  acidez: string | null;
  observacionCarga?: string;
}

function borradorDemo(o: OpcionesLote): BorradorLote {
  const b = crearBorradorVacio();
  let k = 0;
  const id = () => `demo-${o.codigo}-${k++}`;
  Object.assign(b.identificacion, {
    codigoLote: o.codigo,
    proveedor: "DEMO — Proveedor de ejemplo",
    origen: "DEMO — Parcela de ejemplo",
    numJabas: String(o.jabas),
  });
  for (const i of TODAS_LAS_LISTAS) b.checks[i.id] = true;
  b.carga.hayObservaciones = !!o.observacionCarga;
  b.carga.observaciones = o.observacionCarga ? [{ id: id(), jaba: "1", descripcion: o.observacionCarga, fotoIds: [] }] : [];
  b.pesado.jabas = Array.from({ length: o.jabas }, (_, i) => {
    const pendiente = o.taraPendiente?.includes(i + 1) ?? false;
    return { pesoLleno: o.lleno, tara: pendiente ? "" : o.tara, taraPendiente: pendiente };
  });
  b.muestreo.filas = asegurarSeleccion([], o.jabas, id);
  b.muestreo.filas.forEach((f) => (f.temperatura = "18"));
  b.muestreo.pesoBolsaG = "500";
  for (const c of Object.keys(b.cajas.parametros) as (keyof BorradorLote["cajas"]["parametros"])[]) b.cajas.parametros[c].observado = false;
  b.cajas.materiaExtranaKg = "0";
  b.cajas.uvaDaniadaKg = "0";
  b.brix.rondas[0] = o.brix;
  b.ph.rondas[0] = o.ph;
  if (o.acidez === null) Object.assign(b.acidez, { pendiente: true, metodo: "", puntoFinal: "", valor: "" });
  else Object.assign(b.acidez, { metodo: "NaOH 0,1 N (DEMO)", puntoFinal: "pH 8,2 (DEMO)", valor: o.acidez });
  return b;
}

function loteDemo(o: OpcionesLote, estado: EstadoLote, firma: { usuarioId: string; rol: FirmaRol["rol"]; destino: string; motivo?: string }, ahora: string): LoteV2 {
  const b = borradorDemo(o);
  const id = `demo-lote-${o.codigo.toLowerCase()}`;
  const base = construirLote(b, id, ahora);
  const u = usuarioDemo(firma.usuarioId);
  const lote = aplicarDecision(
    base,
    estado,
    { estado, nombre: u.nombre, rol: firma.rol, destino: firma.destino, motivo: firma.motivo ?? "", usuarioId: u.id, fecha: ahora },
    ahora,
  );
  return { ...lote, demo: true };
}

export interface ResumenDemo {
  lotes: number;
  tablaGaps: "creada" | "ya_estaba" | "omitida";
  /** Trituración DEMO-004 entregada a T-01 (con su movimiento). */
  trituracion: "creada" | "ya_estaba" | string;
  /** Perfil PM-001 v1 DEMO (omitido si ya hay perfiles de maceración reales). */
  perfilMaceracion: "creado" | "ya_estaba" | "omitido";
  /** Maceraciones DEMO A, B y C (2b): creadas, ya estaban o el error. */
  maceraciones: string;
  /** Perfil PD-001 y operaciones DOS-0001 (cerrada), DOS-0002 (borrador, pantalla 2) y DOS-0003 (cerrada sin corrección). */
  dosificaciones: string;
  /** Inventario de DEMO-010 en T-04 y TRA-0001 cerrada. */
  trasiegos: string;
  /** Importación SPC DEMO de 10 históricos ficticios (2d). */
  spc: string;
}

/**
 * Carga (o vuelve a cargar) los datos de demostración, sin tocar los demás:
 * - DEMO-001: LIBERADO con «Autorizado por» firmado, listo para triturar;
 * - DEMO-002: RETENIDO (una tara y la acidez pendientes);
 * - DEMO-003: RECHAZADO con la confirmación de Enología;
 * - DEMO-004: LIBERADO, triturado y entregado a T-01 hace dos días (maceración A: 370 min, Conforme);
 * - DEMO-005: LIBERADO, triturado y entregado a T-02 ayer (maceración B: 385 min, evaluación pendiente);
 * - DEMO-006: LIBERADO, triturado y entregado a T-01 hoy (maceración C: en contacto, el reloj corre);
 * - DEMO-007, DEMO-008 y DEMO-009: triturados hace dos días y entregados a T-03 (500 L cada uno = 1 500 L);
 * - Dosificación: PD-001 v1 DEMO, DOS-0001 (T-03, cerrada), DOS-0002 (T-01, borrador desde la pantalla 2)
 *   y DOS-0003 (T-02, cerrada sin corrección);
 * - DEMO-010: vino en T-04 como inventario inicial verificado (4 900 L), TRA-0001 cerrada (T-04 → T-06)
 *   y TRA-0002 (T-06 → T-02) en borrador desde la pantalla 03;
 * - catálogos DEMO: tanques T-01 a T-05, equipos, instrumentos, producto y campaña;
 * - perfil de maceración PM-001 v1 aprobado (DEMO);
 * - tabla de gaps aprobada «DEMO — valores ficticios» (solo si no hay otra tabla).
 */
export function cargarDatosDemo(ahora = new Date().toISOString()): Resultado & { resumen?: ResumenDemo } {
  // Fechas de los hechos (hora local de la bodega), relativas al momento de cargar.
  const local = ahoraLocal(new Date(ahora));
  const hoy = local.slice(0, 10);
  const inicioA = sumarMinutos(`${hoy}T08:00`, -2 * 24 * 60);
  const inicioB = sumarMinutos(`${hoy}T08:00`, -24 * 60);
  // C: unas 3 h antes de ahora (redondeado a 5 min), así el reloj ya corre.
  const inicioC = deMinutos(Math.floor(aMinutos(local)! / 5) * 5 - 180);
  const recibido = (inicio: string) => aISO(sumarMinutos(inicio, -240));
  // Dosificación: tres lotes entregados a T-03 hace dos días; DOS-0001 ayer.
  const entregaT03 = ["06:00", "07:30", "09:00"].map((h) => sumarMinutos(`${hoy}T${h}`, -2 * 24 * 60));
  const inicioDos1 = sumarMinutos(`${hoy}T08:10`, -24 * 60);
  const lotes = [
    loteDemo(
      { codigo: "DEMO-001", jabas: 40, lleno: "22,5", tara: "1,5", brix: ["21,5", "21,8", "22"], ph: ["3,30", "3,32"], acidez: "6,8" },
      "LIBERADO",
      { usuarioId: "demo-calidad", rol: "Calidad", destino: "DEMO — Tanque de ejemplo" },
      ahora,
    ),
    loteDemo(
      { codigo: "DEMO-002", jabas: 30, lleno: "23", tara: "1,5", taraPendiente: [7], brix: ["20,5", "20,8", "21"], ph: ["3,40", "3,38"], acidez: null },
      "RETENIDO",
      { usuarioId: "demo-recepcion", rol: "Recepción", destino: "" },
      ahora,
    ),
    loteDemo(
      {
        codigo: "DEMO-003",
        jabas: 20,
        lleno: "22",
        tara: "1,5",
        brix: ["19", "19,2", "19,5"],
        ph: ["3,45", "3,46"],
        acidez: "5,9",
        observacionCarga: "DEMO — Restos de vidrio en la jaba (ejemplo)",
      },
      "RECHAZADO",
      { usuarioId: "demo-enologia", rol: "Enología", destino: "DEMO — Devolución al proveedor", motivo: "DEMO — Ejemplo de rechazo por materia extraña peligrosa" },
      ahora,
    ),
    loteDemo(
      { codigo: "DEMO-004", jabas: 30, lleno: "22,5", tara: "1,5", brix: ["22", "22,2", "22,4"], ph: ["3,28", "3,30"], acidez: "7,0" },
      "LIBERADO",
      { usuarioId: "demo-calidad", rol: "Calidad", destino: "DEMO — Trituración" },
      recibido(inicioA),
    ),
    loteDemo(
      { codigo: "DEMO-005", jabas: 30, lleno: "22,4", tara: "1,5", brix: ["21,8", "22", "22,1"], ph: ["3,31", "3,32"], acidez: "6,9" },
      "LIBERADO",
      { usuarioId: "demo-calidad", rol: "Calidad", destino: "DEMO — Trituración" },
      recibido(inicioB),
    ),
    loteDemo(
      { codigo: "DEMO-006", jabas: 30, lleno: "22,6", tara: "1,5", brix: ["22,1", "22,3", "22,2"], ph: ["3,29", "3,30"], acidez: "7,1" },
      "LIBERADO",
      { usuarioId: "demo-calidad", rol: "Calidad", destino: "DEMO — Trituración" },
      recibido(inicioC),
    ),
    ...(["007", "008", "009"] as const).map((n, k) =>
      loteDemo(
        { codigo: `DEMO-${n}`, jabas: 30, lleno: ["22,5", "22,6", "22,4"][k], tara: "1,5", brix: ["21,9", "22", "22,2"], ph: ["3,30", "3,31"], acidez: ["6,8", "6,9", "7,0"][k] },
        "LIBERADO",
        { usuarioId: "demo-calidad", rol: "Calidad", destino: "DEMO — Trituración" },
        recibido(entregaT03[k]),
      ),
    ),
    loteDemo(
      { codigo: "DEMO-010", jabas: 300, lleno: "22,5", tara: "1,5", brix: ["22", "22,1", "22,3"], ph: ["3,30", "3,32"], acidez: "6,9" },
      "LIBERADO",
      { usuarioId: "demo-calidad", rol: "Calidad", destino: "DEMO — Vinificación (campaña)" },
      aISO(sumarMinutos(`${hoy}T08:00`, -30 * 24 * 60)),
    ),
  ];
  for (const l of lotes) {
    const r = saveLote(l);
    if (!r.ok) return r;
  }

  const versiones = getVersiones();
  let tablaGaps: ResumenDemo["tablaGaps"] = "omitida";
  if (versiones.some((v) => v.id === "demo-gaps-v1")) tablaGaps = "ya_estaba";
  else if (versiones.length === 0) {
    const fila = (gapMm: string) => ({ gapMm, noAplica: false, posicion: `Marca de ejemplo (${MARCA_DEMO})` });
    const v: Omit<VersionTablaGaps, "version"> = {
      id: "demo-gaps-v1",
      filas: { G: fila("4"), M: fila("3,5"), P: fila("3") },
      equipoModelo: `Trituradora de ejemplo (${MARCA_DEMO})`,
      configuracionVersion: MARCA_DEMO,
      responsableComprobacion: usuarioDemo("demo-mantenimiento").nombre,
      responsableFirma: firmaDe("demo-mantenimiento", "Mantenimiento", ahora),
      aprobacion: firmaDe("demo-enologia", "Enología", ahora),
      creadaEn: ahora,
      comprobacionIds: [],
      demo: true,
    };
    const r = aprobarVersion(v);
    if (!r.ok) return r;
    tablaGaps = "creada";
  }
  // Fase 1: catálogos y un lote ya triturado y entregado a T-01 (con litros).
  const cat = catalogosDemo(ahora);
  if (!cat.ok) return cat;
  const trits = [
    trituracionDemo(lotes[3], { id: "demo-trit-demo-004", tanqueId: "demo-tanque-t01", codigoTanque: "T-01", litros: "540", entrega: inicioA }),
    trituracionDemo(lotes[4], { id: "demo-trit-demo-005", tanqueId: "demo-tanque-t02", codigoTanque: "T-02", litros: "560", entrega: inicioB }),
    trituracionDemo(lotes[5], { id: "demo-trit-demo-006", tanqueId: "demo-tanque-t01", codigoTanque: "T-01", litros: "550", entrega: inicioC }),
    ...[6, 7, 8].map((k, j) =>
      trituracionDemo(lotes[k], { id: `demo-trit-${lotes[k].codigoLote.toLowerCase()}`, tanqueId: "demo-tanque-t03", codigoTanque: "T-03", litros: "500", entrega: entregaT03[j] }),
    ),
  ];
  const fallo = trits.find((t) => !t.ok);
  const trituracion = fallo && !fallo.ok ? fallo.error : trits.some((t) => t.ok && t.creado) ? "creada" : "ya_estaba";
  // El perfil rige desde una semana antes de las maceraciones DEMO.
  const perfilMaceracion = perfilMaceracionDemo(ahora, sumarMinutos(`${hoy}T12:00`, -7 * 24 * 60).slice(0, 10));
  let maceraciones = "omitidas (sin el perfil PM-001 DEMO)";
  if (!fallo && perfilMaceracion !== "omitido") {
    const guiones: GuionMaceracion[] = [
      {
        id: "demo-mac-a",
        lote: lotes[3],
        registroTrituracionId: "demo-trit-demo-004",
        tanqueId: "demo-tanque-t01",
        inicio: inicioA,
        litros: "540",
        controles: [[35, "12,4"], [90, "12,9"], [150, "13,3"], [210, "13,6"], [270, "13,8"], [325, "14,0"]],
        separacion: { decision: 310, inicio: 330, fin: 370, liquidoL: "430" },
        evaluacion: {
          resultado: "conforme",
          fundamento: "370 min, dentro de 345–375 min; controles de temperatura en rango y sin incidencias (DEMO).",
          disposicion: "continuar",
          responsable: "",
          seguimiento: "",
        },
        pantalla: 7,
      },
      {
        id: "demo-mac-b",
        lote: lotes[4],
        registroTrituracionId: "demo-trit-demo-005",
        tanqueId: "demo-tanque-t02",
        inicio: inicioB,
        litros: "560",
        controles: [[40, "12,6"], [100, "13,1"], [160, "13,5"], [220, "13,9"], [280, "14,2"], [340, "14,4"]],
        separacion: { decision: 330, inicio: 350, fin: 385, liquidoL: "440" },
        evaluacion: {
          resultado: "pendiente",
          fundamento: "Fin físico a los 385 min, 10 min después del máximo de 375 min (incidencia «Atraso»). Enología debe evaluar el efecto antes de continuar (DEMO).",
          disposicion: "retener",
          responsable: usuarioDemo("demo-enologia").nombre,
          seguimiento: "Revisión de Enología y nueva evaluación de Calidad (DEMO).",
        },
        pantalla: 7,
      },
      {
        id: "demo-mac-c",
        lote: lotes[5],
        registroTrituracionId: "demo-trit-demo-006",
        tanqueId: "demo-tanque-t01",
        inicio: inicioC,
        litros: "550",
        controles: [[35, "12,2"], [95, "12,8"], [155, "13,2"]],
        pantalla: 5,
      },
    ];
    const rs = guiones.map((g) => maceracionDemo(g, hoy));
    const error = rs.find((r) => !r.ok);
    maceraciones = error && !error.ok ? error.error : `${rs.filter((r) => r.ok && r.creada).length} creadas, ${rs.filter((r) => r.ok && !r.creada).length} ya estaban`;
  }
  // Dosificación (Fase 3, pantallas clave)
  let dosificaciones = "omitidas (ya hay perfiles de Dosificación reales)";
  const perfilDos = perfilDosificacionDemo(ahora, sumarMinutos(`${hoy}T12:00`, -7 * 24 * 60).slice(0, 10));
  if (fallo) dosificaciones = "omitidas (falló la trituración DEMO)";
  else if (perfilDos !== "omitido") {
    const r = dosificacionesDemo({ inicio0001: inicioDos1, inicio0002: sumarMinutos(inicioC, 60), inicio0003: sumarMinutos(inicioB, 60), lote0001: lotes[6], lote0002: lotes[5], lote0003: lotes[4] });
    dosificaciones = r.ok ? `PD-001 ${perfilDos === "creado" ? "creado" : "ya estaba"}; ${r.creadas} operación(es) creada(s)` : r.error;
  }
  // Trasiego (Fase 4, pantallas clave)
  const inv = inventarioT04(lotes[9], sumarMinutos(`${hoy}T08:00`, -2 * 24 * 60));
  const tra = inv.ok ? trasiegoDemo(lotes[9], sumarMinutos(`${hoy}T10:00`, -24 * 60)) : inv;
  // TRA-0002 sin iniciar, creada 30 min antes de cargar la demostración.
  const tra2 = tra.ok ? trasiegoDemoPendiente(lotes[9], deMinutos(Math.floor(aMinutos(local)! / 5) * 5 - 30)) : tra;
  const trasiegos = !tra.ok ? tra.error : !tra2.ok ? tra2.error : tra.creado ? "TRA-0001 y TRA-0002 creadas" : "TRA-0001 y TRA-0002 ya estaban";
  // SPC (2d): históricos DEMO ficticios importados con el importador de Calidad
  const sp = historicosDemo(hoy, ahora);
  const spc = !sp.ok ? sp.error : sp.creada ? "10 históricos DEMO importados" : "los históricos DEMO ya estaban";
  return { ok: true, resumen: { lotes: lotes.length, tablaGaps, trituracion, perfilMaceracion, maceraciones, dosificaciones, trasiegos, spc } };
}

/** Cantidad de lotes de demostración guardados. */
export function cantidadDemo(): number {
  return getLotes().filter((l) => esDemo(l)).length;
}

/**
 * «Borrar todo»: borra todos los datos del modelo en este navegador (lotes,
 * trituraciones, tabla de gaps, comprobaciones, bitácoras, borradores y fotos)
 * y vuelve a los usuarios de demostración por defecto.
 */
export async function borrarTodo(): Promise<void> {
  const claves: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("wine_qc_")) claves.push(k);
    }
  } catch {
    // almacenamiento bloqueado
  }
  for (const k of claves) borrarClave(k);
  reemplazarUsuarios(USUARIOS_POR_DEFECTO);
  await borrarTodasLasFotos().catch(() => {});
}
