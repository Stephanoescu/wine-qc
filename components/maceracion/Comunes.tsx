"use client";

import { getElemento } from "@/lib/catalogos/almacen";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import type { ContextoAccion } from "@/lib/maceracion/flujo";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { ahoraLocal, sumarMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import { localDeISO } from "@/components/operacion/Datos";
import { getRegistro } from "@/lib/trituracion/almacen";

/** Contexto de una acción, tomado al pulsar (no al dibujar). */
export function contexto(): ContextoAccion {
  return { ahoraLocal: ahoraLocal(), ahoraISO: new Date().toISOString(), por: usuarioRegistro(), incidencias: getIncidencias() };
}

export { Caja, CampoFechaHora, Grilla, localDeISO } from "@/components/operacion/Datos";

export function codigoTanque(id: string): string {
  return id ? getElemento("tanques", id)?.codigo ?? "—" : "—";
}

export function codigoEquipo(id: string): string {
  return id ? getElemento("equipos", id)?.codigo ?? "—" : "—";
}

export function contenidoActual(tanqueId: string): number {
  return tanqueId ? contenidoTanque(tanqueId, getMovimientos()).litros : 0;
}

/**
 * Fecha y hora de la entrega de Trituración vinculada (la primera hacia el tanque).
 * La fecha es la del registro; si la hora es menor que la de apertura, cruzó la medianoche.
 */
export function entregaTrituracion(m: Maceracion): { fecha: FechaHora; detalle: string } | null {
  const v = m.identificacion.entrega;
  if (!v || v.tipo !== "trituracion") return null;
  const r = getRegistro(v.registroId);
  if (!r) return null;
  const horas = r.entrega.entregas.filter((e) => v.entregaIds.includes(e.id) && /^\d{2}:\d{2}$/.test(e.hora)).map((e) => e.hora);
  if (!horas.length) return null;
  const hora = horas.sort()[0];
  const apertura = localDeISO(r.creadoEn);
  if (!apertura) return null;
  let fecha: FechaHora = `${apertura.slice(0, 10)}T${hora}`;
  if (hora < apertura.slice(11)) fecha = sumarMinutos(fecha, 24 * 60);
  return { fecha, detalle: v.descripcion };
}
