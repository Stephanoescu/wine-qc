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
import { USUARIOS_POR_DEFECTO, getUsuarios, reemplazarUsuarios, type UsuarioDemo } from "./usuarios";
import { catalogosDemo, trituracionDemo } from "./datos-fase1";
import { perfilMaceracionDemo } from "./datos-fase2";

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
}

/**
 * Carga (o vuelve a cargar) los datos de demostración, sin tocar los demás:
 * - DEMO-001: LIBERADO con «Autorizado por» firmado, listo para triturar;
 * - DEMO-002: RETENIDO (una tara y la acidez pendientes);
 * - DEMO-003: RECHAZADO con la confirmación de Enología;
 * - DEMO-004: LIBERADO y ya triturado, entregado a T-01 con sus litros;
 * - catálogos DEMO: tanques T-01 a T-05, equipos, instrumentos, producto y campaña;
 * - perfil de maceración PM-001 v1 aprobado (DEMO);
 * - tabla de gaps aprobada «DEMO — valores ficticios» (solo si no hay otra tabla).
 */
export function cargarDatosDemo(ahora = new Date().toISOString()): Resultado & { resumen?: ResumenDemo } {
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
      ahora,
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
  const trit = trituracionDemo(lotes[3], ahora);
  const trituracion = trit.ok ? (trit.creado ? "creada" : "ya_estaba") : trit.error;
  const perfilMaceracion = perfilMaceracionDemo(ahora);
  return { ok: true, resumen: { lotes: lotes.length, tablaGaps, trituracion, perfilMaceracion } };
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
