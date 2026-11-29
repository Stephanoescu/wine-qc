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
      tanque(3, "fermentacion", "12000", "10500"),
      tanque(4, "fermentacion", "12000", "10500"),
      tanque(5, "almacenamiento", "5000", "4800"),
    ]),
    ponerDemo("equipos", [
      equipo("demo-equipo-sep01", "EQ-SEP-01", "separacion_prensa", "DEMO", [ref("demo-ref-1", "limpieza", "LIM-024", 15), ref("demo-ref-2", "mantenimiento", "MAN-010", 90)]),
      equipo("demo-equipo-bom01", "BOM-01", "bomba", "DEMO", [ref("demo-ref-3", "limpieza", "LIM-025", 15), ref("demo-ref-4", "mantenimiento", "MAN-011", -5)]),
      equipo("demo-equipo-man01", "MAN-01", "manguera", "DEMO", [ref("demo-ref-5", "limpieza", "LIM-020", -2)]),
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

/**
 * Registro de Trituración DEMO cerrado para el lote DEMO-004: grupo M de una
 * tanda, entregado a T-01 con litros y fuente del volumen. Genera su movimiento.
 */
export function trituracionDemo(lote: LoteV2, ahora: string): Resultado & { creado?: boolean } {
  const id = "demo-trit-demo-004";
  if (getRegistro(id)) return { ok: true, creado: false };
  const vigente = getVigente();
  if (!vigente) return { ok: false, error: "No hay tabla de gaps aprobada para la trituración DEMO." };
  const marcar = (checks: Record<string, boolean>, listas: { id: string }[][]) => {
    for (const l of listas) for (const i of l) checks[i.id] = true;
  };
  const r = crearRegistro(lote, id, ahora, "08:00");
  r.demo = true;
  marcar(r.checks, [CHECK_CONDICION_GENERAL, CHECK_ACT1, CHECK_ACT2, CHECK_ACT3, CHECK_ACT4, CHECK_ACT5, CHECK_ACT10, CHECK_LIMPIEZA]);
  r.recepcion = { horaEntrega: "08:00", recibe: firma("demo-operario", "Operario/a", ahora), entregadoPor: firma("demo-recepcion", "Recepción", ahora) };
  r.despalillado.anomalia = false;
  const cs = controlSalidaVacio("demo-cs-1", "08:30");
  Object.assign(cs, { resultado: "conforme", tallosObservados: false });
  r.salida.controles = [cs];
  const t = tandaNueva(1);
  marcar(t.checks, [CHECK_ACT6]);
  t.grupos.G.noAparecio = true;
  t.grupos.P.noAparecio = true;
  t.grupos.M.recipientes = [{ id: "demo-rec-1", identificador: "DEMO-004-M-T1-1", brutoKg: "602,4", taraKg: "2,4", hora: "09:00" }];
  t.cerrada = true;
  const inicio = iniciarProceso(vigente, "M");
  if (!inicio.ok) return { ok: false, error: inicio.motivo };
  const p = inicio.proceso;
  marcar(p.checks, [CHECK_ACT7, CHECK_ACT8]);
  p.gap.mantenimiento = firma("demo-mantenimiento", "Mantenimiento", ahora);
  const control = (cid: string, momento: "inicio" | "final", hora: string, abiertas: string, enteras: string) => ({ ...controlVacio(cid, momento, hora), abiertas, enteras, semillasDaniadas: "0" });
  Object.assign(p, { inicio: "10:00", fin: "11:00", kgTriturados: "600", controles: [control("demo-c1", "inicio", "10:01", "95", "5"), control("demo-c2", "final", "10:59", "96", "4")] });
  t.proceso.M = p;
  r.tandas = [t];
  r.entrega.entregas = [
    {
      id: "demo-entrega-1",
      tanda: 1,
      grupo: "M",
      kg: "600",
      hora: "11:15",
      destino: "T-01",
      tanqueId: "demo-tanque-t01",
      litros: "540",
      fuenteVolumen: `Regla del tanque (${MARCA_DEMO_F1})`,
    },
  ];
  r.entrega.disposicionPorciones = { texto: "Porciones examinadas descartadas (DEMO)", firma: firma("demo-calidad", "Calidad", ahora) };
  r.entrega.limpieza = { responsable: firma("demo-operario", "Operario/a", ahora), hora: "11:40" };
  r.entrega.cierre = firma("demo-produccion", "Producción/Planta", ahora);
  let cerrado;
  try {
    cerrado = cerrarRegistro(r, ahora);
  } catch (e) {
    return { ok: false, error: `Trituración DEMO: ${e instanceof Error ? e.message : String(e)}` };
  }
  const g = saveRegistro(cerrado);
  if (!g.ok) return g;
  const u = getUsuarios().find((x) => x.id === "demo-produccion") ?? USUARIOS_POR_DEFECTO[2];
  const plan = planMovimientosTrituracion(cerrado, getMovimientos(), { id: u.id, nombre: u.nombre, rol: "Producción/Planta" }, ahora, "Cierre del registro de Trituración (DEMO)");
  return { ...guardarMovimientos([...plan.anular, ...plan.crear]), creado: true };
}
