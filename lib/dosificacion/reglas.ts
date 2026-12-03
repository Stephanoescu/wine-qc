// ============================================================
// Reglas de Dosificación (funciones puras): identificación, análisis
// y homogeneidad, tabla de decisión 4.2, dosis candidatas, cálculo y
// orden con revisión (Calidad) y autorización (Enología).
// Un vacío nunca es cero; sin parámetros completos no hay autorización.
// ============================================================
import { litros } from "@/lib/catalogos/reglas";
import { contenidoTanque, litrosPorLote } from "@/lib/movimientos/contenido";
import type { Movimiento } from "@/lib/movimientos/tipos";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { faltantesPerfil } from "@/lib/operacion/perfiles";
import { nuevoId } from "@/lib/recepcion/borrador";
import { redondear, validarNumero } from "@/lib/recepcion/validacion";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { aKg, masaGramos, mostoPreparacionKg } from "./calculo";
import { dosisAlcanzadas } from "./ensayo";
import { faltantesPantalla2, faltantesPantalla3 } from "./muestreo";
import { PERFIL_DOSIFICACION, valorPerfil } from "./perfil";
import { SUGERENCIAS, type ClaveSugerencia } from "./textos";
import type {
  AnalisisDos,
  BaseOrden,
  CandidataDos,
  DecisionDos,
  EstadoDosificacion,
  FichaDosificacion,
  LoteOrigen,
  PuntoAnalisis,
  TipoDecision,
} from "./tipos";

const num = (t: string | undefined) => validarNumero(t ?? "", {}).valor;

export function fichaNueva(registradoPor: FirmaHecho, hoy: string, ahora: string): FichaDosificacion {
  return {
    version: 1,
    id: nuevoId(),
    codigo: "",
    estado: "borrador",
    pantalla: 1,
    identificacion: {
      tanqueId: "",
      tanqueConfirmado: false,
      variedad: "",
      productoId: "",
      etapa: "",
      condicionSolidos: "",
      fermentacionIniciada: null,
      lotes: [],
      volumenL: "",
      metodoVolumen: "",
      fecha: hoy,
      registradoPor,
    },
    parametros: { perfil: null },
    preparacion: { items: {} },
    muestreo: { via: "", checks: {}, muestras: [], entregas: [], recepciones: [] },
    analisis: [],
    decisiones: [],
    solucion: null,
    ensayo: null,
    candidatas: [],
    seleccion: null,
    orden: { loteProducto: "", envio: null, revision: null, autorizacion: null },
    creadoEn: "",
    updatedAt: ahora,
  };
}

// ─────────────────────────────────────────
// Pantalla 1
// ─────────────────────────────────────────
/** Lotes de origen del tanque según sus movimientos (desde el último vaciado). */
export function lotesDelTanque(tanqueId: string, movimientos: Movimiento[]): LoteOrigen[] {
  const c = contenidoTanque(tanqueId, movimientos);
  const l = litrosPorLote(tanqueId, movimientos);
  return c.lotes.map((x) => ({ loteId: x.loteId, codigoLote: x.codigoLote, litros: l.get(x.loteId) ?? null, vinculo: "movimientos" }));
}

export function faltantesPantalla1(f: FichaDosificacion): string[] {
  const i = f.identificacion;
  const r: string[] = [];
  if (!i.tanqueId) r.push("Elija el tanque");
  else if (!i.tanqueConfirmado) r.push("Confirme el tanque físico");
  if (!i.lotes.length) r.push("Identifique los lotes de origen (o vincule una ficha de Recepción)");
  if (!i.productoId) r.push("Elija el producto");
  if (!i.etapa.trim()) r.push("Indique la etapa");
  if (!i.condicionSolidos.trim()) r.push("Indique la condición de sólidos");
  if (i.fermentacionIniciada === null) r.push("Indique si la fermentación está iniciada");
  if (litros(i.volumenL) === null) r.push("Indique el volumen actual de mosto (L), mayor que cero");
  if (!i.metodoVolumen.trim()) r.push("Indique el método o respaldo del volumen");
  return r;
}

// ─────────────────────────────────────────
// Pantalla 4 · Análisis
// ─────────────────────────────────────────
/** Resultados vigentes: los que no fueron reemplazados por una repetición (los originales se conservan). */
export function analisisVigentes(f: FichaDosificacion): AnalisisDos[] {
  const repetidos = new Set(f.analisis.map((a) => a.repiteDe).filter(Boolean));
  return f.analisis.filter((a) => !repetidos.has(a.id));
}

export function faltantesAnalisisFila(a: Pick<AnalisisDos, "muestra" | "punto" | "ph" | "at" | "temperatura" | "metodo" | "puntoFinal" | "informe">): string[] {
  const r: string[] = [];
  if (!a.muestra.trim()) r.push("código de muestra");
  if (validarNumero(a.ph, { min: 0, max: 14 }).valor === null) r.push("pH (0 a 14)");
  if (validarNumero(a.at, { min: 0, max: 50, minExclusivo: true }).valor === null) r.push("AT en g/L (mayor que cero)");
  if (validarNumero(a.temperatura, { min: -10, max: 60 }).valor === null) r.push("temperatura (°C)");
  if (!a.metodo.trim()) r.push("método");
  if (!a.puntoFinal.trim()) r.push("punto final de AT");
  if (!a.informe.trim()) r.push("identificación del informe");
  return r;
}

export function agregarAnalisis(f: FichaDosificacion, a: Omit<AnalisisDos, "id" | "registro">, por: FirmaHecho, ahora: string): FichaDosificacion {
  const falta = faltantesAnalisisFila(a);
  if (falta.length) throw new Error(`Complete: ${falta.join(", ")}`);
  if (a.repiteDe && !f.analisis.some((x) => x.id === a.repiteDe)) throw new Error("El resultado a repetir no existe");
  const fila: AnalisisDos = { ...a, id: nuevoId(), registro: { por, fecha: ahora } };
  return { ...f, analisis: [...f.analisis, fila] };
}

const PUNTOS_ALTURA: PuntoAnalisis[] = ["SUP", "MED", "INF"];

export interface Homogeneidad {
  estado: "no_aplica" | "homogeneo" | "no_homogeneo" | "sin_criterio" | "incompleto";
  difPh: number | null;
  difAt: number | null;
  puntos: number;
}

/** Diferencias entre puntos por alturas, con límites separados por parámetro (sin criterio, nunca «Homogéneo»). */
export function homogeneidad(f: FichaDosificacion): Homogeneidad {
  const v = f.parametros.perfil?.valores ?? {};
  const filas = analisisVigentes(f).filter((a) => PUNTOS_ALTURA.includes(a.punto));
  if (filas.length < 2) return { estado: "no_aplica", difPh: null, difAt: null, puntos: filas.length };
  if (filas.some((a) => a.resultado !== "valido")) return { estado: "incompleto", difPh: null, difAt: null, puntos: filas.length };
  const ph = filas.map((a) => num(a.ph)!);
  const at = filas.map((a) => num(a.at)!);
  const difPh = redondear(Math.max(...ph) - Math.min(...ph), 3);
  const difAt = redondear(Math.max(...at) - Math.min(...at), 3);
  const lph = valorPerfil(v, "homogeneidadPh");
  const lat = valorPerfil(v, "homogeneidadAt");
  if (lph === null || lat === null) return { estado: "sin_criterio", difPh, difAt, puntos: filas.length };
  return { estado: difPh <= lph + 1e-9 && difAt <= lat + 1e-9 ? "homogeneo" : "no_homogeneo", difPh, difAt, puntos: filas.length };
}

/** Muestra de trabajo: la fila «Trabajo» válida o, si hay un solo resultado válido, ese. */
export function muestraTrabajo(f: FichaDosificacion): AnalisisDos | null {
  const vig = analisisVigentes(f).filter((a) => a.resultado === "valido");
  const trabajo = vig.filter((a) => a.punto === "Trabajo");
  if (trabajo.length) return trabajo[trabajo.length - 1];
  return vig.length === 1 ? vig[0] : null;
}

export function faltantesAnalisis(f: FichaDosificacion): string[] {
  const r: string[] = [];
  const vig = analisisVigentes(f);
  if (!vig.length) return ["Registre al menos un resultado de pH y AT"];
  const confirmar = vig.filter((a) => a.resultado === "confirmar");
  if (confirmar.length) r.push(`${confirmar.length} resultado(s) requieren confirmación: registre la repetición`);
  const h = homogeneidad(f);
  if (h.estado === "no_homogeneo") r.push("Sin uniformidad entre puntos: Pendiente de evaluación antes de preparar la muestra de trabajo");
  if (h.estado === "sin_criterio") r.push("Falta el criterio de homogeneidad en el perfil: no se puede declarar Homogéneo");
  if (!muestraTrabajo(f)) r.push("Defina la muestra de trabajo (fila «Trabajo» con resultado válido)");
  return r;
}

// ─────────────────────────────────────────
// Pantalla 5 · Decisión (tabla 4.2)
// ─────────────────────────────────────────
/** ¿El perfil guardado tiene los límites numéricos y la aprobación? */
export function perfilListoParaDecidir(f: FichaDosificacion): boolean {
  const p = f.parametros.perfil;
  if (!p || !p.aprobacion) return false;
  return ["phMin", "phMax", "atMin", "atMax"].every((k) => valorPerfil(p.valores, k) !== null);
}

export function sugerencia(f: FichaDosificacion): ClaveSugerencia {
  if (!perfilListoParaDecidir(f)) return "parametros";
  const m = muestraTrabajo(f);
  if (!m || faltantesAnalisis(f).length) return "sin_datos";
  const v = f.parametros.perfil!.valores;
  const ph = num(m.ph)!;
  const at = num(m.at)!;
  const [phMin, phMax, atMin, atMax] = ["phMin", "phMax", "atMin", "atMax"].map((k) => valorPerfil(v, k)!);
  if (ph > phMax) return "revisar_acidificacion";
  if (ph < phMin) return "otro_tratamiento";
  return at >= atMin && at <= atMax ? "sin_correccion" : "evaluacion_enologia";
}

/** Decisiones que puede registrar Enología según el resultado. */
export function decisionesPermitidas(clave: ClaveSugerencia): TipoDecision[] {
  switch (clave) {
    case "sin_correccion":
      return ["sin_correccion", "pendiente"];
    case "revisar_acidificacion":
    case "evaluacion_enologia":
      return ["ensayo", "otro_tratamiento", "pendiente"];
    case "otro_tratamiento":
      return ["otro_tratamiento", "pendiente"];
    default:
      return ["pendiente"];
  }
}

export function ultimaDecision(f: FichaDosificacion): DecisionDos | null {
  return f.decisiones[f.decisiones.length - 1] ?? null;
}

export function registrarDecision(f: FichaDosificacion, d: { tipo: TipoDecision; motivo: string; siguienteAccion: string; firma: FirmaRol }): FichaDosificacion {
  if (f.orden.envio) throw new Error("La orden ya se envió a revisión");
  const clave = sugerencia(f);
  if (!decisionesPermitidas(clave).includes(d.tipo)) throw new Error(`Con «${SUGERENCIAS[clave].titulo}» no se puede registrar esa decisión`);
  if (!d.motivo.trim()) throw new Error("Escriba el motivo");
  if (!d.siguienteAccion.trim()) throw new Error("Indique la siguiente acción");
  if (!d.firma.nombre.trim() || d.firma.rol !== "Enología") throw new Error("La decisión la firma Enología");
  const m = muestraTrabajo(f);
  const dec: DecisionDos = {
    id: nuevoId(),
    tipo: d.tipo,
    sugerencia: SUGERENCIAS[clave].titulo,
    phUsado: m?.ph ?? "",
    atUsado: m?.at ?? "",
    motivo: d.motivo.trim(),
    siguienteAccion: d.siguienteAccion.trim(),
    firma: d.firma,
  };
  return { ...f, decisiones: [...f.decisiones, dec] };
}

// ─────────────────────────────────────────
// Pantalla 8 · Dosis candidatas
// ─────────────────────────────────────────
export type EstadoCandidata = "cumple" | "no_cumple" | "pendiente";
export const NOMBRE_ESTADO_CANDIDATA: Record<EstadoCandidata, string> = { cumple: "Cumple", no_cumple: "No cumple", pendiente: "Pendiente" };

/** Cumple si pH y AT quedan dentro de los límites del perfil (sin límites o sin datos: Pendiente). */
export function estadoCandidata(c: Pick<CandidataDos, "ph" | "at">, valores: Record<string, string>): EstadoCandidata {
  const ph = num(c.ph);
  const at = num(c.at);
  const [phMin, phMax, atMin, atMax] = ["phMin", "phMax", "atMin", "atMax"].map((k) => valorPerfil(valores, k));
  if (ph === null || at === null || phMin === null || phMax === null || atMin === null || atMax === null) return "pendiente";
  return ph >= phMin && ph <= phMax && at >= atMin && at <= atMax ? "cumple" : "no_cumple";
}

/** Dosis candidatas: solo las alcanzadas en el ensayo (con lectura) y dentro del tope del perfil. */
export function dosisPermitidas(f: FichaDosificacion): number[] {
  return dosisAlcanzadas(f);
}

export function faltantesCandidata(f: FichaDosificacion, c: Pick<CandidataDos, "control" | "dosis" | "ph" | "at" | "momento" | "porcionNueva">): string[] {
  const r: string[] = [];
  if (ultimaDecision(f)?.tipo !== "ensayo") r.push("Enología no autorizó el ensayo");
  if (!f.ensayo?.finalizado) r.push("Finalice el ensayo por incrementos (pantalla 7)");
  if (f.seleccion) r.push("La selección ya está confirmada");
  if (!c.control && !f.candidatas.some((x) => x.control)) r.push("Registre primero el control sin ácido");
  if (c.control && f.candidatas.some((x) => x.control)) r.push("El control sin ácido ya está registrado");
  if (!c.control) {
    const d = num(c.dosis);
    if (d === null || !dosisPermitidas(f).some((x) => Math.abs(x - d) < 1e-9)) r.push("Elija una dosis alcanzada en el ensayo (con lectura) dentro del tope autorizado");
    if (!c.porcionNueva) r.push("Confirme que es una porción nueva de 50 mL");
  }
  if (validarNumero(c.ph, { min: 0, max: 14 }).valor === null) r.push("pH");
  if (validarNumero(c.at, { min: 0, max: 50, minExclusivo: true }).valor === null) r.push("AT (g/L)");
  if (!c.momento) r.push("momento de lectura");
  return r;
}

export function agregarCandidata(f: FichaDosificacion, c: Omit<CandidataDos, "id" | "registro">, por: FirmaHecho, ahora: string): FichaDosificacion {
  const falta = faltantesCandidata(f, c);
  if (falta.length) throw new Error(falta[0]);
  return { ...f, candidatas: [...f.candidatas, { ...c, dosis: c.control ? "0" : c.dosis, id: nuevoId(), registro: { por, fecha: ahora } }] };
}

/** «Confirmar selección» (solo Enología): una candidata que cumple; la app no elige sola. */
export function confirmarSeleccion(f: FichaDosificacion, d: { candidataId: string; informe: string; motivo: string; firma: FirmaRol }): FichaDosificacion {
  if (f.seleccion) throw new Error("La selección ya está confirmada");
  const c = f.candidatas.find((x) => x.id === d.candidataId);
  if (!c || c.control) throw new Error("Elija una dosis candidata");
  if (estadoCandidata(c, f.parametros.perfil?.valores ?? {}) !== "cumple") throw new Error("Solo se selecciona una candidata que cumple");
  if (!d.informe.trim()) throw new Error("Indique el informe del ensayo");
  if (!d.motivo.trim()) throw new Error("Escriba el motivo");
  if (!d.firma.nombre.trim() || d.firma.rol !== "Enología") throw new Error("La selección la confirma Enología");
  return { ...f, seleccion: { candidataId: c.id, dosisGL: num(c.dosis)!, informe: d.informe.trim(), motivo: d.motivo.trim(), firma: d.firma } };
}

// ─────────────────────────────────────────
// Pantalla 9 · Cálculo y orden
// ─────────────────────────────────────────
export interface CalculoOrden {
  dosisGL: number | null;
  volumenL: number | null;
  gramos: number | null;
  kg: number | null;
  recetaAutorizada: boolean;
  mostoKg: number | null;
}

export function calculoOrden(f: FichaDosificacion): CalculoOrden {
  const dosisGL = f.seleccion?.dosisGL ?? null;
  const volumenL = litros(f.identificacion.volumenL);
  const gramos = masaGramos(dosisGL, volumenL);
  const kg = aKg(gramos);
  const recetaAutorizada = f.parametros.perfil?.valores.recetaMosto === "Sí";
  return { dosisGL, volumenL, gramos, kg, recetaAutorizada, mostoKg: mostoPreparacionKg(kg, recetaAutorizada) };
}

export function baseOrden(f: FichaDosificacion): BaseOrden | null {
  const c = calculoOrden(f);
  const p = f.parametros.perfil;
  if (c.dosisGL === null || c.volumenL === null || !p) return null;
  return { tanqueId: f.identificacion.tanqueId, volumenL: c.volumenL, etapa: f.identificacion.etapa.trim(), productoId: f.identificacion.productoId, dosisGL: c.dosisGL, perfil: `${p.codigo} v${p.version}` };
}

/** Qué cambió respecto de la base revisada o autorizada (vacío = sigue vigente). */
export function cambiosDeBase(a: BaseOrden, b: BaseOrden | null): string[] {
  if (!b) return ["Faltan datos de la orden"];
  const r: string[] = [];
  if (a.tanqueId !== b.tanqueId) r.push("tanque");
  if (a.volumenL !== b.volumenL) r.push("volumen");
  if (a.etapa !== b.etapa) r.push("etapa");
  if (a.productoId !== b.productoId) r.push("producto");
  if (a.dosisGL !== b.dosisGL) r.push("dosis");
  if (a.perfil !== b.perfil) r.push("parámetros");
  return r;
}

export function faltantesOrden(f: FichaDosificacion): string[] {
  const r: string[] = [];
  const p = f.parametros.perfil;
  if (!p) r.push("Sin Parámetros de Dosificación en la operación");
  else {
    if (!p.aprobacion) r.push("El perfil no está aprobado");
    const fp = faltantesPerfil(PERFIL_DOSIFICACION, p);
    if (fp.length) r.push(`Parámetros por completar: ${fp.join(", ")}`);
  }
  if (!f.seleccion) r.push("Falta la dosis seleccionada por Enología (pantalla 8)");
  if (litros(f.identificacion.volumenL) === null) r.push("Falta el volumen confirmado de mosto (pantalla 1)");
  if (!f.orden.loteProducto.trim()) r.push("Indique el lote del producto (corrector) que se usará");
  return r;
}

export function enviarARevision(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  if (f.orden.envio) throw new Error("La orden ya se envió a revisión");
  const falta = faltantesOrden(f);
  if (falta.length) throw new Error(falta[0]);
  return { ...f, orden: { ...f.orden, envio: { por, fecha: ahora } } };
}

export function revisarCalculo(f: FichaDosificacion, d: { firma: FirmaRol; nota: string }): FichaDosificacion {
  if (!f.orden.envio) throw new Error("Primero envíe la orden a revisión");
  if (revisionVigente(f)) throw new Error("El cálculo ya está revisado");
  if (!d.firma.nombre.trim() || d.firma.rol !== "Calidad") throw new Error("La revisión la firma Calidad");
  const base = baseOrden(f);
  if (!base) throw new Error("Faltan datos para revisar el cálculo");
  return { ...f, orden: { ...f.orden, revision: { firma: d.firma, nota: d.nota.trim(), base }, autorizacion: null } };
}

export function revisionVigente(f: FichaDosificacion): boolean {
  const r = f.orden.revision;
  return !!r && cambiosDeBase(r.base, baseOrden(f)).length === 0;
}

export function autorizarOrden(f: FichaDosificacion, firma: FirmaRol): FichaDosificacion {
  if (!revisionVigente(f)) throw new Error("La orden se autoriza después de la revisión del cálculo");
  if (autorizacionVigente(f)) throw new Error("La orden ya está autorizada");
  const falta = faltantesOrden(f);
  if (falta.length) throw new Error(falta[0]);
  if (!firma.nombre.trim() || firma.rol !== "Enología") throw new Error("La orden la autoriza Enología");
  return { ...f, orden: { ...f.orden, autorizacion: { firma, base: baseOrden(f)! } } };
}

export function autorizacionVigente(f: FichaDosificacion): boolean {
  const a = f.orden.autorizacion;
  return !!a && revisionVigente(f) && cambiosDeBase(a.base, baseOrden(f)).length === 0;
}

// ─────────────────────────────────────────
// Estado y navegación
// ─────────────────────────────────────────
export function estadoDerivado(f: FichaDosificacion): EstadoDosificacion {
  if (autorizacionVigente(f)) return "orden_autorizada";
  if (revisionVigente(f)) return "orden_revisada";
  if (f.orden.envio) return "orden_en_revision";
  if (f.seleccion) return "dosis_seleccionada";
  const d = ultimaDecision(f);
  if (d) return ({ sin_correccion: "sin_correccion", ensayo: "ensayo_autorizado", otro_tratamiento: "otro_tratamiento", pendiente: "evaluacion_pendiente" } as const)[d.tipo];
  return f.analisis.length ? "en_analisis" : "borrador";
}

/** Pantallas «No aplica» por la ruta (Sin corrección: ensayo, preparación e incorporación). */
export function pantallasNoAplica(f: FichaDosificacion): number[] {
  return ultimaDecision(f)?.tipo === "sin_correccion" ? [6, 7, 8, 9, 10, 11, 12, 13] : [];
}

/** Última pantalla a la que se puede llegar con lo registrado. */
export function pantallaMaxima(f: FichaDosificacion): number {
  if (faltantesPantalla1(f).length) return 1;
  if (faltantesPantalla2(f).length) return 2;
  if (faltantesPantalla3(f).length) return 3;
  if (faltantesAnalisis(f).length) return 4;
  const d = ultimaDecision(f);
  if (!d || d.tipo === "pendiente" || d.tipo === "otro_tratamiento") return 5;
  if (d.tipo === "sin_correccion") return 14;
  if (!f.solucion?.preparada) return 6;
  if (!f.ensayo?.finalizado) return 7;
  if (!f.seleccion) return 8;
  if (!autorizacionVigente(f)) return 9;
  return 10;
}

/** Con la orden enviada a revisión, las pantallas anteriores quedan de solo lectura. */
export function bloqueadaPorOrden(f: FichaDosificacion): boolean {
  return !!f.orden.envio;
}
