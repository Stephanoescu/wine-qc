// ============================================================
// Tiempo de maceración (funciones puras). Los hechos se guardan con
// fecha y hora completas de la bodega («AAAA-MM-DDTHH:MM», hora local),
// así el cálculo cruza la medianoche sin errores. La duración se cuenta
// desde el primer contacto real (no desde que se abrió la ficha ni desde
// que terminó la carga) y no se pausa por relevos ni averías. Sin
// evidencia de inicio o fin, la duración es «no acreditada», nunca cero.
// ============================================================
import { avisoPrevio, minutosDe } from "./perfil";

/** «AAAA-MM-DDTHH:MM» (hora local de la bodega). Vacío = sin dato. */
export type FechaHora = string;

const PATRON = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Minutos desde una época fija (sin zona horaria: Perú no tiene horario de verano). */
export function aMinutos(fh: FechaHora): number | null {
  const m = PATRON.exec(fh ?? "");
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return Number.isNaN(t) ? null : t / 60000;
}

export function deMinutos(n: number): FechaHora {
  const d = new Date(n * 60000);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export function sumarMinutos(fh: FechaHora, n: number): FechaHora {
  const m = aMinutos(fh);
  return m === null ? "" : deMinutos(m + n);
}

/** Fecha y hora local del dispositivo (hora de la bodega). */
export function ahoraLocal(d = new Date()): FechaHora {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** ISO (UTC) de una fecha y hora local, para ordenar registros (p. ej. movimientos). */
export function aISO(fh: FechaHora): string {
  const m = PATRON.exec(fh);
  if (!m) return "";
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).toISOString();
}

/** «27/11/2026 08:00» */
export function textoFechaHora(fh: FechaHora): string {
  const m = PATRON.exec(fh ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : "—";
}

/** «14:00» o, si cae en otra fecha que `referencia`, «28/11 04:10». */
export function textoHora(fh: FechaHora, referencia?: FechaHora): string {
  const m = PATRON.exec(fh ?? "");
  if (!m) return "—";
  const mismoDia = referencia && fh.slice(0, 10) === referencia.slice(0, 10);
  return referencia && !mismoDia ? `${m[3]}/${m[2]} ${m[4]}:${m[5]}` : `${m[4]}:${m[5]}`;
}

/** «6 h 10 min», «05 h 15 min» con `relleno`. */
export function textoMinutos(n: number | null, relleno = false): string {
  if (n === null) return "—";
  const s = n < 0 ? "−" : "";
  const a = Math.abs(Math.round(n));
  const h = Math.floor(a / 60);
  const m = a % 60;
  if (relleno) return `${s}${String(h).padStart(2, "0")} h ${String(m).padStart(2, "0")} min`;
  return `${s}${h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`}`;
}

export interface Horario {
  inicio: FechaHora;
  finMinimo: FechaHora;
  objetivo: FechaHora;
  maximo: FechaHora;
  /** Objetivo − (margen de preparación + separación prevista). */
  prealerta: FechaHora;
}

/** Horas calculadas desde el inicio real y el perfil (null si faltan datos). */
export function horario(inicio: FechaHora, valores: Record<string, string>): Horario | null {
  const mi = minutosDe(valores, "tiempoMinimo");
  const ob = minutosDe(valores, "tiempoObjetivo");
  const ma = minutosDe(valores, "tiempoMaximo");
  const av = avisoPrevio(valores);
  if (aMinutos(inicio) === null || mi === null || ob === null || ma === null || av === null) return null;
  return {
    inicio,
    finMinimo: sumarMinutos(inicio, mi),
    objetivo: sumarMinutos(inicio, ob),
    maximo: sumarMinutos(inicio, ma),
    prealerta: sumarMinutos(inicio, ob - av),
  };
}

/** Minutos entre dos fechas y horas (null si falta una o el fin es anterior: no se inventa). */
export function minutosEntre(desde: FechaHora, hasta: FechaHora): number | null {
  const a = aMinutos(desde);
  const b = aMinutos(hasta);
  if (a === null || b === null || b < a) return null;
  return b - a;
}

export type EvaluacionTemporal = "dentro" | "antes" | "despues" | "no_acreditada";
export const NOMBRE_EVALUACION_TEMPORAL: Record<EvaluacionTemporal, string> = {
  dentro: "Dentro del intervalo",
  antes: "Antes del mínimo",
  despues: "Después del máximo",
  no_acreditada: "No acreditada",
};

export interface ResultadoTiempo {
  /** Duración real (fin − primer contacto), o null si no está acreditada. */
  minutos: number | null;
  /** Duración real − objetivo. */
  diferencia: number | null;
  evaluacion: EvaluacionTemporal;
  motivo: string;
}

/** Duración real y evaluación temporal frente al perfil (sin redondear). */
export function evaluarTiempo(inicio: FechaHora, fin: FechaHora, valores: Record<string, string>): ResultadoTiempo {
  if (aMinutos(inicio) === null) return { minutos: null, diferencia: null, evaluacion: "no_acreditada", motivo: "Sin evidencia del inicio real" };
  if (aMinutos(fin) === null) return { minutos: null, diferencia: null, evaluacion: "no_acreditada", motivo: "Sin evidencia del fin físico" };
  const d = minutosEntre(inicio, fin);
  if (d === null) return { minutos: null, diferencia: null, evaluacion: "no_acreditada", motivo: "Cronología incoherente: el fin es anterior al inicio" };
  const mi = minutosDe(valores, "tiempoMinimo");
  const ob = minutosDe(valores, "tiempoObjetivo");
  const ma = minutosDe(valores, "tiempoMaximo");
  if (mi === null || ob === null || ma === null) return { minutos: d, diferencia: null, evaluacion: "no_acreditada", motivo: "Sin tiempos aprobados en el perfil" };
  const evaluacion: EvaluacionTemporal = d < mi ? "antes" : d > ma ? "despues" : "dentro";
  return { minutos: d, diferencia: d - ob, evaluacion, motivo: `${d} min frente a ${mi}–${ma} min` };
}
