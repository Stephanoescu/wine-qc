// ============================================================
// Reglas de las pantallas 01 a 03 de Maceración (funciones puras).
// «Inicio ordinario» = la maceración que comienza con la preparación
// validada; un contacto que ya ocurrió se registra igual (con incidencia).
// ============================================================
import { referenciaVigente, estadoInstrumento, litros } from "@/lib/catalogos/reglas";
import type { Equipo, Instrumento, Tanque } from "@/lib/catalogos/tipos";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import type { Movimiento } from "@/lib/movimientos/tipos";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { esVigente, type PerfilParametros } from "@/lib/operacion/perfiles";
import { nuevoId } from "@/lib/recepcion/borrador";
import { esLegacy, type LoteAlmacenado, type LoteV2 } from "@/lib/recepcion/tipos";
import { formatear, redondear, validarNumero } from "@/lib/recepcion/validacion";
import type { RegistroTrituracion } from "@/lib/trituracion/tipos";
import { COMPROBACIONES, type ClaveComprobacion } from "./textos";
import type { ContactoPrevio, Maceracion, RespuestaComprobacion, VinculoEntrega } from "./tipos";
import { inicioVacio, separacionVacia } from "./vacios";

const L = (n: number) => `${formatear(n, 0, 0)} L`;

export function maceracionNueva(registradoPor: FirmaHecho, hoy: string, ahora: string): Maceracion {
  return {
    version: 1,
    id: nuevoId(),
    codigo: "",
    estado: "borrador",
    pantalla: 1,
    identificacion: {
      loteId: "",
      codigoLote: "",
      variedad: "",
      entrega: null,
      orden: "",
      productoId: "",
      campaniaId: "",
      fecha: hoy,
      fechaConfirmada: false,
      tanqueId: "",
      tanqueConfirmado: false,
      ejecutorId: "",
      registradoPor,
      identidadCoincide: null,
      contactoExistente: null,
      contactoPrevio: null,
    },
    parametros: {
      perfil: null,
      limiteRealL: "",
      limiteRealFuente: "",
      contenidoExistenteL: "",
      cargaPrevistaL: "",
      soporteCarga: "",
      reserva: { equipoId: "", receptorId: "", personal: "", confirmacion: { nombre: "", rol: "", fecha: "" } },
    },
    preparacion: { respuestas: {}, termometroId: "", relevoId: "", respaldoTemporizador: null, pruebasAlarma: [], validacion: null },
    inicio: inicioVacio(),
    vigilancia: { controles: [] },
    separacion: separacionVacia(),
    evaluaciones: [],
    metanol: [],
    creadoEn: "",
    updatedAt: ahora,
  };
}

// ─────────────────────────────────────────
// Pantalla 01
// ─────────────────────────────────────────
/** Lotes de Recepción que pueden macerarse: v2 LIBERADOS. */
export function lotesElegibles(lotes: LoteAlmacenado[]): LoteV2[] {
  return lotes.filter((l): l is LoteV2 => !esLegacy(l) && l.estado === "LIBERADO");
}

/** Entregas del registro de Trituración cerrado, agrupadas por tanque del catálogo. */
export function entregasDelLote(r: RegistroTrituracion | null, codigoTanque: (id: string) => string): Extract<VinculoEntrega, { tipo: "trituracion" }>[] {
  if (!r || r.estado === "EN_CURSO") return [];
  const porTanque = new Map<string, { ids: string[]; litros: number; partes: string[] }>();
  for (const e of r.entrega.entregas) {
    const l = litros(e.litros ?? "");
    if (!e.tanqueId || l === null) continue;
    const g = porTanque.get(e.tanqueId) ?? { ids: [], litros: 0, partes: [] };
    g.ids.push(e.id);
    g.litros = redondear(g.litros + l, 3);
    g.partes.push(`T${e.tanda}·${e.grupo} ${e.hora}`);
    porTanque.set(e.tanqueId, g);
  }
  return [...porTanque.entries()].map(([tanqueId, g]) => ({
    tipo: "trituracion",
    registroId: r.id,
    entregaIds: g.ids,
    tanqueId,
    litros: g.litros,
    descripcion: `Trituración de ${r.codigoLote} → ${codigoTanque(tanqueId)} · ${L(g.litros)} (${g.partes.join(", ")})`,
  }));
}

export function faltantesPantalla1(m: Maceracion): string[] {
  const i = m.identificacion;
  const f: string[] = [];
  if (!i.loteId) f.push("Elija el código de lote");
  if (!i.entrega) f.push("Elija la entrega de Trituración o escriba una referencia comprobable");
  else if (i.entrega.tipo === "manual" && !i.entrega.referencia.trim()) f.push("Escriba la referencia comprobable de la entrega");
  if (!i.orden.trim()) f.push("Indique la referencia de la orden");
  if (!i.productoId) f.push("Elija el producto");
  if (!i.campaniaId) f.push("Elija la campaña");
  if (!i.fecha || !i.fechaConfirmada) f.push("Confirme la fecha de operación");
  if (!i.tanqueId) f.push("Elija el tanque de maceración");
  else if (!i.tanqueConfirmado) f.push("Confirme el código físico del tanque");
  if (!i.ejecutorId) f.push("Elija el operario ejecutor");
  if (i.identidadCoincide === null) f.push("Indique si coinciden etiqueta, orden y entrega");
  if (i.identidadCoincide === false) f.push("La identidad no coincide: no se habilita un inicio ordinario");
  if (i.contactoExistente === null) f.push("Indique si ya hubo contacto (uva triturada en el tanque)");
  if (i.contactoExistente === true && !i.contactoPrevio) f.push("Registre la fecha y hora real del contacto y su fuente");
  return f;
}

/** Errores del formulario de contacto previo. */
export function erroresContactoPrevio(d: Pick<ContactoPrevio, "fecha" | "hora" | "fuente" | "detalleFuente">, ahoraLocal: { fecha: string; hora: string }): string[] {
  const e: string[] = [];
  if (!d.fecha) e.push("fecha");
  if (!/^\d{2}:\d{2}$/.test(d.hora)) e.push("hora real");
  if (!d.fuente) e.push("fuente de la hora");
  if (d.fuente && d.fuente !== "Registro de trituración" && !d.detalleFuente.trim()) e.push("referencia del soporte");
  if (d.fecha && d.hora && `${d.fecha} ${d.hora}` > `${ahoraLocal.fecha} ${ahoraLocal.hora}`) e.push("la hora real no puede ser posterior a la actual");
  return e;
}

// ─────────────────────────────────────────
// Pantalla 02
// ─────────────────────────────────────────
/** Contenido del tanque sin los movimientos de este lote (su entrega de Trituración es la carga; su maceración, la salida). */
export function contenidoOtrosLotes(tanqueId: string, loteId: string, movimientos: Movimiento[]): number {
  const ajenos = movimientos.filter((x) => !(x.lotes.some((l) => l.loteId === loteId) && (x.origen.modulo === "trituracion" || x.origen.modulo === "maceracion")));
  return contenidoTanque(tanqueId, ajenos).litros;
}

export interface Capacidad {
  limite: number | null;
  contenido: number | null;
  carga: number | null;
  disponible: number | null;
  suficiente: boolean;
}

export function capacidad(m: Maceracion): Capacidad {
  const limite = litros(m.parametros.limiteRealL);
  const t = m.parametros.contenidoExistenteL.trim();
  const contenido = t === "" ? null : validarNumero(t, { min: 0 }).valor;
  const carga = litros(m.parametros.cargaPrevistaL);
  const disponible = limite !== null && contenido !== null ? redondear(limite - contenido, 3) : null;
  return { limite, contenido, carga, disponible, suficiente: disponible !== null && carga !== null && carga <= disponible + 1e-9 };
}

export function faltantesPantalla2(m: Maceracion): string[] {
  const f: string[] = [];
  const p = m.parametros;
  if (p.contenidoExistenteL.trim() === "" || capacidad(m).contenido === null) f.push("Indique el contenido existente verificado (L)");
  if (litros(p.cargaPrevistaL) === null) f.push("Indique la carga prevista (L)");
  if (!p.soporteCarga.trim()) f.push("Indique el soporte de medición de la carga");
  return f;
}

/** Perfil copiado en la ficha y todavía aprobado y vigente. */
export function perfilVigente(m: Maceracion, perfiles: PerfilParametros[], hoy: string): boolean {
  const u = m.parametros.perfil;
  if (!u) return false;
  const p = perfiles.find((x) => x.id === u.perfilId);
  return !!p && esVigente(p, hoy) && p.version === u.version;
}

/** Motivos por los que el inicio ordinario queda bloqueado (pantallas 01 y 02). */
export function bloqueosInicioOrdinario(m: Maceracion, perfiles: PerfilParametros[], hoy: string): string[] {
  const b: string[] = [];
  if (m.identificacion.identidadCoincide !== true) b.push("La identidad del lote, orden y entrega no está confirmada");
  if (!m.parametros.perfil) b.push("Sin parámetros de maceración aprobados");
  else if (!perfilVigente(m, perfiles, hoy)) b.push(`El perfil ${m.parametros.perfil.codigo} v${m.parametros.perfil.version} ya no está aprobado y vigente`);
  const c = capacidad(m);
  if (c.limite === null) b.push("El límite real de trabajo del tanque no está acreditado en el catálogo");
  else if (c.disponible !== null && c.carga !== null && !c.suficiente) b.push(`Capacidad insuficiente: carga ${L(c.carga)} > disponible ${L(c.disponible)}`);
  if (!m.parametros.reserva.equipoId || !m.parametros.reserva.receptorId || !m.parametros.reserva.personal.trim()) b.push("Falta reservar equipo de separación, receptor y personal");
  else if (!m.parametros.reserva.confirmacion.nombre.trim()) b.push("Falta la confirmación de la reserva por Producción/Planta");
  return b;
}

// ─────────────────────────────────────────
// Pantalla 03
// ─────────────────────────────────────────
export interface ContextoPreparacion {
  perfiles: PerfilParametros[];
  hoy: string;
  termometro: Instrumento | null;
  equipo: Equipo | null;
  receptor: Tanque | null;
}

export function ultimaRespuesta(m: Maceracion, clave: ClaveComprobacion): RespuestaComprobacion | null {
  const l = m.preparacion.respuestas[clave];
  return l && l.length ? l[l.length - 1] : null;
}

/** Por qué no se puede responder «Sí» a una comprobación (null = se puede). */
export function motivoNoSi(m: Maceracion, clave: ClaveComprobacion, ctx: ContextoPreparacion): string | null {
  switch (clave) {
    case "identidad":
      return m.identificacion.identidadCoincide === true ? null : "La identidad no se confirmó en la pantalla 01";
    case "perfil":
      return perfilVigente(m, ctx.perfiles, ctx.hoy) ? null : "No hay perfil aprobado y vigente en la pantalla 02";
    case "capacidad": {
      const c = capacidad(m);
      if (c.limite === null) return "Límite real sin acreditar";
      return c.suficiente ? null : "Capacidad insuficiente o sin datos en la pantalla 02";
    }
    case "equipos": {
      const r = m.parametros.reserva;
      if (!r.confirmacion.nombre.trim()) return "Falta la reserva confirmada por Producción/Planta";
      if (!ctx.equipo) return "Falta el equipo de separación";
      if (!referenciaVigente(ctx.equipo, "limpieza", ctx.hoy).estado.vigente) return `${ctx.equipo.codigo}: limpieza no vigente en el catálogo`;
      if (!ctx.receptor) return "Falta el tanque receptor";
      return null;
    }
    case "termometro":
      if (!ctx.termometro) return "Elija el termómetro del catálogo";
      return estadoInstrumento(ctx.termometro, ctx.hoy).vigente ? null : `${ctx.termometro.codigo}: no verificado`;
    case "alarma": {
      const ult = m.preparacion.pruebasAlarma[m.preparacion.pruebasAlarma.length - 1];
      if (!ult) return "Pruebe la alarma con «Probar alarma»";
      if (!ult.recibido) return "La última prueba de alarma no se recibió";
      if (m.preparacion.respaldoTemporizador !== true) return "Confirme el temporizador de respaldo";
      return null;
    }
    case "personal":
      if (!m.identificacion.ejecutorId) return "Falta el operario ejecutor";
      if (!m.preparacion.relevoId) return "Elija el relevo";
      if (m.preparacion.relevoId === m.identificacion.ejecutorId) return "El relevo debe ser otra persona";
      return null;
    default:
      return null;
  }
}

/** Agrega una respuesta; la anterior se conserva (no se borra la respuesta inicial). */
export function registrarRespuesta(
  m: Maceracion,
  clave: ClaveComprobacion,
  datos: { respuesta: boolean; referencia: string; hallazgo: string },
  ctx: ContextoPreparacion,
  por: FirmaHecho,
  ahora: string,
): Maceracion {
  if (m.preparacion.validacion) throw new Error("La preparación ya está validada");
  if (datos.respuesta) {
    const motivo = motivoNoSi(m, clave, ctx);
    if (motivo) throw new Error(motivo);
    if (!datos.referencia.trim()) throw new Error("Registre la referencia de la comprobación");
  } else if (!datos.hallazgo.trim()) throw new Error("Describa el hallazgo");
  const r: RespuestaComprobacion = { id: nuevoId(), respuesta: datos.respuesta, referencia: datos.referencia.trim(), hallazgo: datos.hallazgo.trim(), por, fecha: ahora };
  return { ...m, preparacion: { ...m.preparacion, respuestas: { ...m.preparacion.respuestas, [clave]: [...(m.preparacion.respuestas[clave] ?? []), r] } } };
}

/** Lo que falta para «Validar preparación». */
export function faltantesValidacion(m: Maceracion, ctx: ContextoPreparacion): string[] {
  const f: string[] = [];
  for (const c of COMPROBACIONES) {
    const u = ultimaRespuesta(m, c.clave);
    if (!u) f.push(`Sin responder: ${c.texto}`);
    else if (!u.respuesta) f.push(`No: ${c.texto.toLowerCase()} (corrija y repita la comprobación)`);
    else {
      const motivo = motivoNoSi(m, c.clave, ctx);
      if (motivo) f.push(`${c.texto}: ${motivo}`);
    }
  }
  return f;
}

export function validarPreparacion(m: Maceracion, ctx: ContextoPreparacion, por: FirmaHecho, ahora: string): Maceracion {
  const f = faltantesValidacion(m, ctx);
  if (f.length) throw new Error(f[0]);
  return { ...m, estado: m.estado === "borrador" ? "preparacion_validada" : m.estado, preparacion: { ...m.preparacion, validacion: { por, fecha: ahora } } };
}
