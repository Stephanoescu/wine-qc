// ============================================================
// Datos de demostración de la Fase 1: catálogos (tanques, equipos,
// instrumentos, producto y campaña) y un lote DEMO-004 ya triturado,
// entregado a T-01 con sus litros (genera el movimiento de entrada).
// Todo marcado DEMO; los valores son ficticios.
// ============================================================
import type { Resultado } from "@/lib/almacen/local";
import { getCatalogo, reemplazarCatalogo } from "@/lib/catalogos/almacen";
import type { Catalogo, ElementoDe, ReferenciaEquipo } from "@/lib/catalogos/tipos";
import {
  CHECK_ACT1,
  CHECK_ACT10,
  CHECK_ACT2,
  CHECK_ACT3,
  CHECK_ACT4,
  CHECK_ACT5,
  CHECK_ACT6,
  CHECK_ACT7,
  CHECK_ACT8,
  CHECK_CONDICION_GENERAL,
  CHECK_LIMPIEZA,
} from "@/lib/config/trituracion-textos";
import { planMovimientosTrituracion } from "@/lib/movimientos/trituracion";
import { getMovimientos, guardarMovimientos } from "@/lib/movimientos/almacen";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import type { LoteV2 } from "@/lib/recepcion/tipos";
import { aISO, sumarMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import { getRegistro, saveRegistro } from "@/lib/trituracion/almacen";
import { cerrarRegistro } from "@/lib/trituracion/cierre";
import { getVigente } from "@/lib/trituracion/config-gaps";
import { controlVacio } from "@/lib/trituracion/control";
import { iniciarProceso } from "@/lib/trituracion/proceso";
import { controlSalidaVacio, crearRegistro, tandaNueva } from "@/lib/trituracion/registro";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { USUARIOS_POR_DEFECTO, getUsuarios } from "./usuarios";

export const MARCA_DEMO_F1 = "DEMO — valores ficticios";

function sumarDias(hoy: string, dias: number): string {
  const d = new Date(`${hoy}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function firma(id: string, rol: FirmaRol["rol"], fecha: string): FirmaRol {
  const u = getUsuarios().find((x) => x.id === id) ?? USUARIOS_POR_DEFECTO.find((x) => x.id === id)!;
  return { nombre: u.nombre, rol, fecha, usuarioId: id };
}

const base = (id: string, ahora: string) => ({ id, activo: true, demo: true, creadoEn: ahora, updatedAt: ahora, bitacora: [] });

/** Reemplaza los elementos DEMO del catálogo (por id) sin tocar los demás. */
function ponerDemo<C extends Catalogo>(c: C, demo: ElementoDe[C][]): Resultado {
  const ids = new Set(demo.map((x) => x.id));
  return reemplazarCatalogo(c, [...getCatalogo(c).filter((x) => !ids.has(x.id)), ...demo]);
}

export function catalogosDemo(ahora: string, hoy = fechaLocalHoy()): Resultado {
  const fuente = `${MARCA_DEMO_F1}`;
  const tanque = (n: number, tipo: ElementoDe["tanques"]["tipo"], nominal: string, limite: string) => ({
    ...base(`demo-tanque-t0${n}`, ahora),
    codigo: `T-0${n}`,
    tipo,
    ubicacion: "Bodega de ejemplo (DEMO)",
    capacidadNominalL: nominal,
    capacidadNominalFuente: fuente,
    limiteRealL: limite,
    limiteRealFuente: `Anexo C de ejemplo (${MARCA_DEMO_F1})`,
    fueraDeServicio: false,
    observaciones: "",
  });
  const ref = (id: string, tipo: ReferenciaEquipo["tipo"], codigo: string, dias: number): ReferenciaEquipo => ({
    id,
    tipo,
    codigo,
    fecha: sumarDias(hoy, -30),
    vigenteHasta: sumarDias(hoy, dias),
    responsable: "Técnico de Mantenimiento (demo)",
  });
  const equipo = (id: string, codigo: string, tipo: ElementoDe["equipos"]["tipo"], capacidad: string, refs: ReferenciaEquipo[]) => ({
    ...base(id, ahora),
    codigo,
    tipo,
    ubicacion: "Bodega de ejemplo (DEMO)",
    marca: "Marca de ejemplo",
    modelo: "DEMO",
    ficha: "",
    capacidad,
    entrada: "",
    salida: "",
    medio: "",
    duracion: "",
    fuente,
    referencias: refs,
    adjuntos: [],
  });
  const instrumento = (id: string, codigo: string, tipo: ElementoDe["instrumentos"]["tipo"], hasta: string) => ({
    ...base(id, ahora),
    codigo,
    tipo,
    ubicacion: "Laboratorio de ejemplo (DEMO)",
    marca: "Marca de ejemplo",
    modelo: "DEMO",
    verificacionReferencia: `VER-${codigo}`,
    verificadoHasta: hasta,
    responsable: "Analista de Laboratorio (demo)",
    adjuntos: [],
  });
  const resultados = [
    ponerDemo("tanques", [
      tanque(1, "maceracion", "10000", "8500"),
      tanque(2, "maceracion", "10000", "8500"),
      tanque(3, "maceracion", "12000", "10500"),
      tanque(4, "fermentacion", "12000", "10500"),
      tanque(5, "almacenamiento", "5000", "4800"),
      tanque(6, "almacenamiento", "5000", "4900"),
    ]),
    ponerDemo("equipos", [
      equipo("demo-equipo-sep01", "EQ-SEP-01", "separacion_prensa", "DEMO", [ref("demo-ref-1", "limpieza", "LIM-024", 15), ref("demo-ref-2", "mantenimiento", "MAN-010", 90)]),
      equipo("demo-equipo-bom01", "BOM-01", "bomba", "DEMO", [ref("demo-ref-3", "limpieza", "LIM-025", 15), ref("demo-ref-4", "mantenimiento", "MAN-011", -5)]),
      equipo("demo-equipo-man01", "MAN-01", "manguera", "DEMO", [ref("demo-ref-5", "limpieza", "LIM-020", -2)]),
      equipo("demo-equipo-man02", "MAN-02", "manguera", "DEMO", [ref("demo-ref-6", "limpieza", "LIM-026", 15)]),
      equipo("demo-equipo-bom02", "BOM-02", "bomba", "DEMO", [ref("demo-ref-7", "limpieza", "LIM-027", 15), ref("demo-ref-8", "mantenimiento", "MAN-012", 90)]),
    ]),
    ponerDemo("instrumentos", [
      instrumento("demo-instr-tm01", "TM-01", "termometro", sumarDias(hoy, 180)),
      instrumento("demo-instr-ph01", "PH-01", "phmetro", sumarDias(hoy, -10)),
      instrumento("demo-instr-cnt01", "CNT-01", "contador_litros", sumarDias(hoy, 120)),
    ]),
    ponerDemo("productos", [{ ...base("demo-producto-bbs", ahora), nombre: "Borgoña Blanco Semiseco", variedad: "Borgoña Blanca", descripcion: "Producto de ejemplo (DEMO)" }]),
    ponerDemo("campanias", [{ ...base("demo-campania-2026", ahora), nombre: "Campaña 2026 (DEMO)", inicio: `${hoy.slice(0, 4)}-01-01`, fin: `${hoy.slice(0, 4)}-12-31` }]),
  ];
  return resultados.find((r) => !r.ok) ?? { ok: true };
}

/** Opciones de un registro de Trituración DEMO (una tanda, grupo M, entregado a un tanque). */
export interface OpcionesTrituracionDemo {
  id: string;
  tanqueId: string;
  codigoTanque: string;
  /** Litros entregados (con su fuente del volumen). */
  litros: string;
  /** Fecha y hora de la entrega al tanque; las demás horas se calculan desde esta. */
  entrega: FechaHora;
}

/**
 * Registro de Trituración DEMO cerrado: grupo M de una tanda, entregado al tanque
 * con litros y fuente del volumen. Las horas son relativas a la entrega (recepción
 * 3 h 15 min antes, trituración de 1 h 15 min a 15 min antes, limpieza 25 min después)
 * y las fechas de las firmas y del movimiento son las del hecho. Genera su movimiento.
 */
export function trituracionDemo(lote: LoteV2, o: OpcionesTrituracionDemo): Resultado & { creado?: boolean } {
  if (getRegistro(o.id)) return { ok: true, creado: false };
  const vigente = getVigente();
  if (!vigente) return { ok: false, error: "No hay tabla de gaps aprobada para la trituración DEMO." };
  const en = (min: number) => sumarMinutos(o.entrega, min);
  const hora = (min: number) => en(min).slice(11);
  const iso = (min: number) => aISO(en(min));
  const marcar = (checks: Record<string, boolean>, listas: { id: string }[][]) => {
    for (const l of listas) for (const i of l) checks[i.id] = true;
  };
  const r = crearRegistro(lote, o.id, iso(-195), hora(-195));
  r.demo = true;
  marcar(r.checks, [CHECK_CONDICION_GENERAL, CHECK_ACT1, CHECK_ACT2, CHECK_ACT3, CHECK_ACT4, CHECK_ACT5, CHECK_ACT10, CHECK_LIMPIEZA]);
  r.recepcion = { horaEntrega: hora(-195), recibe: firma("demo-operario", "Operario/a", iso(-195)), entregadoPor: firma("demo-recepcion", "Recepción", iso(-195)) };
  r.despalillado.anomalia = false;
  const cs = controlSalidaVacio(`${o.id}-cs-1`, hora(-165));
  Object.assign(cs, { resultado: "conforme", tallosObservados: false });
  r.salida.controles = [cs];
  const t = tandaNueva(1);
  marcar(t.checks, [CHECK_ACT6]);
  t.grupos.G.noAparecio = true;
  t.grupos.P.noAparecio = true;
  t.grupos.M.recipientes = [{ id: `${o.id}-rec-1`, identificador: `${lote.codigoLote}-M-T1-1`, brutoKg: "602,4", taraKg: "2,4", hora: hora(-135) }];
  t.cerrada = true;
  const inicio = iniciarProceso(vigente, "M");
  if (!inicio.ok) return { ok: false, error: inicio.motivo };
  const p = inicio.proceso;
  marcar(p.checks, [CHECK_ACT7, CHECK_ACT8]);
  p.gap.mantenimiento = firma("demo-mantenimiento", "Mantenimiento", iso(-80));
  const control = (cid: string, momento: "inicio" | "final", h: string, abiertas: string, enteras: string) => ({ ...controlVacio(cid, momento, h), abiertas, enteras, semillasDaniadas: "0" });
  Object.assign(p, {
    inicio: hora(-75),
    fin: hora(-15),
    kgTriturados: "600",
    controles: [control(`${o.id}-c1`, "inicio", hora(-74), "95", "5"), control(`${o.id}-c2`, "final", hora(-16), "96", "4")],
  });
  t.proceso.M = p;
  r.tandas = [t];
  r.entrega.entregas = [
    {
      id: `${o.id}-entrega-1`,
      tanda: 1,
      grupo: "M",
      kg: "600",
      hora: hora(0),
      destino: o.codigoTanque,
      tanqueId: o.tanqueId,
      litros: o.litros,
      fuenteVolumen: `Regla del tanque (${MARCA_DEMO_F1})`,
    },
  ];
  r.entrega.disposicionPorciones = { texto: "Porciones examinadas descartadas (DEMO)", firma: firma("demo-calidad", "Calidad", iso(10)) };
  r.entrega.limpieza = { responsable: firma("demo-operario", "Operario/a", iso(25)), hora: hora(25) };
  r.entrega.cierre = firma("demo-produccion", "Producción/Planta", iso(30));
  let cerrado;
  try {
    cerrado = cerrarRegistro(r, iso(30));
  } catch (e) {
    return { ok: false, error: `Trituración DEMO: ${e instanceof Error ? e.message : String(e)}` };
  }
  const g = saveRegistro(cerrado);
  if (!g.ok) return g;
  const u = getUsuarios().find((x) => x.id === "demo-produccion") ?? USUARIOS_POR_DEFECTO[2];
  // El movimiento lleva la fecha del hecho (la entrega), para ordenar bien el contenido del tanque.
  const plan = planMovimientosTrituracion(cerrado, getMovimientos(), { id: u.id, nombre: u.nombre, rol: "Producción/Planta" }, iso(0), "Cierre del registro de Trituración (DEMO)");
  return { ...guardarMovimientos([...plan.anular, ...plan.crear]), creado: true };
}
