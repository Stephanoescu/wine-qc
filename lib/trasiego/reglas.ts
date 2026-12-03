// ============================================================
// Reglas de Trasiego (funciones puras): identificación, tanques y
// volumen, transferencia con tres controles, pausas y reanudación,
// cierre físico con movimientos, revisión de Calidad y seguimiento de
// la acidez volátil. Las lecturas del contador se ingresan a mano y
// nunca se aceptan decrecientes. No se calcula ningún «oxígeno».
// ============================================================
import { litros } from "@/lib/catalogos/reglas";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { aISO, aMinutos, minutosEntre, type FechaHora } from "@/lib/maceracion/tiempo";
import type { Movimiento, UsuarioMovimiento } from "@/lib/movimientos/tipos";
import { NOMBRE_ESTADO_INCIDENCIA, crearIncidencia, type FirmaHecho, type Hallazgo, type Incidencia } from "@/lib/operacion/incidencias";
import { nuevoId } from "@/lib/recepcion/borrador";
import { formatear, redondear, validarNumero } from "@/lib/recepcion/validacion";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { LIMPIEZA_VACIA, MONTAJE_VACIO, faltantesPantalla3, faltantesPantalla4, puedeOperar, tarjetasActivas } from "./preparacion";
import { MENSAJES_HALLAZGO, MOMENTOS_TRASIEGO, RESPUESTAS } from "./textos";
import {
  NOMBRE_MOMENTO,
  type ClaveRespuesta,
  type ControlTrasiego,
  type EstadoTrasiego,
  type EvaluacionTrasiego,
  type FichaTrasiego,
  type MomentoControl,
  type ReferenciaConsultada,
  type ResultadoTrasiego,
  type SeguimientoAV,
} from "./tipos";

const L = (n: number) => `${formatear(n, 2, 0)} L`;
/** Lectura del contador (≥ 0; vacío = null, nunca 0). */
export const lectura = (t: string) => validarNumero(t ?? "", { min: 0 }).valor;

export interface ContextoTra {
  ahoraLocal: FechaHora;
  ahoraISO: string;
  por: FirmaHecho;
  incidencias: Incidencia[];
}

export function fichaNuevaTrasiego(registradoPor: FirmaHecho, ahora: string): FichaTrasiego {
  return {
    version: 1,
    id: nuevoId(),
    codigo: "",
    estado: "borrador",
    pantalla: 1,
    identificacion: { loteId: "", codigoLote: "", productoId: "", orden: "", ejecutorId: "", registradoPor, identidadVerificada: null, puestoListo: null, observacion: "" },
    tanques: {
      origenId: "",
      receptorId: "",
      coincidenOrden: null,
      programadoL: "",
      disponibleOrigenL: "",
      limiteReceptorL: "",
      contenidoReceptorL: "",
      fuenteInventario: "",
      receptor: "",
      loteReceptor: "",
      autorizacionCalidad: "",
      contadorId: "",
      contadorLegible: null,
    },
    limpieza: structuredClone(LIMPIEZA_VACIA),
    montaje: structuredClone(MONTAJE_VACIO),
    validacion: null,
    transferencia: { inicioReal: "", lecturaInicial: "", inicio: null, lecturaActual: "", controles: [], pausas: [] },
    cierre: {
      finFlujo: "",
      lecturaFinal: "",
      ceseFlujo: null,
      motivoParada: "",
      cierreReceptor: "",
      receptorCerrado: null,
      origenProtegido: "",
      motivoDiferencia: "",
      observaciones: "",
      noEjecutado: false,
      motivoNoEjecutado: "",
      registro: null,
      volumenRealL: null,
      movimientoIds: [],
    },
    revision: { evaluaciones: [], av: [], cierre: null },
    creadoEn: "",
    updatedAt: ahora,
  };
}

function hallazgo(momento: string, tipo: string, hecho: string, accion: string, original = ""): Hallazgo {
  return { momento, tipo, hecho, cantidadConocida: "", cantidadIncierta: false, detalleIncierta: "", accionInmediata: accion, contencion: "", fotoIds: [], original };
}

function nuevaIncidencia(f: FichaTrasiego, h: Hallazgo, fecha: FechaHora, ctx: ContextoTra): Incidencia {
  const r = crearIncidencia({ modulo: "trasiego", operacionId: f.id, hallazgo: h, fechaHecho: aISO(fecha) || ctx.ahoraISO }, ctx.por, ctx.incidencias, ctx.ahoraISO);
  if (!r.ok) throw new Error(r.error);
  return f.demo ? { ...r.incidencia, demo: true } : r.incidencia;
}

const futuro = (fh: FechaHora, ahora: FechaHora) => aMinutos(fh) !== null && aMinutos(ahora) !== null && aMinutos(fh)! > aMinutos(ahora)!;

// ─────────────────────────────────────────
// 01 · Identificación
// ─────────────────────────────────────────
export function faltantesPantalla1(f: FichaTrasiego): string[] {
  const i = f.identificacion;
  const r: string[] = [];
  if (!i.loteId) r.push("Elija el lote existente");
  if (!i.orden.trim()) r.push("Indique la orden de trasiego");
  if (!i.ejecutorId) r.push("Elija el operario ejecutor");
  if (i.identidadVerificada === null) r.push("Indique si la identidad está verificada (etiqueta, orden y ficha)");
  if (i.puestoListo === null) r.push("Indique si el puesto y los recursos están listos");
  if ((i.identidadVerificada === false || i.puestoListo === false) && !i.observacion.trim()) r.push("Escriba la observación de preparación (hay una respuesta No)");
  if (i.identidadVerificada === false) r.push("La identidad no coincide: no se habilita el inicio");
  if (i.puestoListo === false) r.push("El puesto no está listo: no se habilita el inicio");
  return r;
}

// ─────────────────────────────────────────
// 02 · Tanques y volumen
// ─────────────────────────────────────────
export interface CalculoTanques {
  programado: number | null;
  disponible: number | null;
  limite: number | null;
  contenido: number | null;
  libres: number | null;
  punto50: number | null;
}

export function calculoTanques(f: FichaTrasiego): CalculoTanques {
  const t = f.tanques;
  const programado = litros(t.programadoL);
  const disponible = lectura(t.disponibleOrigenL);
  const limite = litros(t.limiteReceptorL);
  const contenido = lectura(t.contenidoReceptorL);
  const libres = limite !== null && contenido !== null ? redondear(limite - contenido, 3) : null;
  return { programado, disponible, limite, contenido, libres, punto50: programado === null ? null : redondear(programado * 0.5, 3) };
}

/** Lo que bloquea avanzar desde la pantalla 02. `contadorVigente` sale del catálogo. */
export function bloqueosPantalla2(f: FichaTrasiego, contadorVigente: boolean | null): string[] {
  const t = f.tanques;
  const c = calculoTanques(f);
  const r: string[] = [];
  if (!t.origenId || !t.receptorId) r.push("Elija el tanque de origen y el receptor");
  else if (t.origenId === t.receptorId) r.push("El origen y el receptor no pueden ser el mismo tanque");
  if (t.coincidenOrden === null) r.push("Confirme que los tanques coinciden con la orden");
  if (t.coincidenOrden === false) r.push("Los tanques no coinciden con la orden");
  if (c.programado === null) r.push("Indique el volumen programado (L), mayor que cero");
  if (c.disponible === null) r.push("Indique el volumen disponible en el origen (L)");
  else if (c.programado !== null && c.programado > c.disponible + 1e-9) r.push(`El programado (${L(c.programado)}) supera lo disponible en el origen (${L(c.disponible)})`);
  if (c.limite === null) r.push("Indique el límite autorizado del receptor (L)");
  if (c.contenido === null) r.push("Indique el contenido inicial del receptor (L)");
  if (c.libres !== null && c.programado !== null && c.libres < c.programado - 1e-9) r.push(`Litros libres (${L(c.libres)}) menores que los programados (${L(c.programado)})`);
  if (!t.fuenteInventario.trim()) r.push("Indique la referencia del inventario o ficha autorizada");
  if (!t.receptor) r.push("Indique si el receptor está vacío u ocupado");
  if (t.receptor === "ocupado" && (!t.loteReceptor.trim() || !t.autorizacionCalidad.trim())) r.push("Receptor ocupado: indique su lote y la autorización de Calidad (no mezclar sin autorización)");
  if (!t.contadorId) r.push("Elija el contador");
  else if (contadorVigente === false) r.push("Contador no verificado: no se puede usar");
  if (t.contadorLegible === null) r.push("Confirme que la pantalla del contador es legible");
  if (t.contadorLegible === false) r.push("La pantalla del contador no es legible");
  return r;
}

// ─────────────────────────────────────────
// 04 · «Validar preparación» (revisa 01 a 04)
// ─────────────────────────────────────────
const motivoSinRolTra = () => motivoSinRol(ACCIONES.operarTrasiego);

export interface ContextoValidacion {
  contadorVigente: boolean | null;
  /** Referencia de limpieza del catálogo hoy, por equipoId (manguera y bomba). */
  limpiezaCatalogo: Record<string, ReferenciaConsultada | null>;
}

export function faltantesValidacion(f: FichaTrasiego, ctx: ContextoValidacion): string[] {
  return [
    ...faltantesPantalla1(f).map((x) => `01 · ${x}`),
    ...bloqueosPantalla2(f, ctx.contadorVigente).map((x) => `02 · ${x}`),
    ...faltantesPantalla3(f, ctx.limpiezaCatalogo).map((x) => `03 · ${x}`),
    ...faltantesPantalla4(f).map((x) => `04 · ${x}`),
  ];
}

/** «Validar preparación»: registra quién valida y cuándo; después 01–04 quedan de solo lectura. */
export function validarPreparacion(f: FichaTrasiego, ctx: ContextoValidacion, por: FirmaHecho, ahoraISO: string): FichaTrasiego {
  if (!puedeOperar(por)) throw new Error(motivoSinRolTra());
  if (f.validacion) throw new Error("La preparación ya está validada");
  const falta = faltantesValidacion(f, ctx);
  if (falta.length) throw new Error(`No se puede validar: ${falta[0]}${falta.length > 1 ? ` (y ${falta.length - 1} más)` : ""}`);
  return { ...f, validacion: { por, fecha: ahoraISO } };
}

/** Equipos conformes de la 03 (resumen). */
export function equiposPreparacion(f: FichaTrasiego): string[] {
  return tarjetasActivas(f).map((e) => e.nombre);
}

// ─────────────────────────────────────────
// 05 · Transferencia
// ─────────────────────────────────────────
export function faltantesInicio(f: FichaTrasiego, ahoraLocal: FechaHora): string[] {
  const t = f.transferencia;
  const r: string[] = [];
  if (!f.validacion) r.push("La preparación no está validada (pantalla 04)");
  if (aMinutos(t.inicioReal) === null) r.push("Indique la fecha y hora real del inicio (con vino circulando)");
  else if (futuro(t.inicioReal, ahoraLocal)) r.push("El inicio no puede ser una hora futura");
  if (lectura(t.lecturaInicial) === null) r.push("Indique la lectura inicial del contador (L)");
  return r;
}

export function registrarInicio(f: FichaTrasiego, ctx: Pick<ContextoTra, "ahoraLocal" | "ahoraISO" | "por">): FichaTrasiego {
  if (f.transferencia.inicio) throw new Error("El inicio ya está registrado");
  const falta = faltantesInicio(f, ctx.ahoraLocal);
  if (falta.length) throw new Error(falta[0]);
  return { ...f, transferencia: { ...f.transferencia, inicio: { por: ctx.por, fecha: ctx.ahoraISO } } };
}

/** Lecturas conocidas en orden de hora (inicial, controles y la actual). */
function lecturasOrdenadas(f: FichaTrasiego): { hora: FechaHora; valor: number }[] {
  const t = f.transferencia;
  const r: { hora: FechaHora; valor: number }[] = [];
  const ini = lectura(t.lecturaInicial);
  if (ini !== null) r.push({ hora: t.inicioReal, valor: ini });
  for (const c of t.controles) {
    const v = lectura(c.lectura);
    if (c.tipo === "control" && v !== null) r.push({ hora: c.hora, valor: v });
  }
  return r.sort((a, b) => a.hora.localeCompare(b.hora) || a.valor - b.valor);
}

/** Mayor lectura registrada hasta ahora (la próxima no puede ser menor). */
export function ultimaLectura(f: FichaTrasiego): number | null {
  const vs = lecturasOrdenadas(f).map((x) => x.valor);
  const act = lectura(f.transferencia.lecturaActual);
  if (act !== null) vs.push(act);
  return vs.length ? Math.max(...vs) : null;
}

export function actualizarLectura(f: FichaTrasiego, texto: string): FichaTrasiego {
  if (!f.transferencia.inicio) throw new Error("Primero registre el inicio");
  const v = lectura(texto);
  if (v === null) throw new Error("Lectura no válida");
  const u = ultimaLectura(f);
  if (u !== null && v < u) throw new Error(`Lectura decreciente: ${L(v)} es menor que la última (${L(u)}). No se acepta.`);
  return { ...f, transferencia: { ...f.transferencia, lecturaActual: texto.trim() } };
}

export interface Avance {
  transferido: number | null;
  porcentaje: number | null;
}

/** transferido = actual − inicial; avance % = transferido / programado × 100. */
export function avance(f: FichaTrasiego, lecturaTexto = f.transferencia.lecturaActual): Avance {
  const ini = lectura(f.transferencia.lecturaInicial);
  const act = lectura(lecturaTexto);
  const prog = litros(f.tanques.programadoL);
  if (ini === null || act === null) return { transferido: null, porcentaje: null };
  const transferido = redondear(act - ini, 3);
  return { transferido, porcentaje: prog === null ? null : redondear((transferido / prog) * 100, 1) };
}

export function pausaAbierta(f: FichaTrasiego) {
  return f.transferencia.pausas.find((p) => !p.reanudacion) ?? null;
}

export interface DatosControl {
  momento: MomentoControl;
  hora: FechaHora;
  lectura: string;
  respuestas: Record<ClaveRespuesta, boolean | null>;
  recontrolDe?: string;
}

export function faltantesControl(f: FichaTrasiego, d: DatosControl, ahoraLocal: FechaHora): string[] {
  const r: string[] = [];
  const t = f.transferencia;
  if (!t.inicio) r.push("Primero registre el inicio con vino circulando");
  if (f.cierre.registro) r.push("La operación ya se envió a Calidad");
  if (aMinutos(d.hora) === null) r.push("Indique la hora real del control");
  else if (futuro(d.hora, ahoraLocal)) r.push("La hora del control no puede ser futura");
  else if (t.inicioReal && aMinutos(d.hora)! < aMinutos(t.inicioReal)!) r.push("La hora del control es anterior al inicio");
  const v = lectura(d.lectura);
  if (v === null) r.push("Indique la lectura del contador (L)");
  else {
    const previas = lecturasOrdenadas(f).filter((x) => x.hora <= d.hora).map((x) => x.valor);
    const posteriores = lecturasOrdenadas(f).filter((x) => x.hora > d.hora).map((x) => x.valor);
    if (previas.length && v < Math.max(...previas)) r.push(`Lectura decreciente: menor que ${L(Math.max(...previas))} registrada antes`);
    if (posteriores.length && v > Math.min(...posteriores)) r.push("Cronología incoherente: mayor que una lectura posterior");
  }
  if (RESPUESTAS.some((x) => d.respuestas[x.clave] === null)) r.push("Responda las cuatro comprobaciones (Sí/No)");
  return r;
}

/** «Guardar control». Un No abre incidencia y pausa (se exige detener físicamente). */
export function registrarControl(f: FichaTrasiego, d: DatosControl, ctx: ContextoTra): { ficha: FichaTrasiego; incidencias: Incidencia[] } {
  const falta = faltantesControl(f, d, ctx.ahoraLocal);
  if (falta.length) throw new Error(falta[0]);
  const noes = RESPUESTAS.filter((x) => d.respuestas[x.clave] === false);
  const incidencias: Incidencia[] = [];
  let pausas = f.transferencia.pausas;
  const id = nuevoId();
  if (noes.length) {
    const tipo = noes[0].tipo;
    const i = nuevaIncidencia(
      f,
      hallazgo(
        MOMENTOS_TRASIEGO[["inicio", "cincuenta", "final_previo"].indexOf(d.momento) + 1],
        tipo,
        `Control ${NOMBRE_MOMENTO[d.momento]}: No en ${noes.map((x) => x.texto.toLowerCase()).join(", ")}.`,
        MENSAJES_HALLAZGO[tipo] ?? "Detener físicamente y proteger los tanques.",
        `Lectura ${d.lectura} L a las ${d.hora.slice(11)}`,
      ),
      d.hora,
      ctx,
    );
    incidencias.push(i);
    if (!pausaAbierta(f)) pausas = [...pausas, { id: nuevoId(), inicio: d.hora, incidenciaId: i.id, motivo: i.hallazgo.hecho, reanudacion: null }];
  }
  const c: ControlTrasiego = {
    id,
    momento: d.momento,
    tipo: "control",
    hora: d.hora,
    lectura: d.lectura.trim(),
    respuestas: { ...d.respuestas },
    motivo: "",
    ...(d.recontrolDe ? { recontrolDe: d.recontrolDe } : {}),
    ...(incidencias[0] ? { incidenciaId: incidencias[0].id } : {}),
    registro: { por: ctx.por, fecha: ctx.ahoraISO },
  };
  const ficha = { ...f, transferencia: { ...f.transferencia, controles: [...f.transferencia.controles, c], pausas } };
  return { ficha, incidencias };
}

/** «Registrar control omitido»: No realizado con motivo (no se reconstruye una observación pasada). */
export function registrarOmitido(f: FichaTrasiego, d: { momento: MomentoControl; motivo: string }, ctx: ContextoTra): { ficha: FichaTrasiego; incidencias: Incidencia[] } {
  if (!f.transferencia.inicio) throw new Error("Primero registre el inicio");
  if (!d.motivo.trim()) throw new Error("Indique el motivo del control omitido");
  const i = nuevaIncidencia(
    f,
    hallazgo(MOMENTOS_TRASIEGO[["inicio", "cincuenta", "final_previo"].indexOf(d.momento) + 1], "Control omitido", `Control ${NOMBRE_MOMENTO[d.momento]} no realizado: ${d.motivo.trim()}.`, MENSAJES_HALLAZGO["Control omitido"]),
    ctx.ahoraLocal,
    ctx,
  );
  const c: ControlTrasiego = {
    id: nuevoId(),
    momento: d.momento,
    tipo: "no_realizado",
    hora: ctx.ahoraLocal,
    lectura: "",
    respuestas: { descargaEstable: null, sinCaidaLibre: null, sinSalpicaduras: null, conexionesSinAnomalias: null },
    motivo: d.motivo.trim(),
    incidenciaId: i.id,
    registro: { por: ctx.por, fecha: ctx.ahoraISO },
  };
  return { ficha: { ...f, transferencia: { ...f.transferencia, controles: [...f.transferencia.controles, c] } }, incidencias: [i] };
}

/** «Confirmar reanudación»: hora real, autorización y verificación. */
export function confirmarReanudacion(f: FichaTrasiego, d: { hora: FechaHora; autorizacion: string; verificacion: string }, ctx: Pick<ContextoTra, "ahoraLocal" | "ahoraISO" | "por">): FichaTrasiego {
  const p = pausaAbierta(f);
  if (!p) throw new Error("No hay una pausa abierta");
  if (aMinutos(d.hora) === null) throw new Error("Indique la hora real de la reanudación");
  if (futuro(d.hora, ctx.ahoraLocal)) throw new Error("La hora no puede ser futura");
  if (aMinutos(d.hora)! < aMinutos(p.inicio)!) throw new Error("La reanudación es anterior a la parada");
  if (!d.verificacion.trim()) throw new Error("Registre el resultado de la verificación");
  return {
    ...f,
    transferencia: {
      ...f.transferencia,
      pausas: f.transferencia.pausas.map((x) => (x.id === p.id ? { ...x, reanudacion: { hora: d.hora, autorizacion: d.autorizacion.trim(), verificacion: d.verificacion.trim(), registro: { por: ctx.por, fecha: ctx.ahoraISO } } } : x)),
    },
  };
}

/** Último control vigente de cada momento (un recontrol reemplaza al anterior en la vista, sin borrarlo). */
export function controlDe(f: FichaTrasiego, m: MomentoControl): ControlTrasiego | null {
  const l = f.transferencia.controles.filter((c) => c.momento === m);
  return l[l.length - 1] ?? null;
}

// ─────────────────────────────────────────
// 06 · Cierre
// ─────────────────────────────────────────
export interface CalculoCierre {
  real: number | null;
  diferencia: number | null;
  duracion: number | null;
  intervaloCierre: number | null;
}

export function calculoCierre(f: FichaTrasiego): CalculoCierre {
  const c = f.cierre;
  if (c.noEjecutado) return { real: 0, diferencia: null, duracion: null, intervaloCierre: null };
  const ini = lectura(f.transferencia.lecturaInicial);
  const fin = lectura(c.lecturaFinal);
  const prog = litros(f.tanques.programadoL);
  const real = ini !== null && fin !== null && fin >= ini ? redondear(fin - ini, 3) : null;
  return {
    real,
    diferencia: real !== null && prog !== null ? redondear(real - prog, 3) : null,
    duracion: minutosEntre(f.transferencia.inicioReal, c.finFlujo),
    intervaloCierre: minutosEntre(c.finFlujo, c.cierreReceptor),
  };
}

export function faltantesCierre(f: FichaTrasiego, ahoraLocal: FechaHora): string[] {
  const c = f.cierre;
  const r: string[] = [];
  if (c.registro) return ["Ya se envió a Calidad"];
  if (c.noEjecutado) {
    if (!c.motivoNoEjecutado.trim()) r.push("Indique por qué no circuló vino (No ejecutado)");
    return r;
  }
  const t = f.transferencia;
  if (!t.inicio) r.push("No hay inicio registrado: si no circuló vino, use «No ejecutado»");
  if (aMinutos(c.finFlujo) === null) r.push("Indique la hora real del fin del flujo");
  else if (futuro(c.finFlujo, ahoraLocal)) r.push("El fin del flujo no puede ser futuro");
  else if (t.inicioReal && aMinutos(c.finFlujo)! < aMinutos(t.inicioReal)!) r.push("Cronología incoherente: el fin es anterior al inicio");
  const fin = lectura(c.lecturaFinal);
  const u = ultimaLectura(f);
  if (fin === null) r.push("Indique la lectura final del contador (L)");
  else if (u !== null && fin < u) r.push(`Lectura decreciente: ${L(fin)} es menor que la última (${L(u)})`);
  if (c.ceseFlujo !== true) r.push("Confirme el cese del flujo");
  if (aMinutos(c.cierreReceptor) === null) r.push("Indique la hora real del cierre del receptor");
  else if (futuro(c.cierreReceptor, ahoraLocal)) r.push("El cierre no puede ser futuro");
  else if (c.finFlujo && aMinutos(c.cierreReceptor)! < aMinutos(c.finFlujo)!) r.push("Cronología incoherente: el cierre es anterior al fin del flujo");
  if (c.receptorCerrado === null) r.push("Indique si el receptor quedó cerrado");
  if (!c.origenProtegido) r.push("Indique si el origen quedó protegido (o No aplica)");
  if ((c.receptorCerrado === false || c.origenProtegido === "no") && !c.observaciones.trim()) r.push("Registre la protección indicada por Calidad, la causa y el responsable");
  const k = calculoCierre(f);
  if (k.diferencia !== null && Math.abs(k.diferencia) > 1e-9 && !c.motivoDiferencia.trim()) r.push("Indique el motivo de la diferencia frente al plan");
  return r;
}

/** «Enviar a Calidad»: guarda el cierre físico y genera los movimientos con el volumen real. */
export function enviarACalidad(f: FichaTrasiego, ctx: Pick<ContextoTra, "ahoraLocal" | "ahoraISO" | "por"> & { usuario: UsuarioMovimiento; codigoOrigen: string; codigoReceptor: string }): { ficha: FichaTrasiego; movimientos: Movimiento[] } {
  const falta = faltantesCierre(f, ctx.ahoraLocal);
  if (falta.length) throw new Error(falta[0]);
  const k = calculoCierre(f);
  const movimientos: Movimiento[] = [];
  if (!f.cierre.noEjecutado && k.real !== null && k.real > 0) {
    const base = {
      lotes: [{ loteId: f.identificacion.loteId, codigoLote: f.identificacion.codigoLote }],
      horaHecho: f.cierre.finFlujo.slice(11),
      fuenteVolumen: `Contador ${f.transferencia.lecturaInicial} → ${f.cierre.lecturaFinal} L`,
      usuario: ctx.usuario,
      fecha: aISO(f.cierre.finFlujo) || ctx.ahoraISO,
      ...(f.demo ? { demo: true } : {}),
    };
    const ref = f.codigo ? `${f.codigo} · ` : "";
    movimientos.push(
      { ...base, id: `tra-${f.id}-salida`, tanqueId: f.tanques.origenId, tipo: "salida", litros: k.real, origen: { modulo: "trasiego", operacionId: f.id, referenciaId: "salida", detalle: `${ref}Trasiego a ${ctx.codigoReceptor}` } },
      { ...base, id: `tra-${f.id}-entrada`, tanqueId: f.tanques.receptorId, tipo: "entrada", litros: k.real, origen: { modulo: "trasiego", operacionId: f.id, referenciaId: "entrada", detalle: `${ref}Trasiego desde ${ctx.codigoOrigen}` } },
    );
  }
  return {
    ficha: { ...f, cierre: { ...f.cierre, registro: { por: ctx.por, fecha: ctx.ahoraISO }, volumenRealL: k.real, movimientoIds: movimientos.map((m) => m.id) } },
    movimientos,
  };
}

// ─────────────────────────────────────────
// 07 · Revisión
// ─────────────────────────────────────────
const MOMENTOS: MomentoControl[] = ["inicio", "cincuenta", "final_previo"];

/** Desviaciones u omisiones: con alguna, no se cierra Conforme. */
export function desviacionesTrasiego(f: FichaTrasiego, incidencias: Incidencia[]): string[] {
  const d: string[] = [];
  if (f.cierre.noEjecutado) d.push("No ejecutado: no circuló vino");
  const cs = f.transferencia.controles;
  const conNo = cs.filter((c) => c.tipo === "control" && RESPUESTAS.some((x) => c.respuestas[x.clave] === false));
  if (conNo.length) d.push(`${conNo.length} control(es) con respuesta No`);
  const omitidos = cs.filter((c) => c.tipo === "no_realizado");
  if (omitidos.length) d.push(`${omitidos.length} control(es) omitido(s)`);
  if (!f.cierre.noEjecutado) {
    const faltan = MOMENTOS.filter((m) => !cs.some((c) => c.momento === m));
    if (faltan.length) d.push(`Control sin registrar: ${faltan.map((m) => NOMBRE_MOMENTO[m]).join(", ")}`);
  }
  if (f.transferencia.pausas.length) d.push(`${f.transferencia.pausas.length} pausa(s) por incidencia`);
  if (f.cierre.receptorCerrado === false) d.push("Receptor no cerrado");
  if (f.cierre.origenProtegido === "no") d.push("Origen no protegido");
  const propias = incidencias.filter((i) => i.modulo === "trasiego" && i.operacionId === f.id);
  if (propias.length) d.push(`${propias.length} incidencia(s): ${propias.map((i) => `${i.codigo} (${NOMBRE_ESTADO_INCIDENCIA[i.estado].toLowerCase()})`).join(", ")}`);
  return d;
}

export interface DatosEvaluacionTra {
  resultado: ResultadoTrasiego | "";
  fundamento: string;
  evidencia: string;
  disposicion: "continuar" | "retener" | "";
  destino: string;
  responsable: string;
  proximaRevision: string;
  firma: FirmaRol;
}

/** Lo que falta para guardar (o, con `cerrar`, para «Aprobar y cerrar»). */
export function faltantesEvaluacionTra(f: FichaTrasiego, d: DatosEvaluacionTra, incidencias: Incidencia[], cerrar: boolean): string[] {
  const r: string[] = [];
  if (!f.cierre.registro) r.push("Primero envíe el cierre físico a Calidad (pantalla 06)");
  if (f.revision.cierre) r.push("La operación ya está cerrada");
  if (!d.resultado) r.push("Elija el resultado operativo");
  const desv = desviacionesTrasiego(f, incidencias);
  if (d.resultado === "conforme" && desv.length) r.push("No se cierra Conforme con desviación u omisión");
  if (d.resultado === "no_ejecutado" && !f.cierre.noEjecutado) r.push("«No ejecutado» solo si no circuló vino");
  if (f.cierre.noEjecutado && d.resultado && d.resultado !== "no_ejecutado" && d.resultado !== "pendiente") r.push("Sin vino transferido, el resultado es «No ejecutado» o «Pendiente»");
  if (!d.fundamento.trim()) r.push("Escriba el fundamento");
  if (!d.disposicion) r.push("Elija la disposición del lote");
  if (d.disposicion === "continuar" && !d.destino.trim()) r.push("Indique el destino");
  if (d.disposicion === "retener" && (!d.responsable.trim() || !d.proximaRevision)) r.push("Retenido: indique responsable y próxima revisión");
  if (!d.firma.nombre.trim() || d.firma.rol !== "Calidad") r.push("Falta la firma del revisor de Calidad");
  if (cerrar) {
    if (d.resultado === "pendiente") r.push("Con resultado Pendiente no se cierra");
    const abiertas = incidencias.filter((i) => i.modulo === "trasiego" && i.operacionId === f.id && i.estado === "abierta");
    if (abiertas.length) r.push(`Hay incidencias abiertas: ${abiertas.map((i) => i.codigo).join(", ")}`);
  }
  return r;
}

export function registrarEvaluacionTra(f: FichaTrasiego, d: DatosEvaluacionTra, incidencias: Incidencia[], cerrar: boolean): FichaTrasiego {
  const falta = faltantesEvaluacionTra(f, d, incidencias, cerrar);
  if (falta.length) throw new Error(falta[0]);
  const e: EvaluacionTrasiego = {
    id: nuevoId(),
    resultado: d.resultado as ResultadoTrasiego,
    fundamento: d.fundamento.trim(),
    evidencia: d.evidencia.trim(),
    disposicion: d.disposicion as "continuar" | "retener",
    destino: d.destino.trim(),
    responsable: d.responsable.trim(),
    proximaRevision: d.proximaRevision,
    desviaciones: desviacionesTrasiego(f, incidencias),
    firma: d.firma,
  };
  return { ...f, revision: { ...f.revision, evaluaciones: [...f.revision.evaluaciones, e], cierre: cerrar ? { firma: d.firma } : f.revision.cierre } };
}

export function faltantesAV(d: Omit<SeguimientoAV, "id" | "registro">): string[] {
  const r: string[] = [];
  const conResultado = d.resultado.trim() !== "";
  if (d.estado !== "pendiente" && !d.muestra.trim()) r.push("Indique el código de muestra");
  if ((d.estado === "disponible" || d.estado === "observado") && !conResultado) r.push("Con estado Disponible u Observado, registre el resultado del informe");
  if ((d.estado === "pendiente" || d.estado === "solicitado") && conResultado) r.push("Sin informe disponible, el resultado queda vacío (no cero)");
  if (conResultado) {
    if (validarNumero(d.resultado, { min: 0, max: 10 }).valor === null) r.push("Resultado en g/L como ácido acético no válido");
    if (!d.informe.trim() || !d.metodo.trim() || !d.laboratorio.trim() || !d.fechaAnalisis) r.push("Con resultado: informe, método, laboratorio y fecha de análisis");
  }
  if (d.especificacion.trim() && validarNumero(d.especificacion, { min: 0, max: 10, minExclusivo: true }).valor === null) r.push("Especificación no válida");
  return r;
}

/** Agrega un registro de acidez volátil (los anteriores se conservan). */
export function agregarAV(f: FichaTrasiego, d: Omit<SeguimientoAV, "id" | "registro">, por: FirmaHecho, ahora: string): FichaTrasiego {
  const falta = faltantesAV(d);
  if (falta.length) throw new Error(falta[0]);
  return { ...f, revision: { ...f.revision, av: [...f.revision.av, { ...d, id: nuevoId(), registro: { por, fecha: ahora } }] } };
}

/** Evaluación de un resultado de acidez volátil (sin especificación vigente no se evalúa). */
export function evaluacionAV(a: Pick<SeguimientoAV, "resultado" | "especificacion" | "estado">): string {
  const v = validarNumero(a.resultado, { min: 0 }).valor;
  if (v === null) return "Pendiente: sin resultado (vacío, no cero)";
  if (a.estado === "observado") return "Observado: resultado discordante";
  const e = validarNumero(a.especificacion, { min: 0, minExclusivo: true }).valor;
  if (e === null) return "Sin especificación vigente de Calidad: no se evalúa";
  return v <= e ? "Dentro de especificación" : "Fuera de especificación: retener para Enología";
}

// ─────────────────────────────────────────
// Estado y navegación
// ─────────────────────────────────────────
export function estadoDerivado(f: FichaTrasiego): EstadoTrasiego {
  if (f.revision.cierre) return "cerrada";
  if (f.cierre.registro) return f.cierre.noEjecutado ? "no_ejecutado" : "pendiente_evaluacion";
  if (aMinutos(f.cierre.finFlujo) !== null && f.transferencia.inicio) return "finalizacion_fisica";
  if (pausaAbierta(f)) return "pausada";
  if (f.transferencia.inicio) return "en_ejecucion";
  return f.validacion ? "preparacion_validada" : "borrador";
}

export function pantallaMaxima(f: FichaTrasiego, contadorVigente: boolean | null): number {
  if (faltantesPantalla1(f).length) return 1;
  if (bloqueosPantalla2(f, contadorVigente).length) return 2;
  if (!f.validacion) return faltantesPantalla3(f).length ? 3 : 4;
  if (!f.cierre.registro) return 6;
  return 7;
}
