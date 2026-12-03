// ============================================================
// Exportación CSV de Maceración (funciones puras). Los datos que
// faltan quedan como celda vacía: nunca se completan con cero.
// La tabla de fichas es la base del SPC (sub-fase 2d).
// ============================================================
import type { ColumnaCSV } from "@/lib/operacion/csv";
import { NOMBRE_ESTADO_INCIDENCIA, type Incidencia } from "@/lib/operacion/incidencias";
import { NOMBRE_ALERTA, textoEstadoAlerta, type AlertaMaceracion } from "./alertas";
import { evaluacionDesactualizada } from "./enmiendas";
import { ultimaEvaluacion } from "./flujo";
import { ultimoMetanol } from "./metanol";
import { NOMBRE_EVALUACION_TEMPORAL, type EvaluacionTemporal, type FechaHora } from "./tiempo";
import { NOMBRE_DISPOSICION, NOMBRE_ESTADO_MACERACION, NOMBRE_ESTADO_METANOL, NOMBRE_RESULTADO, type ControlTemperatura, type Maceracion } from "./tipos";

/** «2026-12-01 08:00» (vacío si no hay dato). */
export const fh = (x: FechaHora | null | undefined) => (x ? x.replace("T", " ") : "");

export interface FilaFicha {
  m: Maceracion;
  tanque: string;
  campania: string;
  producto: string;
  incidencias: number;
}

/** Nombres de catálogo (campaña y producto) para el CSV y el SPC. */
export type NombreCatalogo = (catalogo: "campanias" | "productos", id: string) => string;

export function filasFichas(fichas: Maceracion[], incidencias: Incidencia[], codigoTanque: (id: string) => string, nombre: NombreCatalogo = () => ""): FilaFicha[] {
  return fichas.map((m) => ({
    m,
    tanque: codigoTanque(m.identificacion.tanqueId),
    campania: m.identificacion.campaniaId ? nombre("campanias", m.identificacion.campaniaId) : "",
    producto: m.identificacion.productoId ? nombre("productos", m.identificacion.productoId) : "",
    incidencias: incidencias.filter((i) => i.modulo === "maceracion" && i.operacionId === m.id).length,
  }));
}

const evalTemporal = (m: Maceracion) => (m.separacion.registro && m.separacion.evaluacionTemporal ? (NOMBRE_EVALUACION_TEMPORAL[m.separacion.evaluacionTemporal as EvaluacionTemporal] ?? m.separacion.evaluacionTemporal) : "");

export const COLUMNAS_FICHAS: ColumnaCSV<FilaFicha>[] = [
  { titulo: "Código", valor: (f) => f.m.codigo },
  { titulo: "Lote", valor: (f) => f.m.identificacion.codigoLote },
  { titulo: "Variedad", valor: (f) => f.m.identificacion.variedad },
  { titulo: "Tanque", valor: (f) => (f.m.identificacion.tanqueId ? f.tanque : "") },
  { titulo: "Estado", valor: (f) => NOMBRE_ESTADO_MACERACION[f.m.estado] },
  { titulo: "Campaña", valor: (f) => f.campania },
  { titulo: "Producto", valor: (f) => f.producto },
  { titulo: "Perfil", valor: (f) => f.m.parametros.perfil?.codigo ?? "" },
  { titulo: "Versión del perfil", valor: (f) => f.m.parametros.perfil?.version ?? null },
  { titulo: "Inicio (primer contacto)", valor: (f) => fh(f.m.inicio.registro ? f.m.inicio.primerContacto : "") },
  { titulo: "Fin físico", valor: (f) => fh(f.m.separacion.registro ? f.m.separacion.fin : "") },
  { titulo: "Duración (min)", valor: (f) => (f.m.separacion.registro ? f.m.separacion.duracionMin : null) },
  { titulo: "Evaluación temporal", valor: (f) => evalTemporal(f.m) },
  { titulo: "Resultado operativo", valor: (f) => { const e = ultimaEvaluacion(f.m); return e ? NOMBRE_RESULTADO[e.resultado] : ""; } },
  { titulo: "Disposición", valor: (f) => { const e = ultimaEvaluacion(f.m); return e ? NOMBRE_DISPOSICION[e.disposicion] : ""; } },
  { titulo: "Evaluación desactualizada", valor: (f) => (evaluacionDesactualizada(f.m) ? "Sí: hay correcciones posteriores" : "") },
  { titulo: "Metanol (estado)", valor: (f) => { const r = ultimoMetanol(f.m); return r ? NOMBRE_ESTADO_METANOL[r.estado] : f.m.separacion.registro ? "Pendiente" : ""; } },
  { titulo: "Metanol (mg/L)", valor: (f) => ultimoMetanol(f.m)?.resultadoMgL ?? "" },
  { titulo: "Especificación metanol (mg/L)", valor: (f) => ultimoMetanol(f.m)?.especificacion ?? "" },
  { titulo: "Incidencias", valor: (f) => f.incidencias },
  { titulo: "DEMO", valor: (f) => (f.m.demo ? "DEMO — valores ficticios" : "") },
];

export const COLUMNAS_CONTROLES: ColumnaCSV<ControlTemperatura>[] = [
  { titulo: "Tipo", valor: (c) => (c.tipo === "control" ? (c.recontrolDe ? "Recontrol" : "Control") : "No realizado") },
  { titulo: "Previsto", valor: (c) => fh(c.previsto) },
  { titulo: "Real", valor: (c) => fh(c.real) },
  { titulo: "Temperatura (°C)", valor: (c) => (c.tipo === "control" ? c.temperaturaC : "") },
  { titulo: "Fuera de rango", valor: (c) => (c.tipo === "control" ? c.fueraDeRango : null) },
  { titulo: "Punto", valor: (c) => c.punto },
  { titulo: "Instrumento", valor: (c) => c.instrumentoCodigo },
  { titulo: "Condición", valor: (c) => [c.condicion, c.detalleCondicion].filter(Boolean).join(": ") },
  { titulo: "Motivo (no realizado)", valor: (c) => c.motivo },
  { titulo: "Registrado por", valor: (c) => c.registro.por.nombre },
  { titulo: "Digitado", valor: (c) => c.registro.fecha },
];

export const COLUMNAS_ALERTAS: ColumnaCSV<AlertaMaceracion>[] = [
  { titulo: "Alerta", valor: (a) => NOMBRE_ALERTA[a.tipo] },
  { titulo: "Prevista", valor: (a) => fh(a.previsto) },
  { titulo: "Emitida", valor: (a) => fh(a.emitida.fecha) },
  { titulo: "Retraso del aviso (min)", valor: (a) => a.emitida.tardeMin },
  { titulo: "Estado", valor: (a) => textoEstadoAlerta(a) },
  { titulo: "Vista por", valor: (a) => a.vista?.por.nombre ?? "" },
  { titulo: "Vista", valor: (a) => a.vista?.fecha ?? "" },
  { titulo: "Atendida por", valor: (a) => a.atendida?.responsable ?? "" },
  { titulo: "Atendida", valor: (a) => a.atendida?.fecha ?? "" },
  { titulo: "Equipo disponible", valor: (a) => a.atendida?.equipo ?? null },
  { titulo: "Receptor disponible", valor: (a) => a.atendida?.receptor ?? null },
  { titulo: "Personal disponible", valor: (a) => a.atendida?.personal ?? null },
  { titulo: "Nota", valor: (a) => a.atendida?.nota ?? "" },
  { titulo: "Cierre automático", valor: (a) => a.cerrada?.motivo ?? "" },
];

export const COLUMNAS_INCIDENCIAS: ColumnaCSV<Incidencia>[] = [
  { titulo: "Código", valor: (i) => i.codigo },
  { titulo: "Momento", valor: (i) => i.hallazgo.momento },
  { titulo: "Tipo", valor: (i) => i.hallazgo.tipo },
  { titulo: "Hecho", valor: (i) => i.hallazgo.hecho },
  { titulo: "Acción inmediata", valor: (i) => i.hallazgo.accionInmediata },
  { titulo: "Fecha del hecho", valor: (i) => i.fechaHecho },
  { titulo: "Registrada por", valor: (i) => i.registradoPor.nombre },
  { titulo: "Estado", valor: (i) => NOMBRE_ESTADO_INCIDENCIA[i.estado] },
];
