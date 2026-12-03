// ============================================================
// Pantallas 10, 11 y 12 de Dosificación (funciones puras):
// - Pesaje del ácido con tolerancia del perfil y revisión por otra
//   persona; mosto de preparación (10 kg/kg solo si el perfil y la
//   orden lo autorizan) y litros solo con densidad medida.
// - Incorporación única: verificación de operario y revisor, inicio,
//   interrupciones (g de ácido o kg de preparación, nunca mezclados),
//   fin idempotente y conciliación (automática sin interrupciones;
//   con interrupciones la registra Enología).
// - Mezcla por ciclos: una falla deja el lote pendiente de evaluación y
//   un ciclo adicional requiere la instrucción de Enología.
// Un vacío nunca es cero; la app nunca propone repetir la preparación.
// ============================================================
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import type { RolUsuario } from "@/lib/config/roles";
import { aMinutos, sumarMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { nuevoId } from "@/lib/recepcion/borrador";
import { formatear, redondear, validarNumero } from "@/lib/recepcion/validacion";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { aKg, litrosDeMosto, mostoPreparacionKg } from "./calculo";
import { faltantesGrupo, mensaje, rolPermite } from "./muestreo";
import { valorPerfil } from "./perfil";
import { autorizacionVigente, calculoOrden } from "./reglas";
import { CHECKS_INCORPORACION, CHECKS_PESAJE, CHECKS_PREPARACION_CORRECTOR } from "./textos";
import type { CicloMezcla, FichaDosificacion, InterrupcionDos, PesajeAcido, UnidadInterrupcion } from "./tipos";
import { INCORPORACION_VACIA, PESAJE_VACIO } from "./vacios";

const num = (t: string | undefined, o: Parameters<typeof validarNumero>[1] = {}) => validarNumero(t ?? "", o).valor;
const g0 = (x: number) => formatear(x, 3, 0);

function exigirRol(por: FirmaHecho, permitidos: readonly RolUsuario[]) {
  if (!rolPermite(por, permitidos)) throw new Error(motivoSinRol(permitidos));
}

/** Identidad de quien registra (usuario de demostración o, si no hay, el nombre). */
function idDe(x: FirmaHecho): string {
  const id = x.usuarioId ?? (x as { id?: string }).id;
  return id ? `u:${id}` : `n:${x.nombre.trim().toLowerCase()}`;
}

/** ¿Es la misma persona? (para exigir un revisor distinto) */
export function mismaPersona(a: FirmaHecho, b: FirmaHecho): boolean {
  return idDe(a) === idDe(b);
}

const sinChecks = (lista: readonly { id: string; texto: string }[], checks: Record<string, boolean>) => lista.filter((c) => !checks[c.id]);

// ─────────────────────────────────────────
// Pantalla 10 · Pesaje
// ─────────────────────────────────────────
export function pesajeDe(f: FichaDosificacion) {
  return f.pesaje ?? PESAJE_VACIO;
}

/** Pesaje vigente: el último (los anteriores se conservan). */
export function pesajeVigente(f: FichaDosificacion): PesajeAcido | null {
  const l = pesajeDe(f).pesajes;
  return l[l.length - 1] ?? null;
}

export type EstadoTolerancia = "dentro" | "fuera" | "sin_tolerancia" | "sin_dato";
export const NOMBRE_TOLERANCIA: Record<EstadoTolerancia, string> = {
  dentro: "Dentro de la tolerancia",
  fuera: "Fuera de la tolerancia",
  sin_tolerancia: "Sin tolerancia aprobada",
  sin_dato: "Sin dato",
};

export interface EvaluacionPesaje {
  autorizadoG: number | null;
  realG: number | null;
  /** real − autorizado (g). */
  diferenciaG: number | null;
  toleranciaG: number | null;
  estado: EstadoTolerancia;
}

/** Diferencia frente a la cantidad autorizada y comparación con la tolerancia del perfil. */
export function evaluarPesaje(f: FichaDosificacion, gramos: string): EvaluacionPesaje {
  const autorizadoG = calculoOrden(f).gramos;
  const realG = num(gramos, { min: 0, minExclusivo: true });
  const toleranciaG = valorPerfil(f.parametros.perfil?.valores ?? {}, "toleranciaPesaje");
  if (realG === null || autorizadoG === null) return { autorizadoG, realG, diferenciaG: null, toleranciaG, estado: "sin_dato" };
  const diferenciaG = redondear(realG - autorizadoG, 3);
  if (toleranciaG === null) return { autorizadoG, realG, diferenciaG, toleranciaG, estado: "sin_tolerancia" };
  return { autorizadoG, realG, diferenciaG, toleranciaG, estado: Math.abs(diferenciaG) <= toleranciaG + 1e-9 ? "dentro" : "fuera" };
}

/** Gramos registrados con el formato de la app («1 127 g», «412,5 g»); el valor guardado no cambia. */
export function textoGramos(t: string | undefined): string {
  const x = num(t);
  return x === null ? `${t ?? ""} g` : `${g0(x)} g`;
}

/** Texto de la diferencia: «+2 g», «−3 g», «0 g». */
export function textoDiferencia(d: number | null): string {
  if (d === null) return "—";
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${g0(Math.abs(d))} g`;
}

export interface DatosPesaje {
  gramos: string;
  balanza: string;
  checks: Record<string, boolean>;
  hora: FechaHora;
}

/** ¿Se puede registrar un pesaje? (el primero, o uno nuevo si el vigente quedó fuera de tolerancia) */
export function bloqueoPesaje(f: FichaDosificacion): string | null {
  if (!autorizacionVigente(f)) return "La orden debe estar autorizada y vigente (pantalla 9)";
  if (pesajeDe(f).lista) return "La preparación ya está lista";
  const mat = faltantesGrupo(f, "pesaje");
  if (mat.length) return `Confirme en la pantalla 2 el grupo de pesaje y mezcla: ${mat.join("; ")}`;
  const v = pesajeVigente(f);
  if (v) {
    const e = evaluarPesaje(f, v.gramos).estado;
    if (e === "sin_tolerancia") return "Sin tolerancia de pesaje aprobada en el perfil: aclare antes de preparar";
    if (e !== "fuera") return "El pesaje ya está registrado";
  }
  return null;
}

export function faltantesPesaje(f: FichaDosificacion, d: DatosPesaje): string[] {
  const b = bloqueoPesaje(f);
  if (b) return [b];
  const r: string[] = [];
  if (num(d.gramos, { min: 0, minExclusivo: true, max: 1000000 }) === null) r.push("peso real del ácido en g (mayor que cero)");
  if (!d.balanza.trim()) r.push("balanza");
  const sin = sinChecks(CHECKS_PESAJE, d.checks);
  if (sin.length) r.push(`checks (${sin.map((c) => c.texto).join("; ")})`);
  if (aMinutos(d.hora) === null) r.push("hora del pesaje");
  return r;
}

export function registrarPesaje(f: FichaDosificacion, d: DatosPesaje, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.pesajeDos);
  const falta = faltantesPesaje(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  const p: PesajeAcido = {
    id: nuevoId(),
    gramos: d.gramos.trim(),
    balanza: d.balanza.trim(),
    checks: Object.fromEntries(CHECKS_PESAJE.map((c) => [c.id, true])),
    hora: d.hora,
    por,
    fecha: ahora,
    revision: null,
  };
  const pz = pesajeDe(f);
  return { ...f, pesaje: { ...pz, pesajes: [...pz.pesajes, p] } };
}

export function faltantesRevisionPesaje(f: FichaDosificacion, por: FirmaHecho): string[] {
  const v = pesajeVigente(f);
  if (!v) return ["Registre el pesaje"];
  if (v.revision) return ["El pesaje ya está revisado"];
  const e = evaluarPesaje(f, v.gramos).estado;
  if (e === "fuera") return ["Pesaje fuera de tolerancia: separe el material, aclare y registre un nuevo pesaje"];
  if (e !== "dentro") return ["Sin tolerancia de pesaje aprobada en el perfil: aclare antes de preparar"];
  if (!rolPermite(por, ACCIONES.revisionPesajeDos)) return [motivoSinRol(ACCIONES.revisionPesajeDos)];
  if (mismaPersona(por, v.por)) return ["El pesaje lo revisa otra persona (no quien pesó)"];
  return [];
}

/** «Pesaje revisado»: otra persona confirma lectura, unidad y tolerancia. */
export function revisarPesaje(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  const falta = faltantesRevisionPesaje(f, por);
  if (falta.length) throw new Error(falta[0]);
  const pz = pesajeDe(f);
  return { ...f, pesaje: { ...pz, pesajes: pz.pesajes.map((p, i) => (i === pz.pesajes.length - 1 ? { ...p, revision: { por, fecha: ahora } } : p)) } };
}

/** Pesaje vigente, dentro de tolerancia y revisado (base de la preparación). */
export function pesajeAceptado(f: FichaDosificacion): PesajeAcido | null {
  const v = pesajeVigente(f);
  return v && v.revision && evaluarPesaje(f, v.gramos).estado === "dentro" ? v : null;
}

/** Densidad medida por Laboratorio (solo para ver litros; se puede reemplazar hasta la preparación lista). */
export function registrarDensidad(f: FichaDosificacion, valor: string, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.densidadDos);
  if (pesajeDe(f).lista) throw new Error("La preparación ya está lista");
  if (num(valor, { min: 0.5, max: 2 }) === null) throw new Error("Densidad en kg/L entre 0,5 y 2");
  return { ...f, pesaje: { ...pesajeDe(f), densidad: { valor: valor.trim(), por, fecha: ahora } } };
}

export interface MostoNecesario {
  /** kg de ácido real revisado. */
  acidoKg: number | null;
  /** 10 kg/kg solo si el perfil y la orden autorizada lo permiten. */
  recetaAutorizada: boolean;
  kg: number | null;
  densidad: number | null;
  litros: number | null;
}

/** Mosto necesario para preparar, desde el peso real revisado del ácido (no desde el autorizado). */
export function mostoNecesario(f: FichaDosificacion): MostoNecesario {
  const p = pesajeAceptado(f);
  const acidoKg = p ? aKg(num(p.gramos)) : null;
  const recetaAutorizada = calculoOrden(f).recetaAutorizada && !!f.orden.autorizacion;
  const kg = mostoPreparacionKg(acidoKg, recetaAutorizada);
  const densidad = num(pesajeDe(f).densidad?.valor);
  return { acidoKg, recetaAutorizada, kg, densidad, litros: litrosDeMosto(kg, densidad) };
}

export function faltantesPreparacion(f: FichaDosificacion): string[] {
  const pz = pesajeDe(f);
  if (pz.lista) return [];
  const v = pesajeVigente(f);
  if (!v) {
    const b = bloqueoPesaje(f);
    return [b ?? "Registre el pesaje del ácido"];
  }
  const e = evaluarPesaje(f, v.gramos).estado;
  if (e === "fuera") return ["Pesaje fuera de tolerancia: separe el material, aclare y registre un nuevo pesaje"];
  if (e !== "dentro") return ["Sin tolerancia de pesaje aprobada en el perfil: aclare antes de preparar"];
  if (!v.revision) return ["Falta «Pesaje revisado» (otra persona)"];
  const r: string[] = [];
  if (num(pz.mostoKg, { min: 0, minExclusivo: true, max: 100000 }) === null) r.push("peso real de mosto en kg (mayor que cero)");
  if (!pz.recipiente.trim()) r.push("código del recipiente");
  const sin = sinChecks(CHECKS_PREPARACION_CORRECTOR, pz.checks);
  if (sin.length) r.push(`checks (${sin.map((c) => c.texto).join("; ")})`);
  return r;
}

/** «Preparación lista». */
export function prepararCorrector(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.pesajeDos);
  if (pesajeDe(f).lista) throw new Error("La preparación ya está lista");
  const falta = faltantesPreparacion(f);
  if (falta.length) throw new Error(mensaje(falta));
  const pz = pesajeDe(f);
  return { ...f, pesaje: { ...pz, mostoKg: pz.mostoKg.trim(), recipiente: pz.recipiente.trim(), lista: { por, fecha: ahora } } };
}

export function faltantesPantalla10(f: FichaDosificacion): string[] {
  return faltantesPreparacion(f);
}

// ─────────────────────────────────────────
// Pantalla 11 · Incorporación
// ─────────────────────────────────────────
export function incorporacionDe(f: FichaDosificacion) {
  return f.incorporacion ?? INCORPORACION_VACIA;
}

export function faltantesVerificacion(f: FichaDosificacion): string[] {
  const inc = incorporacionDe(f);
  if (!pesajeDe(f).lista) return ["La preparación debe estar lista (pantalla 10)"];
  if (inc.verificacion) return ["La verificación ya está registrada"];
  const sin = sinChecks(CHECKS_INCORPORACION, inc.checks);
  return sin.length ? [`checks (${sin.map((c) => c.texto).join("; ")})`] : [];
}

/** El operario registra la verificación de tanque, orden y rótulo. */
export function registrarVerificacion(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.incorporacionDos);
  const falta = faltantesVerificacion(f);
  if (falta.length) throw new Error(mensaje(falta));
  const inc = incorporacionDe(f);
  return { ...f, incorporacion: { ...inc, checks: Object.fromEntries(CHECKS_INCORPORACION.map((c) => [c.id, true])), verificacion: { operario: { por, fecha: ahora }, revisor: null } } };
}

export function faltantesRevisor(f: FichaDosificacion, por: FirmaHecho): string[] {
  const v = incorporacionDe(f).verificacion;
  if (!v) return ["El operario registra primero la verificación"];
  if (v.revisor) return ["El revisor ya confirmó"];
  if (!rolPermite(por, ACCIONES.revisionIncorporacionDos)) return [motivoSinRol(ACCIONES.revisionIncorporacionDos)];
  if (mismaPersona(por, v.operario.por)) return ["El revisor es otra persona (no el operario)"];
  return [];
}

export function confirmarRevisor(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  const falta = faltantesRevisor(f, por);
  if (falta.length) throw new Error(falta[0]);
  const inc = incorporacionDe(f);
  return { ...f, incorporacion: { ...inc, verificacion: { ...inc.verificacion!, revisor: { por, fecha: ahora } } } };
}

export function faltantesInicio(f: FichaDosificacion, hora: FechaHora): string[] {
  const inc = incorporacionDe(f);
  if (inc.inicio) return ["La incorporación ya se inició"];
  if (!inc.verificacion) return ["Registre la verificación de operario y revisor"];
  if (!inc.verificacion.revisor) return ["Falta la confirmación del revisor"];
  if (aMinutos(hora) === null) return ["hora de inicio"];
  return [];
}

/** «Registrar inicio de incorporación»: estado «En incorporación». */
export function iniciarIncorporacion(f: FichaDosificacion, hora: FechaHora, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.incorporacionDos);
  const falta = faltantesInicio(f, hora);
  if (falta.length) throw new Error(mensaje(falta));
  return { ...f, incorporacion: { ...incorporacionDe(f), inicio: { hora, por, fecha: ahora } } };
}

/** Interrupción sin reanudar. */
export function interrupcionAbierta(f: FichaDosificacion): InterrupcionDos | null {
  const l = incorporacionDe(f).interrupciones;
  const u = l[l.length - 1];
  return u && !u.reanudacion ? u : null;
}

export interface DatosInterrupcion {
  hora: FechaHora;
  motivo: string;
  unidad: UnidadInterrupcion | "";
  conocida: string;
  remanente: string;
  perdida: string;
  incierta: boolean | null;
  evidencia: string;
}

export const NOMBRE_UNIDAD: Record<UnidadInterrupcion, string> = { acido_g: "g de ácido", preparacion_kg: "kg de preparación" };
export const SIMBOLO_UNIDAD: Record<UnidadInterrupcion, string> = { acido_g: "g", preparacion_kg: "kg" };

/** Una interrupción se registra mientras la incorporación está abierta. */
export function faltantesInterrupcion(f: FichaDosificacion, d: DatosInterrupcion): string[] {
  const inc = incorporacionDe(f);
  if (!inc.inicio) return ["La incorporación no se inició"];
  if (inc.fin) return ["La incorporación ya terminó"];
  if (interrupcionAbierta(f)) return ["Hay una interrupción sin reanudar"];
  const r: string[] = [];
  const h = aMinutos(d.hora);
  if (h === null) r.push("hora");
  else if (h < aMinutos(inc.inicio.hora)!) r.push("hora posterior al inicio");
  if (!d.motivo.trim()) r.push("motivo");
  if (!d.unidad) r.push("unidad (g de ácido o kg de preparación)");
  for (const [k, t] of [
    ["conocida", "cantidad conocida incorporada"],
    ["remanente", "remanente"],
    ["perdida", "pérdida"],
  ] as const) {
    if (num(d[k], { min: 0, max: 1000000 }) === null) r.push(`${t} (0 si no hay)`);
  }
  if (d.incierta === null) r.push("indique si la cantidad es incierta");
  if (!d.evidencia.trim()) r.push("evidencia");
  return r;
}

export function registrarInterrupcion(f: FichaDosificacion, d: DatosInterrupcion, incidenciaId: string, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.incorporacionDos);
  const falta = faltantesInterrupcion(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  const i: InterrupcionDos = {
    id: nuevoId(),
    hora: d.hora,
    motivo: d.motivo.trim(),
    unidad: d.unidad as UnidadInterrupcion,
    conocida: d.conocida.trim(),
    remanente: d.remanente.trim(),
    perdida: d.perdida.trim(),
    incierta: !!d.incierta,
    evidencia: d.evidencia.trim(),
    incidenciaId,
    reanudacion: null,
    por,
    fecha: ahora,
  };
  const inc = incorporacionDe(f);
  return { ...f, incorporacion: { ...inc, interrupciones: [...inc.interrupciones, i] } };
}

export function reanudarIncorporacion(f: FichaDosificacion, hora: FechaHora, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.incorporacionDos);
  const a = interrupcionAbierta(f);
  if (!a) throw new Error("No hay una interrupción abierta");
  if (incorporacionDe(f).fin) throw new Error("La incorporación ya terminó");
  const h = aMinutos(hora);
  if (h === null || h < aMinutos(a.hora)!) throw new Error("Hora de reanudación posterior a la interrupción");
  const inc = incorporacionDe(f);
  return { ...f, incorporacion: { ...inc, interrupciones: inc.interrupciones.map((x) => (x.id === a.id ? { ...x, reanudacion: { hora, por, fecha: ahora } } : x)) } };
}

export function faltantesFin(f: FichaDosificacion, hora: FechaHora): string[] {
  const inc = incorporacionDe(f);
  if (inc.fin) return ["La incorporación ya está confirmada"];
  if (!inc.inicio) return ["La incorporación no se inició"];
  const h = aMinutos(hora);
  if (h === null) return ["hora de fin"];
  const ult = inc.interrupciones[inc.interrupciones.length - 1];
  const desde = ult ? aMinutos(ult.reanudacion?.hora ?? ult.hora)! : aMinutos(inc.inicio.hora)!;
  if (h < desde) return ["hora de fin posterior al inicio y a la última interrupción"];
  return [];
}

/**
 * «Confirmar incorporación finalizada». Idempotente: una segunda
 * confirmación se rechaza (nunca crea otra adición). Sin interrupciones,
 * la cantidad conciliada es el peso real revisado; con interrupciones
 * queda «Pendiente de conciliación» hasta la evaluación de Enología.
 */
export function finalizarIncorporacion(f: FichaDosificacion, hora: FechaHora, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.incorporacionDos);
  const falta = faltantesFin(f, hora);
  if (falta.length) throw new Error(mensaje(falta));
  const inc = incorporacionDe(f);
  const p = pesajeAceptado(f);
  const conciliacion =
    inc.interrupciones.length === 0 && p ? { gramos: p.gramos, automatica: true, motivo: "Sin interrupciones: igual al peso real revisado", disposiciones: {}, firma: null, pesoBase: p.gramos } : null;
  return { ...f, incorporacion: { ...inc, fin: { hora, por, fecha: ahora }, conciliacion } };
}

/** ¿La conciliación sigue vigente? (si se corrigió el peso real, se concilia de nuevo) */
export function conciliacionVigente(f: FichaDosificacion): boolean {
  const c = incorporacionDe(f).conciliacion;
  const p = pesajeVigente(f);
  return !!c && !!p && c.pesoBase === p.gramos;
}

/** g de ácido incorporados (conciliados); null = pendiente. */
export function gramosIncorporados(f: FichaDosificacion): number | null {
  return conciliacionVigente(f) ? num(incorporacionDe(f).conciliacion!.gramos) : null;
}

export interface DatosConciliacion {
  gramos: string;
  motivo: string;
  disposiciones: Record<string, string>;
}

export function faltantesConciliacion(f: FichaDosificacion, d: DatosConciliacion): string[] {
  const inc = incorporacionDe(f);
  if (!inc.fin) return ["Confirme primero la incorporación finalizada"];
  if (conciliacionVigente(f)) return ["La cantidad ya está conciliada"];
  const r: string[] = [];
  const p = pesajeVigente(f);
  const max = p ? num(p.gramos) : null;
  const g = num(d.gramos, { min: 0, max: 1000000 });
  if (g === null) r.push("g de ácido incorporados (conciliados)");
  else if (max !== null && g > max + 1e-9) r.push(`no más que el peso real (${g0(max)} g)`);
  const sinDisp = inc.interrupciones.filter((i) => !(d.disposiciones[i.id] ?? "").trim());
  if (sinDisp.length) r.push(`disposición de cada interrupción o pérdida (${sinDisp.length} pendiente[s])`);
  if (!d.motivo.trim()) r.push("motivo de la evaluación");
  return r;
}

/** «Registrar evaluación» (Enología): cantidad conciliada y disposición de lo pendiente. */
export function conciliar(f: FichaDosificacion, d: DatosConciliacion, firma: FirmaRol): FichaDosificacion {
  const falta = faltantesConciliacion(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  if (!firma.nombre.trim() || firma.rol !== "Enología") throw new Error("La evaluación la firma Enología");
  const inc = incorporacionDe(f);
  const disposiciones = Object.fromEntries(inc.interrupciones.map((i) => [i.id, d.disposiciones[i.id].trim()]));
  return { ...f, incorporacion: { ...inc, conciliacion: { gramos: d.gramos.trim(), automatica: false, motivo: d.motivo.trim(), disposiciones, firma, pesoBase: pesajeVigente(f)!.gramos } } };
}

export function faltantesPantalla11(f: FichaDosificacion): string[] {
  const inc = incorporacionDe(f);
  if (!pesajeDe(f).lista) return ["La preparación debe estar lista (pantalla 10)"];
  if (!inc.verificacion) return ["Registre la verificación de tanque, orden y rótulo"];
  if (!inc.verificacion.revisor) return ["Falta la confirmación del revisor"];
  if (!inc.inicio) return ["Registre el inicio de la incorporación"];
  if (!inc.fin) return [interrupcionAbierta(f) ? "Incorporación interrumpida: reanude o confirme el fin" : "Confirme la incorporación finalizada"];
  if (!conciliacionVigente(f)) return ["Pendiente de conciliación: Enología registra la cantidad y la disposición de cada interrupción"];
  return [];
}

// ─────────────────────────────────────────
// Pantalla 12 · Mezcla
// ─────────────────────────────────────────
export interface DefinicionMezcla {
  /** Ciclo y parámetros del perfil (vacío = «Mezcla pendiente de definición»). */
  ciclo: string;
  equipo: string;
  tiempoMin: number | null;
  esperaMin: number | null;
}

export function definicionMezcla(f: FichaDosificacion): DefinicionMezcla {
  const v = f.parametros.perfil?.valores ?? {};
  return { ciclo: (v.mezcla ?? "").trim(), equipo: (v.incorporacion ?? "").trim(), tiempoMin: valorPerfil(v, "tiempoMezclaMin"), esperaMin: valorPerfil(v, "esperaControlMin") };
}

export const MEZCLA_SIN_DEFINIR = "Mezcla pendiente de definición: el perfil no tiene ciclo y tiempo de mezcla";

export function ciclos(f: FichaDosificacion): CicloMezcla[] {
  return f.mezcla?.ciclos ?? [];
}

export function cicloActual(f: FichaDosificacion): CicloMezcla | null {
  const l = ciclos(f);
  return l[l.length - 1] ?? null;
}

/** Duración real de un ciclo (min); null sin fin. */
export function duracionCiclo(c: CicloMezcla): number | null {
  if (!c.fin) return null;
  const a = aMinutos(c.inicio.hora);
  const b = aMinutos(c.fin.hora);
  return a === null || b === null ? null : b - a;
}

export function faltantesInicioMezcla(f: FichaDosificacion, d: { equipo: string; hora: FechaHora }): string[] {
  if (faltantesPantalla11(f).length) return ["Complete la incorporación y su conciliación (pantalla 11)"];
  const m = definicionMezcla(f);
  if (!m.ciclo || m.tiempoMin === null) return [MEZCLA_SIN_DEFINIR];
  const c = cicloActual(f);
  if (c && !c.fin) return ["Hay un ciclo de mezcla en curso"];
  if (c && c.falla === false) return ["La mezcla ya está registrada"];
  if (c && c.falla && !c.instruccion) return ["Mezcla pendiente de evaluación: un ciclo adicional requiere la instrucción de Enología"];
  const r: string[] = [];
  if (!d.equipo.trim()) r.push("equipo");
  const h = aMinutos(d.hora);
  if (h === null) r.push("hora de inicio");
  else {
    const desde = c?.fin ? aMinutos(c.fin.hora)! : aMinutos(incorporacionDe(f).fin!.hora)!;
    if (h < desde) r.push(c ? "hora posterior al ciclo anterior" : "hora posterior al fin de la incorporación");
  }
  return r;
}

export function iniciarMezcla(f: FichaDosificacion, d: { equipo: string; hora: FechaHora }, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.mezclaDos);
  const falta = faltantesInicioMezcla(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  const c: CicloMezcla = { id: nuevoId(), equipo: d.equipo.trim(), inicio: { hora: d.hora, por, fecha: ahora }, fin: null, ajustesReales: "", falla: null, descripcionFalla: "", incidenciaId: "", instruccion: null };
  return { ...f, mezcla: { ciclos: [...ciclos(f), c] } };
}

export interface DatosFinMezcla {
  hora: FechaHora;
  falla: boolean | null;
  ajustesReales: string;
  descripcionFalla: string;
}

export function faltantesFinMezcla(f: FichaDosificacion, d: DatosFinMezcla): string[] {
  const c = cicloActual(f);
  if (!c || c.fin) return ["No hay un ciclo de mezcla en curso"];
  const r: string[] = [];
  const h = aMinutos(d.hora);
  if (h === null) r.push("hora de fin");
  else if (h < aMinutos(c.inicio.hora)!) r.push("hora de fin posterior al inicio");
  if (d.falla === null) r.push("indique si hubo falla o desviación");
  if (d.falla && !d.descripcionFalla.trim()) r.push("describa la falla o desviación");
  return r;
}

/** «Registrar fin de mezcla». Con falla, el contenido queda pendiente de evaluación (con su incidencia). */
export function finalizarMezcla(f: FichaDosificacion, d: DatosFinMezcla, incidenciaId: string, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.mezclaDos);
  const falta = faltantesFinMezcla(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  const l = ciclos(f);
  const c: CicloMezcla = { ...l[l.length - 1], fin: { hora: d.hora, por, fecha: ahora }, falla: d.falla, ajustesReales: d.ajustesReales.trim(), descripcionFalla: d.falla ? d.descripcionFalla.trim() : "", incidenciaId: d.falla ? incidenciaId : "" };
  return { ...f, mezcla: { ciclos: [...l.slice(0, -1), c] } };
}

/** Enología define la mezcla adicional después de una falla. */
export function instruirMezclaAdicional(f: FichaDosificacion, texto: string, firma: FirmaRol): FichaDosificacion {
  const c = cicloActual(f);
  if (!c || !c.fin || !c.falla) throw new Error("La instrucción se registra después de una falla de mezcla");
  if (c.instruccion) throw new Error("La instrucción ya está registrada");
  if (!texto.trim()) throw new Error("Escriba la instrucción de la mezcla adicional");
  if (!firma.nombre.trim() || firma.rol !== "Enología") throw new Error("La instrucción la firma Enología");
  const l = ciclos(f);
  return { ...f, mezcla: { ciclos: [...l.slice(0, -1), { ...c, instruccion: { texto: texto.trim(), firma } }] } };
}

/** Mezcla registrada: el último ciclo terminó sin falla. */
export function mezclaCompleta(f: FichaDosificacion): boolean {
  const c = cicloActual(f);
  return !!c && !!c.fin && c.falla === false;
}

/** Mezcla con falla sin resolver (pendiente de evaluación). */
export function mezclaPendienteEvaluacion(f: FichaDosificacion): boolean {
  const c = cicloActual(f);
  return !!c && !!c.fin && c.falla === true;
}

/** Hora en que tocan las muestras posteriores (fin de la mezcla + espera del perfil). */
export function horaControlPosterior(f: FichaDosificacion): FechaHora | null {
  const c = cicloActual(f);
  const espera = definicionMezcla(f).esperaMin;
  if (!c?.fin || c.falla !== false || espera === null) return null;
  return sumarMinutos(c.fin.hora, espera);
}

export function faltantesPantalla12(f: FichaDosificacion): string[] {
  if (faltantesPantalla11(f).length) return ["Complete la incorporación y su conciliación (pantalla 11)"];
  const m = definicionMezcla(f);
  const c = cicloActual(f);
  if (!c) return [!m.ciclo || m.tiempoMin === null ? MEZCLA_SIN_DEFINIR : "Registre el inicio de la mezcla"];
  if (!c.fin) return ["Registre el fin de la mezcla"];
  if (c.falla) return [c.instruccion ? "Registre el ciclo de mezcla adicional instruido por Enología" : "Mezcla pendiente de evaluación: Enología define la mezcla adicional"];
  return [];
}
