"use client";

import React from "react";
import { IdCard } from "lucide-react";
import { getCatalogo } from "@/lib/catalogos/almacen";
import { getUsuarios } from "@/lib/demo/usuarios";
import { getDosificaciones } from "@/lib/dosificacion/almacen";
import { getMaceraciones } from "@/lib/maceracion/almacen";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { getLotes } from "@/lib/recepcion/almacen";
import { esLegacy, type LoteV2 } from "@/lib/recepcion/tipos";
import { ordenesTrasiego } from "@/lib/trasiego/almacen";
import { NOTA_TRA_1 } from "@/lib/trasiego/textos";
import type { FichaTrasiego } from "@/lib/trasiego/tipos";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { FormField, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { GuiaTra } from "./Comunes";

type Set = (fn: (f: FichaTrasiego) => FichaTrasiego) => void;

/** Producto asociado al lote por una operación anterior (Maceración o Dosificación). */
function productoDelLote(loteId: string): string {
  const m = getMaceraciones().find((x) => x.identificacion.loteId === loteId && x.identificacion.productoId);
  if (m) return m.identificacion.productoId;
  const d = getDosificaciones().find((x) => x.identificacion.lotes.some((l) => l.loteId === loteId) && x.identificacion.productoId);
  return d?.identificacion.productoId ?? "";
}

export function Pantalla1Tra({ f, set }: { f: FichaTrasiego; set: Set }) {
  const i = f.identificacion;
  const setI = (c: Partial<FichaTrasiego["identificacion"]>) => set((x) => ({ ...x, identificacion: { ...x.identificacion, ...c } }));
  const lotes = getLotes().filter((l): l is LoteV2 => !esLegacy(l) && l.estado !== "RECHAZADO");
  const productos = getCatalogo("productos").filter((p) => p.activo || p.id === i.productoId);
  const ejecutores = getUsuarios().filter((u) => u.activo && u.roles.some((r) => r === "Operario/a" || r === "Producción/Planta"));
  const ordenes = ordenesTrasiego();

  return (
    <SectionCard title="Identificación del trasiego" subtitle="Vincular la transferencia al lote de vino existente." icon={IdCard}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={1} />
        <Grilla>
          <FormField label="Código de lote" required>
            <select
              aria-label="Código de lote"
              value={i.loteId}
              onChange={(e) => {
                const l = lotes.find((x) => x.id === e.target.value);
                setI({ loteId: l?.id ?? "", codigoLote: l?.codigoLote ?? "", productoId: l ? productoDelLote(l.id) || i.productoId : "" });
              }}
              className={`${inputBaseClasses} py-2!`}
            >
              <option value="" disabled>
                Buscar lote existente…
              </option>
              {lotes.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.codigoLote} · {l.variedad}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Producto" ayuda="Del lote (operaciones anteriores); si no figura, elíjalo">
            <select aria-label="Producto" value={i.productoId} onChange={(e) => setI({ productoId: e.target.value })} className={`${inputBaseClasses} py-2!`}>
              <option value="">Sin producto asociado</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Orden de trasiego" required>
            <div className="flex flex-col">
              <StyledInput list="ordenes-tra" value={i.orden} onChange={(e) => setI({ orden: e.target.value })} placeholder="Ej.: OT-024" />
              <datalist id="ordenes-tra">
                {ordenes.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            </div>
          </FormField>
          <FormField label="Operario ejecutor" required>
            <select aria-label="Operario ejecutor" value={i.ejecutorId} onChange={(e) => setI({ ejecutorId: e.target.value })} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Seleccionar operario…
              </option>
              {ejecutores.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre} — {u.roles.join(", ")}
                </option>
              ))}
            </select>
          </FormField>
          <Caja etiqueta="Fecha y hora de registro" auto>
            {f.creadoEn ? textoFechaHora(localDeISO(f.creadoEn)) : "fecha y hora local al guardar"}
            <span className="block text-xs font-medium text-slate-500">{i.registradoPor.nombre}</span>
          </Caja>
          <Caja etiqueta="ID de trasiego" auto>
            {f.codigo || "se genera al guardar"}
          </Caja>
        </Grilla>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SiNo pregunta="Identidad verificada (etiqueta, orden y ficha)" value={i.identidadVerificada} siEsBueno onChange={(v) => setI({ identidadVerificada: v })} />
          <SiNo pregunta="Puesto y recursos listos (acceso seguro)" value={i.puestoListo} siEsBueno onChange={(v) => setI({ puestoListo: v })} />
        </div>
        {(i.identidadVerificada === false || i.puestoListo === false || i.observacion) && (
          <FormField label="Observación de preparación" required={i.identidadVerificada === false || i.puestoListo === false} ayuda="Se avisa a Planta o Calidad según corresponda">
            <StyledInput value={i.observacion} onChange={(e) => setI({ observacion: e.target.value })} placeholder="Qué no coincide o qué falta" />
          </FormField>
        )}
        <p className="text-sm font-medium text-slate-500">{NOTA_TRA_1}</p>
      </div>
    </SectionCard>
  );
}
