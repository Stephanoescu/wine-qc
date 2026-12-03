// ============================================================
// Pantallas 13 y 14 de Dosificación (funciones puras):
// - Control posterior: muestras nuevas (MP1…) por el plan aprobado,
//   que no reemplazan a las iniciales; análisis con los mismos métodos;
//   comparación inicial / posterior / objetivos por punto y homogeneidad.
//   Cumple = pH y AT dentro del intervalo del perfil (el objetivo de
//   trabajo es informativo). La app nunca calcula otra adición.
// - Continuación (solo si todo cumple y sin incidencias abiertas) o
//   retención, firmadas por Enología.
// - Cierre: checks de Producción y firma de Enología; no se cierra con
//   dosis incierta, informe posterior pendiente o incidencia abierta.
// - Historial de adiciones del tanque, correcciones con motivo (anulan
//   el cierre y piden una firma nueva) y línea de tiempo.
// ============================================================
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { aMinutos, textoFechaHora, type FechaHora } from "@/lib/maceracion/tiempo";
import { aplicarEnmienda } from "@/lib/operacion/enmiendas";
import type { FirmaHecho, Incidencia } from "@/lib/operacion/incidencias";
import { formatear, validarNumero } from "@/lib/recepcion/validacion";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import {
  ciclos,
  cicloActual,
  conciliacionVigente,
  gramosIncorporados,
  incorporacionDe,
  mezclaCompleta,
  pesajeDe,
  pesajeVigente,
  textoGramos,
} from "./ejecucion";
import { mensaje, puntosPlan, rolPermite } from "./muestreo";
import { valorPerfil } from "./perfil";
import { analisisVigentes, autorizacionVigente, calculoOrden, homogeneidad, muestraTrabajo, ultimaDecision, type Homogeneidad } from "./reglas";
import { CHECKS_CIERRE } from "./textos";
import type { AnalisisDos, DisposicionCierre, FichaDosificacion, PuntoMuestra, TipoContinuacion } from "./tipos";
import { CIERRE_VACIO, MUESTREO_VACIO, POSTERIOR_VACIO } from "./vacios";

const num = (t: string | undefined) => validarNumero(t ?? "", {}).valor;

export function posteriorDe(f: FichaDosificacion) {
  return f.posterior ?? POSTERIOR_VACIO;
}

export function cierreDe(f: FichaDosificacion) {
  return f.cierre ?? CIERRE_VACIO;
}

export const rutaSinCorreccion = (f: FichaDosificacion) => ultimaDecision(f)?.tipo === "sin_correccion";

// ─────────────────────────────────────────
// Pantalla 13 · Vista del control posterior
// ─────────────────────────────────────────
/**
 * La ficha «vista» con el muestreo y los análisis posteriores en lugar de
 * los iniciales: así se reutilizan las reglas de las pantallas 3 y 4.
 * Lo que se registre en la vista vuelve con `dePosterior`.
 */
export function vistaPosterior(f: FichaDosificacion): FichaDosificacion {
  const p = posteriorDe(f);
  return { ...f, muestreo: p.muestreo ?? { ...MUESTREO_VACIO, via: f.muestreo.via, prefijo: "MP" }, analisis: p.analisis };
}

/** Lleva a la ficha lo registrado en la vista posterior (lo inicial no cambia). */
export function dePosterior(f: FichaDosificacion, vista: FichaDosificacion): FichaDosificacion {
  return { ...f, posterior: { ...posteriorDe(f), muestreo: vista.muestreo, analisis: vista.analisis } };
}

/** «Generar muestras posteriores»: puntos y vía del plan aprobado, códigos nuevos MP1… */
export function generarMuestrasPosteriores(f: FichaDosificacion, por: FirmaHecho): FichaDosificacion {
  if (!rolPermite(por, ACCIONES.muestreoDos)) throw new Error(motivoSinRol(ACCIONES.muestreoDos));
  if (!mezclaCompleta(f)) throw new Error("Registre primero la mezcla sin falla (pantalla 12)");
  if (posteriorDe(f).muestreo) throw new Error("Las muestras posteriores ya están generadas");
  if (!f.muestreo.via) throw new Error("La operación no tiene vía de muestreo");
  return { ...f, posterior: { ...posteriorDe(f), muestreo: { ...MUESTREO_VACIO, via: f.muestreo.via, prefijo: "MP" } } };
}

export type EstadoResultado = "cumple" | "no_cumple" | "pendiente";
export const NOMBRE_RESULTADO: Record<EstadoResultado, string> = { cumple: "Cumple", no_cumple: "No cumple", pendiente: "Pendiente" };

export interface FilaComparacion {
  punto: PuntoMuestra;
  inicial: { ph: string; at: string; muestra: string } | null;
  posterior: AnalisisDos | null;
  estadoPh: EstadoResultado;
  estadoAt: EstadoResultado;
}

export interface ComparacionPosterior {
  filas: FilaComparacion[];
  homogeneidad: Homogeneidad;
  /** Cumple: todos los puntos cumplen pH y AT y la homogeneidad cumple o no aplica. */
  global: EstadoResultado;
  objetivos: { phMin: string; phMax: string; phObjetivo: string; atMin: string; atMax: string };
}

function enRango(x: number | null, min: number | null, max: number | null): EstadoResultado {
  if (x === null || min === null || max === null) return "pendiente";
  return x >= min - 1e-9 && x <= max + 1e-9 ? "cumple" : "no_cumple";
}

/** Inicial vs posterior vs objetivos, por punto (alturas en filas separadas). */
export function comparacionPosterior(f: FichaDosificacion): ComparacionPosterior {
  const v = f.parametros.perfil?.valores ?? {};
  const vista = vistaPosterior(f);
  const post = analisisVigentes(vista);
  const ini = analisisVigentes(f).filter((a) => a.resultado === "valido");
  const trabajo = muestraTrabajo(f);
  const [phMin, phMax, atMin, atMax] = ["phMin", "phMax", "atMin", "atMax"].map((k) => valorPerfil(v, k));
  const filas = puntosPlan(vista).map((punto): FilaComparacion => {
    const i = [...ini].reverse().find((a) => a.punto === punto) ?? trabajo;
    const p = [...post].reverse().find((a) => a.punto === punto) ?? null;
    const valido = p && p.resultado === "valido" ? p : null;
    return {
      punto,
      inicial: i ? { ph: i.ph, at: i.at, muestra: i.muestra } : null,
      posterior: p,
      estadoPh: valido ? enRango(num(valido.ph), phMin, phMax) : "pendiente",
      estadoAt: valido ? enRango(num(valido.at), atMin, atMax) : "pendiente",
    };
  });
  const h = homogeneidad(vista);
  const estados = filas.flatMap((x) => [x.estadoPh, x.estadoAt]);
  const hEstado: EstadoResultado = h.estado === "homogeneo" || h.estado === "no_aplica" ? "cumple" : h.estado === "no_homogeneo" ? "no_cumple" : "pendiente";
  let global: EstadoResultado = "cumple";
  if (!filas.length || estados.includes("pendiente") || hEstado === "pendiente") global = "pendiente";
  if (estados.includes("no_cumple") || hEstado === "no_cumple") global = estados.includes("pendiente") ? "pendiente" : "no_cumple";
  return { filas, homogeneidad: h, global, objetivos: { phMin: v.phMin ?? "", phMax: v.phMax ?? "", phObjetivo: v.phObjetivo ?? "", atMin: v.atMin ?? "", atMax: v.atMax ?? "" } };
}

/** «Solicitar evaluación»: queda registrada con su incidencia (el historial de ácido se conserva). */
export function solicitarEvaluacion(f: FichaDosificacion, incidenciaId: string, por: FirmaHecho, ahora: string): FichaDosificacion {
  if (comparacionPosterior(f).global !== "no_cumple") throw new Error("La evaluación se solicita cuando un resultado no cumple");
  if (posteriorDe(f).evaluacionSolicitada) throw new Error("La evaluación ya está solicitada");
  if (!incidenciaId) throw new Error("Falta la incidencia de la evaluación");
  return { ...f, posterior: { ...posteriorDe(f), evaluacionSolicitada: { incidenciaId, por, fecha: ahora } } };
}

/** Incidencias de la operación aún abiertas (sin corrección ni evaluación). */
export function incidenciasAbiertas(incidencias: Incidencia[]): Incidencia[] {
  return incidencias.filter((i) => i.estado === "abierta");
}

export const NOMBRE_CONTINUACION: Record<TipoContinuacion, string> = { continuar: "Continuación autorizada", retener: "Retenido para evaluación" };

/** Decisiones de Enología posibles con los resultados actuales. */
export function continuacionesPermitidas(f: FichaDosificacion, incidencias: Incidencia[]): { tipo: TipoContinuacion; motivo: string | null }[] {
  const c = comparacionPosterior(f);
  const pendiente = c.global === "pendiente" ? "Faltan resultados posteriores válidos de todos los puntos del plan" : null;
  const abiertas = incidenciasAbiertas(incidencias);
  return [
    {
      tipo: "continuar",
      motivo: pendiente ?? (c.global !== "cumple" ? "Un resultado no cumple: solo se puede retener" : abiertas.length ? `Hay ${abiertas.length} incidencia(s) abierta(s)` : null),
    },
    { tipo: "retener", motivo: pendiente },
  ];
}

export function decidirContinuacion(f: FichaDosificacion, d: { tipo: TipoContinuacion; motivo: string; siguienteControl: string; firma: FirmaRol }, incidencias: Incidencia[]): FichaDosificacion {
  if (posteriorDe(f).decision) throw new Error("La decisión ya está registrada");
  const op = continuacionesPermitidas(f, incidencias).find((x) => x.tipo === d.tipo)!;
  if (op.motivo) throw new Error(op.motivo);
  if (!d.motivo.trim()) throw new Error("Escriba el motivo");
  if (!d.siguienteControl.trim()) throw new Error("Indique el siguiente control");
  if (!d.firma.nombre.trim() || d.firma.rol !== "Enología") throw new Error("La decisión la firma Enología");
  return { ...f, posterior: { ...posteriorDe(f), decision: { tipo: d.tipo, motivo: d.motivo.trim(), siguienteControl: d.siguienteControl.trim(), firma: d.firma } } };
}

export function faltantesPantalla13(f: FichaDosificacion): string[] {
  const p = posteriorDe(f);
  if (!mezclaCompleta(f)) return ["Registre la mezcla sin falla (pantalla 12)"];
  if (!p.muestreo) return ["Genere las muestras posteriores"];
  if (p.decision) return [];
  const c = comparacionPosterior(f);
  if (c.global === "pendiente") return ["Faltan las muestras y los resultados posteriores de todos los puntos del plan"];
  return [c.global === "no_cumple" ? "Resultado fuera de objetivo: Enología registra la retención para evaluación" : "Enología registra la continuación o la retención"];
}

// ─────────────────────────────────────────
// Pantalla 14 · Cierre
// ─────────────────────────────────────────
export function disposicionCierre(f: FichaDosificacion): DisposicionCierre | null {
  if (rutaSinCorreccion(f)) return "sin_correccion";
  const d = posteriorDe(f).decision;
  return d ? (d.tipo === "continuar" ? "continuar" : "retenida") : null;
}

export const NOMBRE_DISPOSICION: Record<DisposicionCierre, string> = {
  sin_correccion: "Sin corrección de acidez",
  continuar: "Continuación autorizada",
  retenida: "Retenida para evaluación",
};

export function faltantesChecksCierre(f: FichaDosificacion): string[] {
  const c = cierreDe(f);
  if (c.confirmacion) return [];
  const sin = CHECKS_CIERRE.filter((x) => !c.checks[x.id]);
  return sin.length ? [`checks (${sin.map((x) => x.texto).join("; ")})`] : [];
}

/** Producción confirma la condición final de equipos, tanque y materiales. */
export function confirmarChecksCierre(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  if (!rolPermite(por, ACCIONES.cierreDos)) throw new Error(motivoSinRol(ACCIONES.cierreDos));
  const c = cierreDe(f);
  if (c.confirmacion) throw new Error("La condición final ya está confirmada");
  if (!disposicionCierre(f)) throw new Error("Falta la decisión de Enología (pantalla 13)");
  const falta = faltantesChecksCierre(f);
  if (falta.length) throw new Error(mensaje(falta));
  return { ...f, cierre: { ...c, checks: Object.fromEntries(CHECKS_CIERRE.map((x) => [x.id, true])), confirmacion: { por, fecha: ahora } } };
}

/** Bloqueos del cierre (POE 20: no cerrar con dosis incierta, informe pendiente o incidencia sin resolver). */
export function faltantesCierre(f: FichaDosificacion, incidencias: Incidencia[]): string[] {
  const c = cierreDe(f);
  if (c.firma) return [];
  const r: string[] = [];
  const disp = disposicionCierre(f);
  if (!disp) r.push("Falta la decisión de Enología (pantalla 13)");
  if (!rutaSinCorreccion(f)) {
    if (!conciliacionVigente(f)) r.push("Dosis incierta o sin conciliar (pantalla 11)");
    if (!posteriorDe(f).decision && comparacionPosterior(f).global === "pendiente") r.push("Informe posterior pendiente (pantalla 13)");
  }
  const abiertas = incidenciasAbiertas(incidencias);
  if (abiertas.length) r.push(`Incidencias abiertas: ${abiertas.map((i) => i.codigo).join(", ")}`);
  if (!c.confirmacion) r.push("Producción confirma la condición final (checks)");
  return r;
}

export function cerrarOperacion(f: FichaDosificacion, d: { siguienteEtapa: string; motivo: string; firma: FirmaRol }, incidencias: Incidencia[]): FichaDosificacion {
  const c = cierreDe(f);
  if (c.firma) throw new Error("La operación ya está cerrada");
  const falta = faltantesCierre(f, incidencias);
  if (falta.length) throw new Error(falta[0]);
  if (!d.siguienteEtapa.trim()) throw new Error("Indique la siguiente etapa");
  if (!d.firma.nombre.trim() || d.firma.rol !== "Enología") throw new Error("El cierre lo firma Enología");
  return { ...f, cierre: { ...c, firma: { disposicion: disposicionCierre(f)!, siguienteEtapa: d.siguienteEtapa.trim(), motivo: d.motivo.trim(), firma: d.firma } } };
}

export function estaCerrada(f: FichaDosificacion): boolean {
  return !!cierreDe(f).firma;
}

// ─────────────────────────────────────────
// Historial de adiciones del tanque
// ─────────────────────────────────────────
export interface AdicionTanque {
  operacionId: string;
  codigo: string;
  /** Fin de la incorporación (hora real). */
  fecha: FechaHora;
  producto: string;
  lote: string;
  dosisGL: number | null;
  /** g conciliados; null = pendiente de conciliación. */
  gramos: number | null;
}

/** La adición de una operación (existe desde la incorporación confirmada). */
export function adicionDe(f: FichaDosificacion): AdicionTanque | null {
  const fin = incorporacionDe(f).fin;
  if (!fin) return null;
  return {
    operacionId: f.id,
    codigo: f.codigo,
    fecha: fin.hora,
    producto: f.parametros.perfil?.valores.corrector ?? "",
    lote: f.orden.loteProducto,
    dosisGL: f.seleccion?.dosisGL ?? null,
    gramos: gramosIncorporados(f),
  };
}

/** Incorporadas (con registro) y órdenes autorizadas sin incorporar (posible duplicación). */
export function historialAdiciones(tanqueId: string, todas: FichaDosificacion[], exceptoId?: string): { incorporadas: AdicionTanque[]; sinIncorporar: FichaDosificacion[] } {
  const del = todas.filter((f) => f.id !== exceptoId && f.identificacion.tanqueId === tanqueId);
  const incorporadas = del
    .map(adicionDe)
    .filter((a): a is AdicionTanque => !!a)
    .sort((a, b) => (aMinutos(a.fecha) ?? 0) - (aMinutos(b.fecha) ?? 0));
  const sinIncorporar = del.filter((f) => f.orden.autorizacion && !incorporacionDe(f).fin && !estaCerrada(f));
  return { incorporadas, sinIncorporar };
}

const SIN_HISTORIAL = { incorporadas: [] as AdicionTanque[], sinIncorporar: [] as FichaDosificacion[] };

/**
 * Pantallas 1, 5 y 9: adiciones de OTRAS operaciones del tanque incorporadas antes de abrir esta
 * (las posteriores no son «anteriores»), y órdenes autorizadas sin incorporar (posible duplicación).
 */
export function adicionesAnterioresA(f: FichaDosificacion, todas: FichaDosificacion[]): { incorporadas: AdicionTanque[]; sinIncorporar: FichaDosificacion[] } {
  const tanqueId = f.identificacion.tanqueId;
  if (!tanqueId) return SIN_HISTORIAL;
  const h = historialAdiciones(tanqueId, todas, f.id);
  const apertura = f.creadoEn ? aMinutos(deISO(f.creadoEn) ?? "") : null;
  return { ...h, incorporadas: apertura === null ? h.incorporadas : h.incorporadas.filter((a) => (aMinutos(a.fecha) ?? 0) <= apertura) };
}

/** Pantalla 14 e informe: todas las adiciones incorporadas del tanque, incluida la de esta operación (versión en pantalla). */
export function historialDelTanque(f: FichaDosificacion, todas: FichaDosificacion[]): { incorporadas: AdicionTanque[]; sinIncorporar: FichaDosificacion[] } {
  const tanqueId = f.identificacion.tanqueId;
  if (!tanqueId) return SIN_HISTORIAL;
  const lista = todas.some((x) => x.id === f.id) ? todas.map((x) => (x.id === f.id ? f : x)) : [...todas, f];
  const h = historialAdiciones(tanqueId, lista);
  return { ...h, sinIncorporar: h.sinIncorporar.filter((x) => x.id !== f.id) };
}

// ─────────────────────────────────────────
// Correcciones («Editar información»)
// ─────────────────────────────────────────
export type CampoDos = "pesoAcido" | "mostoKg" | "inicioIncorporacion" | "finIncorporacion" | "inicioMezcla" | "finMezcla";

export const CAMPOS_DOS: Record<CampoDos, { etiqueta: string; tipo: "numero" | "fechaHora"; unidad?: string }> = {
  pesoAcido: { etiqueta: "Peso real del ácido", tipo: "numero", unidad: "g" },
  mostoKg: { etiqueta: "Peso real de mosto de preparación", tipo: "numero", unidad: "kg" },
  inicioIncorporacion: { etiqueta: "Inicio de la incorporación", tipo: "fechaHora" },
  finIncorporacion: { etiqueta: "Fin de la incorporación", tipo: "fechaHora" },
  inicioMezcla: { etiqueta: "Inicio de la mezcla (último ciclo)", tipo: "fechaHora" },
  finMezcla: { etiqueta: "Fin de la mezcla (último ciclo)", tipo: "fechaHora" },
};

/** Ruta del dato en la ficha (null si aún no existe). */
export function rutaCampo(f: FichaDosificacion, campo: CampoDos): string[] | null {
  const pz = pesajeDe(f);
  const inc = incorporacionDe(f);
  const k = ciclos(f).length - 1;
  switch (campo) {
    case "pesoAcido":
      return pz.pesajes.length ? ["pesaje", "pesajes", String(pz.pesajes.length - 1), "gramos"] : null;
    case "mostoKg":
      return pz.lista ? ["pesaje", "mostoKg"] : null;
    case "inicioIncorporacion":
      return inc.inicio ? ["incorporacion", "inicio", "hora"] : null;
    case "finIncorporacion":
      return inc.fin ? ["incorporacion", "fin", "hora"] : null;
    case "inicioMezcla":
      return k >= 0 ? ["mezcla", "ciclos", String(k), "inicio", "hora"] : null;
    case "finMezcla":
      return k >= 0 && ciclos(f)[k].fin ? ["mezcla", "ciclos", String(k), "fin", "hora"] : null;
  }
}

/** Campos corregibles de esta operación (los que ya tienen dato). */
export function camposCorregibles(f: FichaDosificacion): CampoDos[] {
  return (Object.keys(CAMPOS_DOS) as CampoDos[]).filter((c) => rutaCampo(f, c));
}

export function valorCampo(f: FichaDosificacion, campo: CampoDos): string {
  const pz = pesajeDe(f);
  const inc = incorporacionDe(f);
  const c = cicloActual(f);
  switch (campo) {
    case "pesoAcido":
      return pesajeVigente(f)?.gramos ?? "";
    case "mostoKg":
      return pz.mostoKg;
    case "inicioIncorporacion":
      return inc.inicio?.hora ?? "";
    case "finIncorporacion":
      return inc.fin?.hora ?? "";
    case "inicioMezcla":
      return c?.inicio.hora ?? "";
    case "finMezcla":
      return c?.fin?.hora ?? "";
  }
}

/** El valor nuevo debe ser válido y mantener el orden de las horas. */
export function validarCorreccionDos(f: FichaDosificacion, campo: CampoDos, valor: string): string | null {
  const def = CAMPOS_DOS[campo];
  if (def.tipo === "numero") return validarNumero(valor, { min: 0, minExclusivo: true, max: 1000000 }).valor === null ? `${def.etiqueta}: número mayor que cero` : null;
  const h = aMinutos(valor);
  if (h === null) return "Fecha y hora válidas";
  const inc = incorporacionDe(f);
  const c = cicloActual(f);
  const m = (x: FechaHora | undefined | null) => (x ? aMinutos(x) : null);
  const antes = (a: number | null, b: number | null) => a !== null && b !== null && a > b;
  if (campo === "inicioIncorporacion" && (antes(h, m(inc.fin?.hora)) || antes(h, m(inc.interrupciones[0]?.hora)))) return "El inicio debe ser anterior a las interrupciones y al fin";
  if (campo === "finIncorporacion" && antes(m(inc.inicio?.hora), h)) return "El fin debe ser posterior al inicio";
  if (campo === "finIncorporacion" && antes(h, m(ciclos(f)[0]?.inicio.hora))) return "El fin debe ser anterior al inicio de la mezcla";
  if (campo === "inicioMezcla" && (antes(h, m(c?.fin?.hora)) || antes(m(inc.fin?.hora), h))) return "El inicio de la mezcla debe quedar entre el fin de la incorporación y el fin de la mezcla";
  if (campo === "finMezcla" && antes(m(c?.inicio.hora), h)) return "El fin de la mezcla debe ser posterior a su inicio";
  return null;
}

/**
 * «Editar información»: aplica la corrección con motivo (el valor anterior
 * se conserva), recalcula lo que depende del dato y, si la operación
 * estaba cerrada, anula el cierre y pide una firma nueva de Enología.
 */
export function enmendarDosificacion(f: FichaDosificacion, campo: CampoDos, valor: string, datos: { motivo: string; evidencia?: string[] }, por: FirmaHecho, ahora: string): FichaDosificacion {
  if (!rolPermite(por, ACCIONES.enmendarDos)) throw new Error(motivoSinRol(ACCIONES.enmendarDos));
  const ruta = rutaCampo(f, campo);
  if (!ruta) throw new Error("Ese dato aún no está registrado");
  const err = validarCorreccionDos(f, campo, valor);
  if (err) throw new Error(err);
  const def = CAMPOS_DOS[campo];
  const texto = (v: unknown) => {
    const s = String(v ?? "");
    if (!s) return "—";
    return def.tipo === "fechaHora" ? textoFechaHora(s) : `${s} ${def.unidad ?? ""}`.trim();
  };
  return aplicarEnmienda(f, { ruta, campo: def.etiqueta, valor: valor.trim(), texto }, datos, por, ahora, (x) => recalcular(x, def.etiqueta, ahora));
}

function recalcular(f: FichaDosificacion, campo: string, ahora: string): FichaDosificacion {
  let x = f;
  // Conciliación automática: sigue al peso real revisado (la de Enología se concilia de nuevo).
  const inc = incorporacionDe(x);
  const p = pesajeVigente(x);
  if (inc.conciliacion?.automatica && p && inc.conciliacion.pesoBase !== p.gramos) {
    x = { ...x, incorporacion: { ...inc, conciliacion: { ...inc.conciliacion, gramos: p.gramos, pesoBase: p.gramos } } };
  }
  const c = cierreDe(x);
  if (c.firma) {
    x = { ...x, cierre: { ...c, firma: null, confirmacion: c.confirmacion, anulados: [...c.anulados, { ...c.firma, anuladoPor: `Corrección de «${campo}»`, fechaAnulacion: ahora }] } };
  }
  return x;
}

// ─────────────────────────────────────────
// Resumen final y línea de tiempo
// ─────────────────────────────────────────
const g0 = (x: number | null) => (x === null ? null : `${formatear(x, 3, 0)} g`);

export interface ResumenFinal {
  antes: { ph: string; at: string } | null;
  despues: { ph: string; at: string } | null;
  dosisGL: number | null;
  autorizadoG: string;
  registradoG: string;
  conciliadoG: string;
  producto: string;
  lote: string;
}

/** Valores del resumen; «No aplica» o «Pendiente» en lugar de ceros. */
export function resumenFinal(f: FichaDosificacion): ResumenFinal {
  const sin = rutaSinCorreccion(f);
  const na = "No aplica";
  const pend = "Pendiente";
  const t = muestraTrabajo(f);
  const post = analisisVigentes(vistaPosterior(f)).filter((a) => a.resultado === "valido");
  const despues = post.length
    ? {
        ph: post.map((a) => a.ph).join(" · "),
        at: post.map((a) => a.at).join(" · "),
      }
    : null;
  const c = calculoOrden(f);
  const p = pesajeVigente(f);
  return {
    antes: t ? { ph: t.ph, at: t.at } : null,
    despues,
    dosisGL: sin ? null : c.dosisGL,
    autorizadoG: sin ? na : autorizacionVigente(f) ? g0(c.gramos) ?? pend : pend,
    registradoG: sin ? na : p ? textoGramos(p.gramos) : pend,
    conciliadoG: sin ? na : g0(gramosIncorporados(f)) ?? (incorporacionDe(f).fin ? "Pendiente de conciliación" : pend),
    producto: sin ? na : f.parametros.perfil?.valores.corrector || pend,
    lote: sin ? na : f.orden.loteProducto || pend,
  };
}

export interface EventoOperacion {
  /** ISO o FechaHora local (se ordena por minutos). */
  fecha: string;
  texto: string;
  por: string;
}

function deISO(iso: string): FechaHora | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** «Ver historial»: firmas, hechos, correcciones e incidencias en orden. */
export function lineaDeTiempo(f: FichaDosificacion, incidencias: Incidencia[]): EventoOperacion[] {
  const ev: EventoOperacion[] = [];
  const add = (fecha: string | null | undefined, texto: string, por: string) => fecha && ev.push({ fecha: fecha.length > 16 ? deISO(fecha) ?? fecha : fecha, texto, por });
  add(f.creadoEn, "Operación abierta (pantalla 1)", f.identificacion.registradoPor.nombre);
  for (const m of f.muestreo.muestras) add(m.fecha, `Toma ${m.codigo} (${m.punto})`, m.responsable);
  for (const e of f.muestreo.entregas) add(e.fecha, "Muestras entregadas a Laboratorio", e.por.nombre);
  for (const a of f.analisis) add(a.registro.fecha, `Análisis ${a.muestra}: pH ${a.ph}, AT ${a.at} g/L`, a.registro.por.nombre);
  for (const d of f.decisiones) add(d.firma.fecha, `Decisión: ${d.sugerencia} → ${d.tipo === "sin_correccion" ? "Sin corrección de acidez" : d.tipo}`, d.firma.nombre);
  if (f.solucion?.preparada) add(f.solucion.preparada.fecha, `Solución ${f.solucion.identificacion} preparada`, f.solucion.preparada.por.nombre);
  if (f.ensayo?.finalizado) add(f.ensayo.finalizado.fecha, `Ensayo finalizado: ${f.ensayo.motivoFin}`, f.ensayo.finalizado.por.nombre);
  if (f.seleccion) add(f.seleccion.firma.fecha, `Dosis seleccionada ${formatear(f.seleccion.dosisGL, 2, 2)} g/L`, f.seleccion.firma.nombre);
  if (f.orden.envio) add(f.orden.envio.fecha, "Orden enviada a revisión", f.orden.envio.por.nombre);
  if (f.orden.revision) add(f.orden.revision.firma.fecha, "Cálculo revisado (Calidad)", f.orden.revision.firma.nombre);
  if (f.orden.autorizacion) add(f.orden.autorizacion.firma.fecha, "Orden autorizada (Enología)", f.orden.autorizacion.firma.nombre);
  const pz = pesajeDe(f);
  for (const p of pz.pesajes) {
    add(p.hora, `Pesaje del ácido: ${textoGramos(p.gramos)} (${p.balanza})`, p.por.nombre);
    if (p.revision) add(p.revision.fecha, "Pesaje revisado", p.revision.por.nombre);
  }
  if (pz.densidad) add(pz.densidad.fecha, `Densidad medida: ${pz.densidad.valor} kg/L`, pz.densidad.por.nombre);
  if (pz.lista) add(pz.lista.fecha, `Preparación lista (${pz.mostoKg} kg de mosto, ${pz.recipiente})`, pz.lista.por.nombre);
  const inc = incorporacionDe(f);
  if (inc.verificacion) {
    add(inc.verificacion.operario.fecha, "Verificación de tanque, orden y rótulo (operario)", inc.verificacion.operario.por.nombre);
    if (inc.verificacion.revisor) add(inc.verificacion.revisor.fecha, "Verificación confirmada (revisor)", inc.verificacion.revisor.por.nombre);
  }
  if (inc.inicio) add(inc.inicio.hora, "Inicio de la incorporación", inc.inicio.por.nombre);
  for (const i of inc.interrupciones) {
    add(i.hora, `Interrupción: ${i.motivo}${i.incierta ? " (cantidad incierta)" : ""}`, i.por.nombre);
    if (i.reanudacion) add(i.reanudacion.hora, "Incorporación reanudada", i.reanudacion.por.nombre);
  }
  if (inc.fin) add(inc.fin.hora, "Incorporación finalizada", inc.fin.por.nombre);
  if (inc.conciliacion?.firma) add(inc.conciliacion.firma.fecha, `Conciliación: ${textoGramos(inc.conciliacion.gramos)} de ácido`, inc.conciliacion.firma.nombre);
  for (const c of ciclos(f)) {
    add(c.inicio.hora, `Inicio de mezcla (${c.equipo})`, c.inicio.por.nombre);
    if (c.fin) add(c.fin.hora, `Fin de mezcla${c.falla ? ` con falla: ${c.descripcionFalla}` : ""}`, c.fin.por.nombre);
    if (c.instruccion) add(c.instruccion.firma.fecha, `Instrucción de mezcla adicional: ${c.instruccion.texto}`, c.instruccion.firma.nombre);
  }
  const post = posteriorDe(f);
  for (const m of post.muestreo?.muestras ?? []) add(m.fecha, `Toma posterior ${m.codigo} (${m.punto})`, m.responsable);
  for (const a of post.analisis) add(a.registro.fecha, `Análisis posterior ${a.muestra}: pH ${a.ph}, AT ${a.at} g/L`, a.registro.por.nombre);
  if (post.evaluacionSolicitada) add(post.evaluacionSolicitada.fecha, "Evaluación solicitada (resultado fuera de objetivo)", post.evaluacionSolicitada.por.nombre);
  if (post.decision) add(post.decision.firma.fecha, NOMBRE_CONTINUACION[post.decision.tipo], post.decision.firma.nombre);
  const ci = cierreDe(f);
  for (const a of ci.anulados) {
    add(a.firma.fecha, `Cierre firmado (${NOMBRE_DISPOSICION[a.disposicion]})`, a.firma.nombre);
    add(a.fechaAnulacion, `Cierre anulado: ${a.anuladoPor}`, "");
  }
  if (ci.confirmacion) add(ci.confirmacion.fecha, "Condición final confirmada (Producción)", ci.confirmacion.por.nombre);
  if (ci.firma) add(ci.firma.firma.fecha, `Operación cerrada: ${NOMBRE_DISPOSICION[ci.firma.disposicion]} · siguiente etapa: ${ci.firma.siguienteEtapa}`, ci.firma.firma.nombre);
  for (const e of f.enmiendas ?? []) add(e.fecha, `Corrección de «${e.campo}»: ${e.anterior} → ${e.nuevo} (${e.motivo})`, e.por.nombre);
  for (const i of incidencias) add(i.creadoEn, `Incidencia ${i.codigo}: ${i.hallazgo.tipo}`, i.registradoPor.nombre);
  return ev.sort((a, b) => (aMinutos(a.fecha) ?? 0) - (aMinutos(b.fecha) ?? 0));
}
