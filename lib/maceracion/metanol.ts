// ============================================================
// Seguimiento del metanol (pantalla 07, funciones puras). Es un estado
// analítico independiente del cierre operativo y de la disposición:
// el resultado viene del informe de laboratorio (mg/L), queda vacío
// mientras está pendiente y nunca se calcula a partir del tiempo.
// 250 mg/L es solo una referencia del proyecto: la especificación
// vigente la registra Calidad en cada registro.
// ============================================================
import { nuevoId } from "@/lib/recepcion/borrador";
import { validarNumero } from "@/lib/recepcion/validacion";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { aMinutos, type FechaHora } from "./tiempo";
import type { Maceracion, RegistroMetanol } from "./tipos";

export const REFERENCIA_METANOL = "250 mg/L es referencia del proyecto, no límite universal.";

export type DatosMetanol = Omit<RegistroMetanol, "id" | "registro">;

/** Último registro (estado vigente) o null. */
export function ultimoMetanol(m: Pick<Maceracion, "metanol">): RegistroMetanol | null {
  return m.metanol[m.metanol.length - 1] ?? null;
}

/** Muestras de la ficha (la primera vez que aparece cada ID) con su último registro. */
export function muestrasDe(m: Pick<Maceracion, "metanol">): { idMuestra: string; primero: RegistroMetanol; ultimo: RegistroMetanol; registros: number }[] {
  const r = new Map<string, { idMuestra: string; primero: RegistroMetanol; ultimo: RegistroMetanol; registros: number }>();
  for (const x of m.metanol) {
    const k = x.idMuestra.trim().toUpperCase();
    const e = r.get(k);
    r.set(k, e ? { ...e, ultimo: x, registros: e.registros + 1 } : { idMuestra: x.idMuestra, primero: x, ultimo: x, registros: 1 });
  }
  return [...r.values()];
}

/** ME-001, ME-002… (correlativo entre todas las fichas). */
export function siguienteIdMuestra(todas: Pick<Maceracion, "metanol">[]): string {
  const n = Math.max(0, ...todas.flatMap((m) => m.metanol.map((x) => Number(/^ME-(\d+)$/i.exec(x.idMuestra.trim())?.[1] ?? 0)))) + 1;
  return `ME-${String(n).padStart(3, "0")}`;
}

/** ¿El ID ya lo usa otra ficha? */
export function idMuestraEnOtraFicha(id: string, fichaId: string, todas: Pick<Maceracion, "id" | "codigo" | "metanol">[]): string | null {
  const k = id.trim().toUpperCase();
  if (!k) return null;
  const otra = todas.find((m) => m.id !== fichaId && m.metanol.some((x) => x.idMuestra.trim().toUpperCase() === k));
  return otra ? otra.codigo || otra.id : null;
}

const numero = (t: string, o: Parameters<typeof validarNumero>[1]) => (t.trim() ? validarNumero(t, o).valor : null);

export function faltantesMetanol(m: Maceracion, d: DatosMetanol, todas: Pick<Maceracion, "id" | "codigo" | "metanol">[], ahoraLocal: FechaHora): string[] {
  const f: string[] = [];
  if (!m.separacion.registro) f.push("Primero registre el fin físico (pantalla 06): la muestra es de vino terminado");
  if (!d.idMuestra.trim()) f.push("Indique el ID de muestra");
  else {
    const otra = idMuestraEnOtraFicha(d.idMuestra, m.id, todas);
    if (otra) f.push(`El ID de muestra ${d.idMuestra.trim()} ya está en ${otra}: use un código único`);
  }
  if (numero(d.volumenMl, { min: 0, max: 5000, minExclusivo: true }) === null) f.push("Indique el volumen real de muestra (mL)");
  if (!d.tomaConfirmada) f.push("Confirme la toma real y la etiqueta");
  const s = d.muestreo;
  if (!s.punto.trim()) f.push("Indique el tanque o punto de muestreo");
  if (aMinutos(s.fecha) === null) f.push("Indique la fecha y hora del muestreo");
  else if (aMinutos(s.fecha)! > (aMinutos(ahoraLocal) ?? Infinity)) f.push("La fecha del muestreo no puede ser futura");
  else if (aMinutos(m.separacion.fin) !== null && aMinutos(s.fecha)! < aMinutos(m.separacion.fin)!) f.push("El muestreo es anterior al fin físico de la maceración");
  if (!s.muestreador.trim()) f.push("Indique el muestreador");
  if (!s.etiqueta.trim()) f.push("Indique la etiqueta de la muestra");
  const conResultado = d.resultadoMgL.trim() !== "";
  if (d.estado === "pendiente" && conResultado) f.push("Con estado Pendiente el resultado queda vacío (no cero)");
  if (d.estado !== "pendiente") {
    if (!conResultado) f.push("Con estado Validado u Observado, registre el resultado del informe (mg/L)");
    if (!s.entrega.trim() || !s.receptor.trim()) f.push("Indique la entrega y quién recibe la muestra en el laboratorio");
  }
  if (conResultado) {
    if (numero(d.resultadoMgL, { min: 0, max: 100000 }) === null) f.push("Resultado de metanol (mg/L) no válido");
    if (!d.informe.trim() || !d.metodo.trim() || !d.laboratorio.trim() || !d.fechaAnalisis) f.push("Con resultado: informe, método, laboratorio y fecha de análisis");
  }
  if (d.estado === "observado" && !d.observacion.trim()) f.push("Describa la observación del resultado");
  if (d.especificacion.trim() && numero(d.especificacion, { min: 0, max: 100000, minExclusivo: true }) === null) f.push("Especificación no válida");
  return f;
}

/** Agrega un registro (los anteriores y las repeticiones se conservan). */
export function agregarMetanol(m: Maceracion, d: DatosMetanol, todas: Pick<Maceracion, "id" | "codigo" | "metanol">[], por: FirmaHecho, ahoraISO: string, ahoraLocal: FechaHora): Maceracion {
  const f = faltantesMetanol(m, d, todas, ahoraLocal);
  if (f.length) throw new Error(f[0]);
  const r: RegistroMetanol = {
    ...d,
    idMuestra: d.idMuestra.trim(),
    resultadoMgL: d.resultadoMgL.trim(),
    especificacion: d.especificacion.trim(),
    observacion: d.observacion.trim(),
    id: nuevoId(),
    registro: { por, fecha: ahoraISO },
  };
  return { ...m, metanol: [...m.metanol, r] };
}

export type EvaluacionMetanol = "pendiente" | "observado" | "sin_especificacion" | "dentro" | "fuera";

/** Evaluación de un registro frente a la especificación que registró Calidad. */
export function evaluarMetanol(r: Pick<RegistroMetanol, "resultadoMgL" | "especificacion" | "estado"> | null): { tipo: EvaluacionMetanol; texto: string } {
  if (!r) return { tipo: "pendiente", texto: "Pendiente: sin muestra registrada" };
  const v = numero(r.resultadoMgL, { min: 0 });
  if (v === null) return { tipo: "pendiente", texto: "Pendiente: sin resultado (vacío, no cero)" };
  if (r.estado === "observado") return { tipo: "observado", texto: "Observado: resultado en revisión" };
  const e = numero(r.especificacion, { min: 0, minExclusivo: true });
  if (e === null) return { tipo: "sin_especificacion", texto: "Sin especificación vigente de Calidad: no se evalúa" };
  return v <= e ? { tipo: "dentro", texto: "Dentro de especificación" } : { tipo: "fuera", texto: "Fuera de especificación → revisión/retención" };
}
