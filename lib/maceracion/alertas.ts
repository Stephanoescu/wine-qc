// ============================================================
// Alertas de maceración dentro de la app (sub-fase 2c).
// Se calculan siempre desde las horas guardadas (primer contacto,
// perfil y controles), nunca desde que se abrió la pantalla. Cada
// alerta tiene un id fijo (ficha + tipo + hora prevista): no se emite
// dos veces aunque se recargue la página o haya varias pestañas.
// Estados: emitida (hora real y retraso) → vista (quién y cuándo) →
// atendida (quién, cuándo y datos). Se cierran solas cuando el hecho
// que las motivó ya no aplica (control registrado, fin físico…).
// Modelo: requieren la app abierta (no hay servidor que las envíe).
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { crearIncidencia, type FirmaHecho, type Incidencia } from "@/lib/operacion/incidencias";
import { controlesOrdenados, hallazgo, proximoControl } from "./flujo";
import { aISO, aMinutos, horario, textoFechaHora, textoHora, type FechaHora } from "./tiempo";
import type { Maceracion } from "./tipos";

export type TipoAlerta = "prealerta" | "objetivo" | "maximo" | "control";

export const NOMBRE_ALERTA: Record<TipoAlerta, string> = {
  prealerta: "Prealerta de separación",
  objetivo: "Objetivo de fin",
  maximo: "Hora máxima superada",
  control: "Control de temperatura vencido",
};

export const MENSAJE_ALERTA: Record<TipoAlerta, string> = {
  prealerta: "Prepare la separación y confirme la disponibilidad de equipo, receptor y personal.",
  objetivo: "Tiempo objetivo alcanzado: separe según la decisión de Enología.",
  maximo: "Mantenga el conteo y escale a Enología y Calidad.",
  control: "Registre el control de temperatura (pantalla 05) o «No realizado» con su motivo.",
};

/** Mensaje de la guía: prealerta no atendida / equipo ocupado. */
export const MENSAJE_SIN_DISPONIBILIDAD = "Avise a Planta y Enología. Prepare respaldo; el tiempo de contacto sigue transcurriendo.";

export const NOTA_MODELO_ALERTAS = "Modelo: las alertas requieren la app abierta.";

/** Más grave primero (para el banner). */
export const GRAVEDAD: Record<TipoAlerta, number> = { maximo: 4, control: 3, objetivo: 2, prealerta: 1 };

/** Retraso a partir del cual el aviso se considera tardío (el reloj avanza cada 15 s). */
export const MINUTOS_TARDIO = 2;

export interface AtencionAlerta {
  por: FirmaHecho;
  /** ISO */
  fecha: string;
  responsable: string;
  /** Solo prealerta: disponibilidad confirmada (Sí/No). */
  equipo: boolean | null;
  receptor: boolean | null;
  personal: boolean | null;
  nota: string;
  incidenciaId?: string;
}

export interface AlertaMaceracion {
  id: string;
  modulo: "maceracion";
  operacionId: string;
  codigo: string;
  codigoLote: string;
  tanqueId: string;
  tipo: TipoAlerta;
  /** Hora prevista (de la bodega). */
  previsto: FechaHora;
  /** Hora real de emisión y retraso frente a la prevista (min). */
  emitida: { fecha: FechaHora; tardeMin: number };
  vista?: { por: FirmaHecho; fecha: string };
  atendida?: AtencionAlerta;
  /** Cierre automático: el hecho ya no aplica (no equivale a atención). */
  cerrada?: { motivo: string; fecha: string };
  demo?: boolean;
}

export function idAlerta(operacionId: string, tipo: TipoAlerta, previsto: FechaHora): string {
  return `alerta-${operacionId}-${tipo}-${previsto}`;
}

export const esTardia = (a: Pick<AlertaMaceracion, "emitida">) => a.emitida.tardeMin >= MINUTOS_TARDIO;
export const estaPendiente = (a: AlertaMaceracion) => !a.atendida && !a.cerrada;
export const estaSinVer = (a: AlertaMaceracion) => estaPendiente(a) && !a.vista;

/** Texto del estado de una alerta. */
export function textoEstadoAlerta(a: AlertaMaceracion): string {
  if (a.atendida) return "Atendida";
  if (a.cerrada) return a.vista ? "Vista y cerrada sin atención" : "Cerrada sin atención";
  return a.vista ? "Vista, sin atender" : "Emitida, sin ver";
}

/** ¿La ficha está en contacto (se vigila)? */
function enVigilancia(m: Maceracion): boolean {
  return m.estado !== "cancelada" && !!m.inicio.registro && !m.separacion.registro && aMinutos(m.inicio.primerContacto) !== null;
}

/** Alertas que corresponden a la ficha con sus datos actuales (vencidas o no). */
export function alertasProgramadas(m: Maceracion): { tipo: TipoAlerta; previsto: FechaHora }[] {
  if (!enVigilancia(m)) return [];
  const r: { tipo: TipoAlerta; previsto: FechaHora }[] = [];
  const h = horario(m.inicio.primerContacto, m.parametros.perfil?.valores ?? {});
  if (h) r.push({ tipo: "prealerta", previsto: h.prealerta }, { tipo: "objetivo", previsto: h.objetivo }, { tipo: "maximo", previsto: h.maximo });
  const c = proximoControl(m);
  if (c) r.push({ tipo: "control", previsto: c });
  return r;
}

/** ¿Ya venció? El control vence pasado su minuto; las demás, al llegar la hora. */
function vencida(tipo: TipoAlerta, previsto: FechaHora, ahora: number): boolean {
  const p = aMinutos(previsto);
  if (p === null) return false;
  return tipo === "control" ? ahora > p : ahora >= p;
}

function motivoCierre(m: Maceracion, a: AlertaMaceracion): string {
  if (m.estado === "cancelada") return "Ficha cancelada";
  if (m.separacion.registro) return `Fin físico registrado (${textoFechaHora(m.separacion.fin)})`;
  if (a.tipo === "control") {
    const c = controlesOrdenados(m).find((x) => !x.recontrolDe && (aMinutos(x.real) ?? 0) >= (aMinutos(a.previsto) ?? 0));
    if (c) return c.tipo === "no_realizado" ? `Control registrado como no realizado (${textoHora(c.real)})` : `Control registrado a las ${textoHora(c.real)}`;
    return "Control registrado";
  }
  return "Horario recalculado por una corrección";
}

/**
 * Pone al día las alertas: emite las vencidas que faltan (una sola vez) y
 * cierra las pendientes que ya no aplican. Devuelve la lista completa y las nuevas.
 */
export function reconciliarAlertas(
  fichas: Maceracion[],
  alertas: AlertaMaceracion[],
  ahoraLocal: FechaHora,
  ahoraISO: string,
): { alertas: AlertaMaceracion[]; nuevas: AlertaMaceracion[]; cambio: boolean } {
  const ahora = aMinutos(ahoraLocal);
  if (ahora === null) return { alertas, nuevas: [], cambio: false };
  const porId = new Map(alertas.map((a) => [a.id, a]));
  const nuevas: AlertaMaceracion[] = [];
  let cambio = false;
  for (const m of fichas) {
    const prog = alertasProgramadas(m);
    const vigentes = new Set(prog.map((p) => idAlerta(m.id, p.tipo, p.previsto)));
    for (const p of prog) {
      const id = idAlerta(m.id, p.tipo, p.previsto);
      if (porId.has(id) || !vencida(p.tipo, p.previsto, ahora)) continue;
      const a: AlertaMaceracion = {
        id,
        modulo: "maceracion",
        operacionId: m.id,
        codigo: m.codigo,
        codigoLote: m.identificacion.codigoLote,
        tanqueId: m.identificacion.tanqueId,
        tipo: p.tipo,
        previsto: p.previsto,
        emitida: { fecha: ahoraLocal, tardeMin: Math.max(0, ahora - (aMinutos(p.previsto) ?? ahora)) },
        ...(m.demo ? { demo: true } : {}),
      };
      porId.set(id, a);
      nuevas.push(a);
      cambio = true;
    }
    for (const a of porId.values()) {
      if (a.operacionId !== m.id || !estaPendiente(a) || vigentes.has(a.id)) continue;
      porId.set(a.id, { ...a, cerrada: { motivo: motivoCierre(m, a), fecha: ahoraISO } });
      cambio = true;
    }
  }
  // La ficha ya no existe (p. ej. se quitaron los datos DEMO): no queda pendiente.
  const ids = new Set(fichas.map((m) => m.id));
  for (const a of porId.values()) {
    if (ids.has(a.operacionId) || !estaPendiente(a)) continue;
    porId.set(a.id, { ...a, cerrada: { motivo: "Ficha no encontrada", fecha: ahoraISO } });
    cambio = true;
  }
  return { alertas: [...porId.values()], nuevas, cambio };
}

export function marcarVista(a: AlertaMaceracion, por: FirmaHecho, ahoraISO: string): AlertaMaceracion {
  return a.vista ? a : { ...a, vista: { por, fecha: ahoraISO } };
}

export interface DatosAtencion {
  responsable: string;
  equipo: boolean | null;
  receptor: boolean | null;
  personal: boolean | null;
  nota: string;
}

export function faltantesAtencion(a: AlertaMaceracion, d: DatosAtencion): string[] {
  const f: string[] = [];
  if (a.atendida) f.push("La alerta ya fue atendida");
  if (!d.responsable.trim()) f.push("Indique el responsable");
  if (a.tipo === "prealerta") {
    if (d.equipo === null) f.push("Indique si el equipo de separación está disponible");
    if (d.receptor === null) f.push("Indique si el receptor está disponible");
    if (d.personal === null) f.push("Indique si el personal está disponible");
  }
  if (a.tipo === "maximo" && !d.nota.trim()) f.push("Indique a quién se escaló y qué se decidió");
  return f;
}

export const sinDisponibilidad = (d: Pick<DatosAtencion, "equipo" | "receptor" | "personal">) => d.equipo === false || d.receptor === false || d.personal === false;

/**
 * «Atender»: guarda quién, cuándo y los datos. Una prealerta con algún No
 * crea la incidencia «Alarma» (el reloj sigue contando).
 */
export function atenderAlerta(
  a: AlertaMaceracion,
  d: DatosAtencion,
  m: Maceracion,
  ctx: { por: FirmaHecho; ahoraISO: string; incidencias: Incidencia[] },
): { alerta: AlertaMaceracion; incidencia: Incidencia | null } {
  const f = faltantesAtencion(a, d);
  if (f.length) throw new Error(f[0]);
  let incidencia: Incidencia | null = null;
  if (a.tipo === "prealerta" && sinDisponibilidad(d)) {
    const no = [d.equipo === false && "equipo", d.receptor === false && "receptor", d.personal === false && "personal"].filter(Boolean).join(", ");
    const h = hallazgo(
      5,
      "Alarma",
      `Prealerta ${textoHora(a.previsto)} atendida sin disponibilidad (${no}). Responsable: ${d.responsable.trim()}.${d.nota.trim() ? ` ${d.nota.trim()}` : ""}`,
      MENSAJE_SIN_DISPONIBILIDAD,
    );
    const r = crearIncidencia({ modulo: "maceracion", operacionId: m.id, hallazgo: h, fechaHecho: ctx.ahoraISO }, ctx.por, ctx.incidencias, ctx.ahoraISO);
    if (!r.ok) throw new Error(r.error);
    incidencia = m.demo ? { ...r.incidencia, demo: true } : r.incidencia;
  }
  const atendida: AtencionAlerta = {
    por: ctx.por,
    fecha: ctx.ahoraISO,
    responsable: d.responsable.trim(),
    equipo: a.tipo === "prealerta" ? d.equipo : null,
    receptor: a.tipo === "prealerta" ? d.receptor : null,
    personal: a.tipo === "prealerta" ? d.personal : null,
    nota: d.nota.trim(),
    ...(incidencia ? { incidenciaId: incidencia.id } : {}),
  };
  return { alerta: { ...marcarVista(a, ctx.por, ctx.ahoraISO), atendida }, incidencia };
}

/** Alertas pendientes y su texto, para el relevo. */
export function textoPendientesRelevo(alertas: AlertaMaceracion[], incidencias: Incidencia[]): string {
  const partes = [
    ...alertas.filter(estaPendiente).map((a) => `Alerta ${NOMBRE_ALERTA[a.tipo].toLowerCase()} (${textoHora(a.previsto)}) sin atender`),
    ...incidencias.filter((i) => i.estado !== "cerrada").map((i) => `Incidencia ${i.codigo} (${i.hallazgo.tipo}) abierta`),
  ];
  return partes.join("; ");
}

/** Fecha ISO de la hora de emisión (para ordenar y exportar). */
export const emitidaISO = (a: AlertaMaceracion) => aISO(a.emitida.fecha);

// ─────────────────────────────────────────
// Almacén (navegador) y aviso de cambios
// ─────────────────────────────────────────
export const CLAVE_ALERTAS = "wine_qc_alertas";
export const EVENTO_ALERTAS = "wine_qc_alertas_cambio";

export function getAlertas(): AlertaMaceracion[] {
  return leerLista(CLAVE_ALERTAS, tieneId) as AlertaMaceracion[];
}

export function alertasDe(operacionId: string, todas: AlertaMaceracion[] = getAlertas()): AlertaMaceracion[] {
  return todas.filter((a) => a.operacionId === operacionId).sort((a, b) => a.previsto.localeCompare(b.previsto) || GRAVEDAD[a.tipo] - GRAVEDAD[b.tipo]);
}

function avisar() {
  try {
    window.dispatchEvent(new Event(EVENTO_ALERTAS));
  } catch {
    // fuera del navegador (pruebas)
  }
}

export function reemplazarAlertas(l: AlertaMaceracion[]): Resultado {
  const r = escribirLista(CLAVE_ALERTAS, l);
  if (r.ok) avisar();
  return r;
}

/** Agrega o reemplaza alertas por id. */
export function guardarAlertas(cambios: AlertaMaceracion[]): Resultado {
  if (!cambios.length) return { ok: true };
  const ids = new Set(cambios.map((a) => a.id));
  return reemplazarAlertas([...getAlertas().filter((a) => !ids.has(a.id)), ...cambios]);
}
