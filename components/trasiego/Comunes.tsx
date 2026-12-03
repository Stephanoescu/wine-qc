"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { estadoInstrumento, referenciaVigente } from "@/lib/catalogos/reglas";
import { tarjetasActivas } from "@/lib/trasiego/preparacion";
import type { ContextoValidacion } from "@/lib/trasiego/reglas";
import { GUIA_TRASIEGO } from "@/lib/trasiego/textos";
import type { FichaTrasiego, ReferenciaConsultada } from "@/lib/trasiego/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { VerComoHacerlo } from "@/components/operacion/Basicos";
import { localDeISO } from "@/components/operacion/Datos";

export function GuiaTra({ pantalla }: { pantalla: 1 | 2 | 3 | 4 | 5 | 6 | 7 }) {
  const g = GUIA_TRASIEGO[pantalla];
  return (
    <VerComoHacerlo>
      <p className="text-xs font-bold text-slate-500">{g.actividad} · Fuente: guía de implementación del módulo (SW-TRA-01 v1.3)</p>
      <dl className="flex flex-col gap-2">
        {g.campos.map((c) => (
          <div key={c.campo}>
            <dt className="font-bold text-marine">{c.campo}</dt>
            <dd>{c.que}</dd>
          </div>
        ))}
      </dl>
      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
        <strong>Regla para avanzar:</strong> {g.regla}
      </p>
    </VerComoHacerlo>
  );
}

export const codigoTanque = (id: string) => (id ? getElemento("tanques", id)?.codigo ?? "—" : "—");
export const codigoEquipo = (id: string) => (id ? getElemento("equipos", id)?.codigo ?? "—" : "—");

/** ¿El contador elegido tiene verificación vigente? (null si no hay contador). */
export function contadorVigente(f: FichaTrasiego): boolean | null {
  const c = f.tanques.contadorId ? getElemento("instrumentos", f.tanques.contadorId) : null;
  return c ? estadoInstrumento(c, fechaLocalHoy()).vigente : null;
}

/** Referencia de limpieza del catálogo hoy (manguera y bomba); null si el equipo no existe. */
export function refLimpiezaCatalogo(equipoId: string): ReferenciaConsultada | null {
  const e = equipoId ? getElemento("equipos", equipoId) : null;
  if (!e) return null;
  const { ref, estado } = referenciaVigente(e, "limpieza", fechaLocalHoy());
  const fecha = (d: string) => d.split("-").reverse().join("/");
  return { codigo: ref?.codigo ?? "", vigente: estado.vigente, detalle: estado.vigente ? `vigente hasta ${fecha(estado.hasta)}` : estado.motivo };
}

/** Contexto de «Validar preparación»: contador y limpieza del catálogo hoy. */
export function contextoValidacion(f: FichaTrasiego): ContextoValidacion {
  const limpiezaCatalogo: Record<string, ReferenciaConsultada | null> = {};
  for (const t of tarjetasActivas(f)) if (t.rol === "manguera" || t.rol === "bomba") limpiezaCatalogo[t.equipoId] = refLimpiezaCatalogo(t.equipoId);
  return { contadorVigente: contadorVigente(f), limpiezaCatalogo };
}

/** «Op (Operario/a) · 01/12/2026 09:35» */
export function quienCuando(r: { por: { nombre: string; rol?: string }; fecha: string }): string {
  return `${r.por.nombre}${r.por.rol ? ` (${r.por.rol})` : ""} · ${textoFechaHora(localDeISO(r.fecha))}`;
}

export const SiNoTexto = ({ v }: { v: boolean | null }) =>
  v === null ? <span className="text-slate-400">—</span> : v ? <span className="font-bold text-emerald-700">Sí</span> : <span className="font-bold text-red-700">No</span>;
