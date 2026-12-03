// ============================================================
// Datos de la Fase 1 en el respaldo JSON (v4): catálogos, movimientos,
// incidencias, relevos y perfiles. Se fusionan por id: entra lo que
// no existe y, si existe, queda la versión más reciente.
// ============================================================
import { getDosificaciones, reemplazarDosificaciones } from "@/lib/dosificacion/almacen";
import type { FichaDosificacion } from "@/lib/dosificacion/tipos";
import { getMaceraciones, reemplazarMaceraciones } from "@/lib/maceracion/almacen";
import { getAlertas, reemplazarAlertas, type AlertaMaceracion } from "@/lib/maceracion/alertas";
import { getTrasiegos, reemplazarTrasiegos } from "@/lib/trasiego/almacen";
import type { FichaTrasiego } from "@/lib/trasiego/tipos";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { tieneId, type Resultado } from "@/lib/almacen/local";
import { getCatalogo, reemplazarCatalogo } from "@/lib/catalogos/almacen";
import type { Campania, Equipo, Instrumento, Producto, Tanque } from "@/lib/catalogos/tipos";
import { getMovimientos, reemplazarMovimientos } from "@/lib/movimientos/almacen";
import type { Movimiento } from "@/lib/movimientos/tipos";
import { getIncidencias, reemplazarIncidencias, type Incidencia } from "@/lib/operacion/incidencias";
import { getPerfiles, guardarPerfiles, type PerfilParametros } from "@/lib/operacion/perfiles";
import { getRelevos, reemplazarRelevos, type Relevo } from "@/lib/operacion/relevos";

export interface DatosModelo {
  tanques: Tanque[];
  equipos: Equipo[];
  instrumentos: Instrumento[];
  productos: Producto[];
  campanias: Campania[];
  movimientos: Movimiento[];
  incidencias: Incidencia[];
  relevos: Relevo[];
  perfiles: PerfilParametros[];
  maceraciones: Maceracion[];
  dosificaciones: FichaDosificacion[];
  trasiegos: FichaTrasiego[];
  alertas: AlertaMaceracion[];
}

export type ClaveModelo = keyof DatosModelo;

export const NOMBRE_DATO_MODELO: Record<ClaveModelo, string> = {
  tanques: "Tanques",
  equipos: "Equipos",
  instrumentos: "Instrumentos",
  productos: "Productos",
  campanias: "Campañas",
  movimientos: "Movimientos de tanque",
  incidencias: "Incidencias",
  relevos: "Relevos",
  perfiles: "Perfiles de parámetros",
  maceraciones: "Fichas de maceración",
  dosificaciones: "Operaciones de dosificación",
  trasiegos: "Fichas de trasiego",
  alertas: "Alertas de maceración",
};

export const CLAVES_MODELO = Object.keys(NOMBRE_DATO_MODELO) as ClaveModelo[];

export function datosModelo(): DatosModelo {
  return {
    tanques: getCatalogo("tanques"),
    equipos: getCatalogo("equipos"),
    instrumentos: getCatalogo("instrumentos"),
    productos: getCatalogo("productos"),
    campanias: getCatalogo("campanias"),
    movimientos: getMovimientos(),
    incidencias: getIncidencias(),
    relevos: getRelevos(),
    perfiles: getPerfiles(),
    maceraciones: getMaceraciones(),
    dosificaciones: getDosificaciones(),
    trasiegos: getTrasiegos(),
    alertas: getAlertas(),
  };
}

/** Fotos y adjuntos que nombran estos datos (para incluirlos en el respaldo). */
export function archivosDeModelo(d: Partial<DatosModelo>): string[] {
  return [
    ...(d.equipos ?? []).flatMap((e) => e.adjuntos.map((a) => a.id)),
    ...(d.instrumentos ?? []).flatMap((i) => i.adjuntos.map((a) => a.id)),
    ...(d.incidencias ?? []).flatMap((i) => [...i.hallazgo.fotoIds, ...i.seguimiento.flatMap((s) => s.fotoIds)]),
  ];
}

/** Marca de «más reciente» de cada tipo de dato. */
const MARCA: Record<ClaveModelo, (x: never) => string> = {
  tanques: (x: Tanque) => x.updatedAt ?? "",
  equipos: (x: Equipo) => x.updatedAt ?? "",
  instrumentos: (x: Instrumento) => x.updatedAt ?? "",
  productos: (x: Producto) => x.updatedAt ?? "",
  campanias: (x: Campania) => x.updatedAt ?? "",
  movimientos: (x: Movimiento) => x.anulado?.fecha ?? x.fecha,
  incidencias: (x: Incidencia) => [x.creadoEn, ...x.seguimiento.map((s) => s.fecha), ...x.estados.map((e) => e.fecha)].sort().pop() ?? "",
  relevos: (x: Relevo) => x.recepcion?.fecha ?? x.creadoEn,
  perfiles: (x: PerfilParametros) => x.updatedAt ?? "",
  maceraciones: (x: Maceracion) => x.updatedAt ?? "",
  dosificaciones: (x: FichaDosificacion) => x.updatedAt ?? "",
  trasiegos: (x: FichaTrasiego) => x.updatedAt ?? "",
  alertas: (x: AlertaMaceracion) => [x.emitida.fecha, x.vista?.fecha, x.atendida?.fecha, x.cerrada?.fecha].filter(Boolean).sort().pop() ?? "",
} as Record<ClaveModelo, (x: never) => string>;

export interface PlanDato<T> {
  nuevos: T[];
  actualizados: T[];
  sinCambios: number;
  resultado: T[];
}

export type PlanModelo = { [K in ClaveModelo]: PlanDato<DatosModelo[K][number]> };

function fusionar<T extends { id: string }>(actuales: T[], entrantes: T[], marca: (x: T) => string): PlanDato<T> {
  const porId = new Map(actuales.map((x) => [x.id, x]));
  const nuevos: T[] = [];
  const actualizados: T[] = [];
  let sinCambios = 0;
  for (const e of entrantes) {
    const a = porId.get(e.id);
    if (!a) nuevos.push(e);
    else if (marca(e) > marca(a)) actualizados.push(e);
    else {
      sinCambios++;
      continue;
    }
    porId.set(e.id, e);
  }
  return { nuevos, actualizados, sinCambios, resultado: [...porId.values()] };
}

export function planificarModelo(actual: DatosModelo, entrante: Partial<DatosModelo>): PlanModelo {
  const plan = {} as Record<ClaveModelo, PlanDato<{ id: string }>>;
  for (const k of CLAVES_MODELO) {
    plan[k] = fusionar(actual[k] as { id: string }[], (entrante[k] ?? []) as { id: string }[], MARCA[k] as (x: { id: string }) => string);
  }
  return plan as PlanModelo;
}

export function aplicarModelo(plan: PlanModelo): Resultado {
  const cambia = (k: ClaveModelo) => plan[k].nuevos.length + plan[k].actualizados.length > 0;
  const escritos: Resultado[] = [];
  if (cambia("tanques")) escritos.push(reemplazarCatalogo("tanques", plan.tanques.resultado));
  if (cambia("equipos")) escritos.push(reemplazarCatalogo("equipos", plan.equipos.resultado));
  if (cambia("instrumentos")) escritos.push(reemplazarCatalogo("instrumentos", plan.instrumentos.resultado));
  if (cambia("productos")) escritos.push(reemplazarCatalogo("productos", plan.productos.resultado));
  if (cambia("campanias")) escritos.push(reemplazarCatalogo("campanias", plan.campanias.resultado));
  if (cambia("movimientos")) escritos.push(reemplazarMovimientos(plan.movimientos.resultado));
  if (cambia("incidencias")) escritos.push(reemplazarIncidencias(plan.incidencias.resultado));
  if (cambia("relevos")) escritos.push(reemplazarRelevos(plan.relevos.resultado));
  if (cambia("perfiles")) escritos.push(guardarPerfiles(plan.perfiles.resultado));
  if (cambia("maceraciones")) escritos.push(reemplazarMaceraciones(plan.maceraciones.resultado));
  if (cambia("dosificaciones")) escritos.push(reemplazarDosificaciones(plan.dosificaciones.resultado));
  if (cambia("trasiegos")) escritos.push(reemplazarTrasiegos(plan.trasiegos.resultado));
  if (cambia("alertas")) escritos.push(reemplazarAlertas(plan.alertas.resultado));
  return escritos.find((r) => !r.ok) ?? { ok: true };
}

/** Lee la sección del respaldo (conserva solo elementos con id). */
export function leerModelo(x: unknown): Partial<DatosModelo> {
  if (!x || typeof x !== "object") return {};
  const o = x as Record<string, unknown>;
  const out: Partial<DatosModelo> = {};
  for (const k of CLAVES_MODELO) {
    if (Array.isArray(o[k])) (out as Record<string, unknown[]>)[k] = (o[k] as unknown[]).filter(tieneId);
  }
  return out;
}
