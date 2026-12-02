"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import type { ContextoAccion } from "@/lib/maceracion/flujo";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { ahoraLocal, sumarMinutos, textoFechaHora, type FechaHora } from "@/lib/maceracion/tiempo";
import { getRegistro } from "@/lib/trituracion/almacen";
import { inputBaseClasses } from "@/components/recepcion/WizardUI";

/** Contexto de una acción, tomado al pulsar (no al dibujar). */
export function contexto(): ContextoAccion {
  return { ahoraLocal: ahoraLocal(), ahoraISO: new Date().toISOString(), por: usuarioRegistro(), incidencias: getIncidencias() };
}

/** Fecha y hora local de la bodega a partir de un ISO guardado. */
export function localDeISO(iso: string): FechaHora {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : ahoraLocal(d);
}

/** Campo de solo lectura con aspecto de dato registrado (como en el boceto). */
export function Caja({
  etiqueta,
  children,
  auto = false,
  tono = "normal",
  span = false,
}: {
  etiqueta: string;
  children: React.ReactNode;
  /** «Automático»: calculado por la web. */
  auto?: boolean;
  tono?: "normal" | "ok" | "alerta" | "error";
  span?: boolean;
}) {
  const cls = {
    normal: "border-slate-300 bg-white text-marine",
    ok: "border-emerald-300 bg-emerald-50 text-emerald-900",
    alerta: "border-amber-300 bg-amber-50 text-amber-900",
    error: "border-red-300 bg-red-50 text-red-800",
  }[tono];
  return (
    <div className={`flex flex-col gap-1 min-w-0 ${span ? "sm:col-span-2" : ""}`}>
      <p className="text-sm font-bold text-marine">{etiqueta}</p>
      <div className={`px-4 py-2.5 rounded-xl border text-[15px] font-semibold break-words ${auto && tono === "normal" ? "bg-slate-50 border-slate-200 text-marine" : cls}`}>
        {auto && <span className="font-medium text-slate-500">Automático · </span>}
        {children}
      </div>
    </div>
  );
}

/** Rejilla de dos columnas del boceto (una en el celular). */
export function Grilla({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">{children}</div>;
}

/** Fecha y hora real («AAAA-MM-DDTHH:MM»), con la lectura en formato local debajo. */
export function CampoFechaHora({
  valor,
  onCambiar,
  etiqueta,
  requerido = false,
  ayuda,
  ahora,
}: {
  valor: FechaHora;
  onCambiar: (v: FechaHora) => void;
  etiqueta: string;
  requerido?: boolean;
  ayuda?: string;
  /** Si se pasa, ofrece «Ahora». */
  ahora?: FechaHora;
}) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-sm font-bold text-marine">
        {etiqueta}
        {requerido && <span className="text-red-600"> *</span>}
      </span>
      <div className="flex gap-2">
        <input type="datetime-local" aria-label={etiqueta} value={valor} onChange={(e) => onCambiar(e.target.value)} className={`${inputBaseClasses} py-2! min-w-0`} />
        {ahora && (
          <button type="button" onClick={() => onCambiar(ahora)} className="shrink-0 px-3 rounded-lg border border-slate-300 text-xs font-bold text-marine hover:bg-slate-50">
            Ahora
          </button>
        )}
      </div>
      <span className="text-xs text-slate-500">{valor ? textoFechaHora(valor) : ayuda ?? "Fecha y hora real de la bodega"}</span>
    </label>
  );
}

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
