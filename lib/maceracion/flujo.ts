// ============================================================
// Flujo de las pantallas 04 a 07 de Maceración (funciones puras).
// Cada acción devuelve la ficha nueva y, aparte, las incidencias y los
// movimientos de tanque que el llamador guarda. Los hechos reales se
// registran aunque sean tardíos o estén fuera de rango: la desviación
// queda como incidencia, nunca se inventa ni se corrige un valor.
// ============================================================
import type { Instrumento } from "@/lib/catalogos/tipos";
import { estadoInstrumento, litros } from "@/lib/catalogos/reglas";
import type { Movimiento, UsuarioMovimiento } from "@/lib/movimientos/tipos";
import { crearIncidencia, type FirmaHecho, type Hallazgo, type Incidencia } from "@/lib/operacion/incidencias";
import { nuevoId } from "@/lib/recepcion/borrador";
import { formatear, redondear, validarNumero } from "@/lib/recepcion/validacion";
import { minutosDe } from "./perfil";
import { capacidad } from "./reglas";
import { CONDICIONES_RECIPIENTE, INCIDENCIA_POR_CONDICION, MOMENTOS_MACERACION, TIPO_CONTACTO_NO_CONTROLADO } from "./textos";
import { aISO, aMinutos, evaluarTiempo, minutosEntre, NOMBRE_EVALUACION_TEMPORAL, sumarMinutos, textoFechaHora, textoMinutos, type FechaHora } from "./tiempo";
import type {
  ControlTemperatura,
  DisposicionProducto,
  EstadoMaceracion,
  EvaluacionMaceracion,
  Maceracion,
  ResultadoOperativo,
} from "./tipos";
import type { FirmaRol } from "@/lib/trituracion/tipos";

const L = (n: number) => `${formatear(n, 0, 0)} L`;
const FUENTE_TRITURACION = "Registro de trituración";

/** Contexto de una acción: hora local de la bodega, ISO, quién y las incidencias existentes. */
export interface ContextoAccion {
  ahoraLocal: FechaHora;
  ahoraISO: string;
  por: FirmaHecho;
  incidencias: Incidencia[];
}

export interface ResultadoAccion {
  maceracion: Maceracion;
  incidencias: Incidencia[];
  movimientos: Movimiento[];
}

export function hallazgo(momento: number, tipo: string, hecho: string, accion: string, original = ""): Hallazgo {
  return {
    momento: MOMENTOS_MACERACION[momento - 1],
    tipo,
    hecho,
    cantidadConocida: "",
    cantidadIncierta: false,
    detalleIncierta: "",
    accionInmediata: accion,
    contencion: "",
    fotoIds: [],
    original,
  };
}

/** Crea varias incidencias con códigos correlativos. */
export function crearVarias(m: Maceracion, hs: { h: Hallazgo; fecha: FechaHora }[], ctx: ContextoAccion): Incidencia[] {
  const todas = [...ctx.incidencias];
  const nuevas: Incidencia[] = [];
  for (const { h, fecha } of hs) {
    const r = crearIncidencia({ modulo: "maceracion", operacionId: m.id, hallazgo: h, fechaHecho: aISO(fecha) || ctx.ahoraISO }, ctx.por, todas, ctx.ahoraISO);
    if (!r.ok) throw new Error(r.error);
    const i = m.demo ? { ...r.incidencia, demo: true } : r.incidencia;
    todas.push(i);
    nuevas.push(i);
  }
  return nuevas;
}

function numero(t: string): number | null {
  if (!t.trim()) return null;
  const v = validarNumero(t, {});
  return v.valor ?? null;
}

// ─────────────────────────────────────────
// Estado y navegación
// ─────────────────────────────────────────
/** Estado según los hechos registrados (Cancelada se conserva). */
export function estadoDerivado(m: Maceracion): EstadoMaceracion {
  if (m.estado === "cancelada") return "cancelada";
  if (m.evaluaciones.length) return "evaluacion";
  if (m.separacion.registro) return "fin_fisico";
  if (m.inicio.registro) return aMinutos(m.separacion.inicio) !== null ? "en_separacion" : "en_contacto";
  return m.preparacion.validacion ? "preparacion_validada" : "borrador";
}

/** Última pantalla a la que se puede llegar con lo registrado. */
export function pantallaMaxima(m: Maceracion, p1Completa: boolean, p2Completa: boolean): number {
  if (m.separacion.registro) return 7;
  if (m.inicio.registro) return 6;
  if (!p1Completa) return 1;
  if (!p2Completa) return 2;
  // El contacto ya ocurrido se registra aunque falte la preparación (con incidencia).
  return m.preparacion.validacion || m.identificacion.contactoPrevio ? 4 : 3;
}

// ─────────────────────────────────────────
// Pantalla 04 · Inicio real y carga
// ─────────────────────────────────────────
/** Inicio propuesto: el contacto previo (pantalla 01) o la entrega de Trituración. */
export function inicioPropuesto(m: Maceracion, entregaTrituracion: { fecha: FechaHora; detalle: string } | null): Pick<Maceracion["inicio"], "primerContacto" | "fuente" | "detalleFuente"> | null {
  const cp = m.identificacion.contactoPrevio;
  if (cp) return { primerContacto: `${cp.fecha}T${cp.hora}`, fuente: cp.fuente, detalleFuente: cp.detalleFuente };
  if (entregaTrituracion) return { primerContacto: entregaTrituracion.fecha, fuente: FUENTE_TRITURACION, detalleFuente: entregaTrituracion.detalle };
  return null;
}

export function faltantesContacto(m: Maceracion, ahoraLocal: FechaHora): string[] {
  const i = m.inicio;
  const f: string[] = [];
  const futuro = (fh: FechaHora) => aMinutos(fh) !== null && aMinutos(ahoraLocal) !== null && aMinutos(fh)! > aMinutos(ahoraLocal)!;
  if (i.desconocido) {
    if (!i.motivoDesconocido.trim()) f.push("Explique por qué no se conoce la hora del primer contacto");
  } else {
    if (aMinutos(i.primerContacto) === null) f.push("Indique la fecha y hora real del primer contacto");
    else if (futuro(i.primerContacto)) f.push("El primer contacto no puede ser posterior a la hora actual");
    if (!i.fuente) f.push("Elija la fuente de la hora");
    else if (i.fuente !== FUENTE_TRITURACION && !i.detalleFuente.trim()) f.push("Escriba la referencia del soporte de la hora");
  }
  if (aMinutos(i.inicioCarga) === null || aMinutos(i.finCarga) === null) f.push("Indique el inicio y el fin de la carga");
  else if (futuro(i.inicioCarga) || futuro(i.finCarga)) f.push("La carga no puede registrarse con una hora futura");
  const c = litros(i.cantidadRealL);
  if (c === null) f.push("Indique la cantidad real cargada (L)");
  if (!i.metodoMedicion.trim()) f.push("Indique el método o soporte de medición");
  if (i.cierreConfirmado === null) f.push("Indique si se confirmaron cierre y venteos y el lote separado");
  return f;
}

/** Incoherencias de cronología (se guardan como dato observado, con incidencia). */
export function incoherenciasCarga(i: Maceracion["inicio"]): string[] {
  const e: string[] = [];
  if (minutosEntre(i.inicioCarga, i.finCarga) === null && aMinutos(i.inicioCarga) !== null && aMinutos(i.finCarga) !== null) e.push("el fin de la carga es anterior a su inicio");
  if (!i.desconocido && aMinutos(i.primerContacto) !== null && aMinutos(i.inicioCarga) !== null && aMinutos(i.inicioCarga)! < aMinutos(i.primerContacto)!)
    e.push("la carga empieza antes del primer contacto registrado");
  return e;
}

/** «Registrar contacto»: guarda el hecho y activa el seguimiento (estado En contacto). */
export function registrarContacto(m: Maceracion, ctx: ContextoAccion): ResultadoAccion {
  if (m.inicio.registro) throw new Error("El contacto ya está registrado");
  if (m.estado === "cancelada") throw new Error("La maceración está cancelada");
  const f = faltantesContacto(m, ctx.ahoraLocal);
  if (f.length) throw new Error(f[0]);
  const i = m.inicio;
  const cuando = i.desconocido ? i.inicioCarga : i.primerContacto;
  const hs: { h: Hallazgo; fecha: FechaHora }[] = [];
  if (!m.preparacion.validacion && !m.identificacion.contactoPrevio)
    hs.push({
      h: hallazgo(4, TIPO_CONTACTO_NO_CONTROLADO, "Contacto registrado sin la preparación validada (pantalla 03).", "Registrar el hecho y avisar a Calidad; completar las comprobaciones pendientes."),
      fecha: cuando,
    });
  if (i.desconocido)
    hs.push({
      h: hallazgo(4, "Omisión", `Hora del primer contacto desconocida: ${i.motivoDesconocido.trim()}. La duración queda no acreditada.`, "Registrar sin inventar la hora; avisar a Calidad."),
      fecha: cuando,
    });
  const inc = incoherenciasCarga(i);
  if (inc.length)
    hs.push({
      h: hallazgo(4, "Otro", `Cronología incoherente: ${inc.join("; ")}. Dato observado pendiente de aclaración.`, "Aclarar con el soporte; no se genera una duración ficticia.", `Contacto ${textoFechaHora(i.primerContacto)} · carga ${textoFechaHora(i.inicioCarga)} a ${textoFechaHora(i.finCarga)}`),
      fecha: cuando,
    });
  const c = capacidad(m);
  const real = litros(i.cantidadRealL);
  if (real !== null && c.disponible !== null && real > c.disponible + 1e-9)
    hs.push({
      h: hallazgo(4, "Capacidad", `Cantidad real cargada ${L(real)} mayor que la capacidad disponible ${L(c.disponible)}.`, "Avisar a Producción/Planta y Enología.", `${i.cantidadRealL} L`),
      fecha: i.finCarga,
    });
  if (i.cierreConfirmado === false)
    hs.push({ h: hallazgo(4, "Otro", "Cierre y venteos no confirmados o lote no separado al registrar el contacto.", "Revisar el tanque y confirmar."), fecha: cuando });
  const nuevas = crearVarias(m, hs, ctx);
  const x: Maceracion = {
    ...m,
    inicio: { ...i, primerContacto: i.desconocido ? "" : i.primerContacto, registro: { por: ctx.por, fecha: ctx.ahoraISO }, incidenciaIds: [...i.incidenciaIds, ...nuevas.map((n) => n.id)] },
  };
  return { maceracion: { ...x, estado: estadoDerivado(x) }, incidencias: nuevas, movimientos: [] };
}

// ─────────────────────────────────────────
// Pantalla 05 · Vigilancia
// ─────────────────────────────────────────
export function rangoTemperatura(valores: Record<string, string>): { min: number; max: number } | null {
  const min = numero(valores.temperaturaMin ?? "");
  const max = numero(valores.temperaturaMax ?? "");
  return min === null || max === null ? null : { min, max };
}

/** Controles en orden de hora real. */
export function controlesOrdenados(m: Maceracion): ControlTemperatura[] {
  return [...m.vigilancia.controles].sort((a, b) => (a.real || a.previsto).localeCompare(b.real || b.previsto));
}

/** Próximo control según la frecuencia del perfil (el primero, al inicio del contacto). */
export function proximoControl(m: Maceracion): FechaHora | null {
  const frec = minutosDe(m.parametros.perfil?.valores ?? {}, "frecuenciaControl");
  if (!m.inicio.registro || m.separacion.registro || frec === null) return null;
  const base = controlesOrdenados(m).filter((c) => !c.recontrolDe);
  const ult = base[base.length - 1];
  if (!ult) return m.inicio.primerContacto || null;
  return sumarMinutos(ult.tipo === "no_realizado" ? ult.previsto || ult.real : ult.real, frec);
}

export interface DatosControl {
  previsto: FechaHora;
  real: FechaHora;
  temperaturaC: string;
  punto: string;
  instrumento: Instrumento | null;
  condicion: string;
  detalleCondicion: string;
  recontrolDe: string;
}

export function faltantesControl(m: Maceracion, d: DatosControl, ahoraLocal: FechaHora, hoy: string): string[] {
  const f: string[] = [];
  if (!m.inicio.registro) f.push("Primero registre el contacto (pantalla 04)");
  if (m.separacion.registro) f.push("El fin físico ya está registrado");
  if (numero(d.temperaturaC) === null) f.push("Ingrese la temperatura medida (°C)");
  if (!d.punto.trim()) f.push("Indique el punto de medición");
  if (!d.instrumento) f.push("Elija el termómetro del catálogo");
  else if (!estadoInstrumento(d.instrumento, hoy).vigente) f.push(`${d.instrumento.codigo}: no verificado; use un instrumento vigente`);
  if (aMinutos(d.real) === null) f.push("Indique la fecha y hora real del control");
  else if (aMinutos(d.real)! > (aMinutos(ahoraLocal) ?? Infinity)) f.push("La hora real no puede ser futura");
  else if (m.inicio.primerContacto && aMinutos(d.real)! < aMinutos(m.inicio.primerContacto)!) f.push("La hora real es anterior al primer contacto");
  if (!(CONDICIONES_RECIPIENTE as readonly string[]).includes(d.condicion)) f.push("Elija la condición del recipiente");
  else if (d.condicion !== "Sin anomalías" && !d.detalleCondicion.trim()) f.push("Describa la condición observada");
  return f;
}

/** «Guardar control»: conserva la lectura; fuera de rango o con anomalía abre incidencia. */
export function agregarControl(m: Maceracion, d: DatosControl, ctx: ContextoAccion & { hoy: string }): ResultadoAccion {
  const f = faltantesControl(m, d, ctx.ahoraLocal, ctx.hoy);
  if (f.length) throw new Error(f[0]);
  const t = numero(d.temperaturaC)!;
  const rango = rangoTemperatura(m.parametros.perfil?.valores ?? {});
  const fuera = !!rango && (t < rango.min || t > rango.max);
  const hs: { h: Hallazgo; fecha: FechaHora }[] = [];
  if (fuera)
    hs.push({
      h: hallazgo(5, "Temperatura", `Temperatura ${formatear(t, 1, 0)} °C fuera del rango aprobado ${formatear(rango!.min, 1, 0)}–${formatear(rango!.max, 1, 0)} °C.`, "Avisar a Enología; registrar recontrol.", `${d.temperaturaC} °C`),
      fecha: d.real,
    });
  if (d.condicion !== "Sin anomalías")
    hs.push({ h: hallazgo(5, INCIDENCIA_POR_CONDICION[d.condicion] ?? "Otro", `Condición del recipiente: ${d.condicion}. ${d.detalleCondicion.trim()}`, "Contener y avisar a Enología."), fecha: d.real });
  const nuevas = crearVarias(m, hs, ctx);
  const c: ControlTemperatura = {
    id: nuevoId(),
    tipo: "control",
    previsto: d.previsto,
    real: d.real,
    temperaturaC: d.temperaturaC.trim(),
    punto: d.punto.trim(),
    instrumentoId: d.instrumento!.id,
    instrumentoCodigo: d.instrumento!.codigo,
    condicion: d.condicion,
    detalleCondicion: d.detalleCondicion.trim(),
    motivo: "",
    ...(d.recontrolDe ? { recontrolDe: d.recontrolDe } : {}),
    fueraDeRango: fuera,
    ...(nuevas[0] ? { incidenciaId: nuevas[0].id } : {}),
    registro: { por: ctx.por, fecha: ctx.ahoraISO },
  };
  return { maceracion: { ...m, vigilancia: { controles: [...m.vigilancia.controles, c] } }, incidencias: nuevas, movimientos: [] };
}

/** «No realizado»: una fila con el motivo (sin copiar lecturas ni escribir cero). */
export function registrarNoRealizado(m: Maceracion, d: { previsto: FechaHora; motivo: string }, ctx: ContextoAccion): ResultadoAccion {
  if (!m.inicio.registro || m.separacion.registro) throw new Error("Solo durante el contacto");
  if (!d.motivo.trim()) throw new Error("Indique el motivo del control no realizado");
  const fecha = d.previsto || ctx.ahoraLocal;
  const nuevas = crearVarias(m, [{ h: hallazgo(5, "Omisión", `Control de temperatura no realizado (previsto ${textoFechaHora(d.previsto)}): ${d.motivo.trim()}.`, "Registrar el motivo y avisar a Enología."), fecha }], ctx);
  const c: ControlTemperatura = {
    id: nuevoId(),
    tipo: "no_realizado",
    previsto: d.previsto,
    real: ctx.ahoraLocal,
    temperaturaC: "",
    punto: "",
    instrumentoId: "",
    instrumentoCodigo: "",
    condicion: "",
    detalleCondicion: "",
    motivo: d.motivo.trim(),
    fueraDeRango: false,
    incidenciaId: nuevas[0].id,
    registro: { por: ctx.por, fecha: ctx.ahoraISO },
  };
  return { maceracion: { ...m, vigilancia: { controles: [...m.vigilancia.controles, c] } }, incidencias: nuevas, movimientos: [] };
}

/** Intervalos sin control mayores que la frecuencia del perfil (desde el contacto hasta `hasta`). */
export function intervalosSinControl(m: Maceracion, hasta: FechaHora): { desde: FechaHora; hasta: FechaHora; minutos: number }[] {
  const frec = minutosDe(m.parametros.perfil?.valores ?? {}, "frecuenciaControl");
  if (frec === null || !m.inicio.primerContacto || aMinutos(hasta) === null) return [];
  const puntos = [m.inicio.primerContacto, ...controlesOrdenados(m).filter((c) => c.tipo === "control").map((c) => c.real), hasta].filter((x) => aMinutos(x) !== null);
  const r: { desde: FechaHora; hasta: FechaHora; minutos: number }[] = [];
  for (let k = 1; k < puntos.length; k++) {
    const d = minutosEntre(puntos[k - 1], puntos[k]);
    if (d !== null && d > frec) r.push({ desde: puntos[k - 1], hasta: puntos[k], minutos: d });
  }
  return r;
}

// ─────────────────────────────────────────
// Pantalla 06 · Separación y fin físico
// ─────────────────────────────────────────
export interface ContextoFin {
  /** Contenido actual del tanque de maceración según los movimientos (L). */
  contenidoTanqueL: number;
  codigoTanque: string;
  codigoReceptor: string;
  /** Usuario del movimiento. */
  usuario: UsuarioMovimiento;
}

/** Litros de sólidos = contenido del tanque − líquido declarado (null si no cuadra). */
export function solidosRestantes(contenidoL: number, liquidoL: number | null): number | null {
  if (liquidoL === null) return null;
  const r = redondear(contenidoL - liquidoL, 3);
  return r < 0 ? null : r;
}

export function faltantesFin(m: Maceracion, ahoraLocal: FechaHora, contenidoTanqueL: number): string[] {
  const s = m.separacion;
  const f: string[] = [];
  const ahora = aMinutos(ahoraLocal) ?? Infinity;
  if (!m.inicio.registro) f.push("Primero registre el contacto (pantalla 04)");
  if (!s.equipoId) f.push("Elija el equipo de separación");
  if (!s.receptorId) f.push("Elija el tanque receptor");
  if (aMinutos(s.inicio) === null) f.push("Indique el inicio físico de la separación");
  else if (aMinutos(s.inicio)! > ahora) f.push("El inicio de la separación no puede ser futuro");
  if (!s.metodo) f.push("Elija el método de separación");
  if (aMinutos(s.fin) === null) f.push("Indique el fin físico del contacto");
  else if (aMinutos(s.fin)! > ahora) f.push("El fin físico no puede ser futuro");
  else if (aMinutos(s.inicio) !== null && aMinutos(s.fin)! < aMinutos(s.inicio)!) f.push("El fin físico es anterior al inicio de la separación");
  if (!s.verificadorId) f.push("Elija quién verifica el fin físico");
  if (s.completa === null) f.push("Indique si la separación está completa");
  if (s.completa === false) f.push("Separación incompleta: el conteo sigue abierto (no se cierra el reloj)");
  const liq = litros(s.liquidoL);
  if (liq === null) f.push("Indique los litros de líquido entregados al receptor");
  else if (liq > contenidoTanqueL + 1e-9) f.push(`El líquido (${L(liq)}) supera el contenido del tanque según movimientos (${L(contenidoTanqueL)})`);
  if (!s.fuenteLiquido.trim()) f.push("Indique la fuente del volumen de líquido");
  const sol = solidosRestantes(contenidoTanqueL, liq);
  if (sol !== null && sol > 0) {
    if (!s.destinoSolidos.trim()) f.push("Indique el destino de los sólidos");
    if (!s.responsableSolidos.trim()) f.push("Indique el responsable de los sólidos");
  }
  return f;
}

/**
 * Movimientos del fin físico: salida del líquido del tanque, entrada al
 * receptor y, si queda resto, salida de sólidos. `sufijo` distingue los
 * que reemplazan a otros tras una corrección.
 */
export function movimientosFin(m: Maceracion, liq: number, sol: number, contenidoL: number, ctx: ContextoAccion & Omit<ContextoFin, "contenidoTanqueL">, sufijo = ""): Movimiento[] {
  const s = m.separacion;
  const lotes = [{ loteId: m.identificacion.loteId, codigoLote: m.identificacion.codigoLote }];
  const base = {
    lotes,
    horaHecho: s.fin.slice(11),
    usuario: ctx.usuario,
    fecha: aISO(s.fin) || ctx.ahoraISO,
    ...(m.demo ? { demo: true } : {}),
  };
  const ref = m.codigo ? `${m.codigo} · ` : "";
  const origen = (referenciaId: string, detalle: string) => ({ modulo: "maceracion" as const, operacionId: m.id, referenciaId, detalle });
  const movimientos: Movimiento[] = [
    {
      ...base,
      id: `mac-${m.id}-liquido-salida${sufijo}`,
      tanqueId: m.identificacion.tanqueId,
      tipo: "salida",
      litros: liq,
      origen: origen("liquido", `${ref}Separación: líquido a ${ctx.codigoReceptor}`),
      fuenteVolumen: s.fuenteLiquido.trim(),
    },
    {
      ...base,
      id: `mac-${m.id}-liquido-entrada${sufijo}`,
      tanqueId: s.receptorId,
      tipo: "entrada",
      litros: liq,
      origen: origen("liquido", `${ref}Separación: líquido desde ${ctx.codigoTanque}`),
      fuenteVolumen: s.fuenteLiquido.trim(),
    },
  ];
  if (sol > 0)
    movimientos.push({
      ...base,
      id: `mac-${m.id}-solidos${sufijo}`,
      tanqueId: m.identificacion.tanqueId,
      tipo: "salida",
      litros: sol,
      origen: origen("solidos", `${ref}Salida de sólidos → ${s.destinoSolidos.trim()} (responsable: ${s.responsableSolidos.trim()})`),
      fuenteVolumen: `Resto del tanque según movimientos (${L(contenidoL)} − ${L(liq)} de líquido)`,
    });
  return movimientos;
}

/** «Registrar fin físico»: guarda el fin real aunque incumpla el tiempo, vacía el tanque y exige evaluación. */
export function registrarFinFisico(m: Maceracion, ctx: ContextoAccion & ContextoFin): ResultadoAccion {
  if (m.separacion.registro) throw new Error("El fin físico ya está registrado");
  const f = faltantesFin(m, ctx.ahoraLocal, ctx.contenidoTanqueL);
  if (f.length) throw new Error(f[0]);
  const s = m.separacion;
  const valores = m.parametros.perfil?.valores ?? {};
  const t = evaluarTiempo(m.inicio.primerContacto, s.fin, valores);
  const hs: { h: Hallazgo; fecha: FechaHora }[] = [];
  if (t.evaluacion === "despues")
    hs.push({ h: hallazgo(6, "Atraso", `Fin físico ${textoFechaHora(s.fin)}: ${t.minutos} min, después del máximo (${t.motivo}).`, "Registrar el fin real y exigir evaluación de Calidad.", `${t.minutos} min`), fecha: s.fin });
  if (t.evaluacion === "antes")
    hs.push({ h: hallazgo(6, "Otro", `Fin físico ${textoFechaHora(s.fin)}: ${t.minutos} min, antes del mínimo (${t.motivo}).`, "Registrar el fin real y exigir evaluación de Calidad.", `${t.minutos} min`), fecha: s.fin });
  if (t.evaluacion === "no_acreditada" && !m.inicio.desconocido)
    hs.push({ h: hallazgo(6, "Omisión", `Duración no acreditada: ${t.motivo}.`, "Registrar sin duración ficticia; exigir evaluación."), fecha: s.fin });
  if (!s.decision.firma.nombre.trim())
    hs.push({ h: hallazgo(6, "Omisión", "Separación registrada sin la decisión firmada de Enología.", "Avisar a Enología y a Calidad."), fecha: s.inicio });
  const nuevas = crearVarias(m, hs, ctx);

  const liq = litros(s.liquidoL)!;
  const sol = solidosRestantes(ctx.contenidoTanqueL, liq) ?? 0;
  const movimientos = movimientosFin(m, liq, sol, ctx.contenidoTanqueL, ctx);

  const x: Maceracion = {
    ...m,
    separacion: {
      ...s,
      registro: { por: ctx.por, fecha: ctx.ahoraISO },
      duracionMin: t.minutos,
      evaluacionTemporal: t.evaluacion,
      solidosL: sol,
      movimientoIds: movimientos.map((mv) => mv.id),
      incidenciaIds: [...s.incidenciaIds, ...nuevas.map((n) => n.id)],
    },
  };
  return { maceracion: { ...x, estado: estadoDerivado(x) }, incidencias: nuevas, movimientos };
}

// ─────────────────────────────────────────
// Pantalla 07 · Evaluación
// ─────────────────────────────────────────
/** Desviaciones a la vista: con alguna, el resultado no puede ser «Conforme». */
export function desviaciones(m: Maceracion, incidencias: Incidencia[]): string[] {
  const d: string[] = [];
  const valores = m.parametros.perfil?.valores ?? {};
  const t = evaluarTiempo(m.inicio.primerContacto, m.separacion.fin, valores);
  if (!m.separacion.registro) d.push("Fin físico sin registrar");
  else if (t.evaluacion !== "dentro") d.push(`Evaluación temporal: ${NOMBRE_EVALUACION_TEMPORAL[t.evaluacion].toLowerCase()} (${t.minutos !== null ? `${textoMinutos(t.minutos)}; ` : ""}${t.motivo})`);
  if (!m.preparacion.validacion) d.push("Contacto sin la preparación validada");
  const cs = m.vigilancia.controles;
  const fuera = cs.filter((c) => c.fueraDeRango).length;
  if (fuera) d.push(`${fuera} control(es) de temperatura fuera de rango`);
  const nr = cs.filter((c) => c.tipo === "no_realizado").length;
  if (nr) d.push(`${nr} control(es) no realizado(s)`);
  const anom = cs.filter((c) => c.tipo === "control" && c.condicion && c.condicion !== "Sin anomalías").length;
  if (anom) d.push(`${anom} control(es) con anomalía del recipiente`);
  if (m.separacion.fin) {
    const sin = intervalosSinControl(m, m.separacion.fin);
    if (sin.length) d.push(`${sin.length} intervalo(s) sin control mayor(es) que la frecuencia del perfil`);
  }
  const propias = incidencias.filter((i) => i.modulo === "maceracion" && i.operacionId === m.id);
  if (propias.length) d.push(`${propias.length} incidencia(s): ${propias.map((i) => `${i.codigo} (${i.hallazgo.tipo})`).join(", ")}`);
  return d;
}

export interface DatosEvaluacion {
  resultado: ResultadoOperativo | "";
  fundamento: string;
  disposicion: DisposicionProducto | "";
  responsableSeguimiento: string;
  seguimiento: string;
  firma: FirmaRol;
}

export function faltantesEvaluacion(m: Maceracion, d: DatosEvaluacion, incidencias: Incidencia[]): string[] {
  const f: string[] = [];
  if (!m.separacion.registro) f.push("Primero registre el fin físico (pantalla 06)");
  if (!d.resultado) f.push("Elija el resultado operativo");
  if (d.resultado === "conforme" && desviaciones(m, incidencias).length) f.push("«Conforme» solo sin desviaciones: elija Desviación evaluada o Pendiente de evaluación");
  if (!d.fundamento.trim()) f.push("Escriba el fundamento de la evaluación");
  if (!d.disposicion) f.push("Elija la disposición del producto");
  if ((d.disposicion === "retener" || d.resultado === "pendiente") && !d.responsableSeguimiento.trim()) f.push("Indique el responsable del seguimiento");
  if (!d.firma.nombre.trim()) f.push("Falta la firma de Calidad");
  return f;
}

/** «Guardar evaluación»: se agrega (las anteriores se conservan). */
export function registrarEvaluacion(m: Maceracion, d: DatosEvaluacion, incidencias: Incidencia[], ahoraISO: string): Maceracion {
  const f = faltantesEvaluacion(m, d, incidencias);
  if (f.length) throw new Error(f[0]);
  const e: EvaluacionMaceracion = {
    id: nuevoId(),
    resultado: d.resultado as ResultadoOperativo,
    fundamento: d.fundamento.trim(),
    disposicion: d.disposicion as DisposicionProducto,
    responsableSeguimiento: d.responsableSeguimiento.trim(),
    seguimiento: d.seguimiento.trim(),
    desviaciones: desviaciones(m, incidencias),
    firma: d.firma,
    fecha: ahoraISO,
  };
  const x = { ...m, evaluaciones: [...m.evaluaciones, e] };
  return { ...x, estado: estadoDerivado(x) };
}

export function ultimaEvaluacion(m: Maceracion): EvaluacionMaceracion | null {
  return m.evaluaciones[m.evaluaciones.length - 1] ?? null;
}
