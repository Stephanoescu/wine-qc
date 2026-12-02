"use client";

import React from "react";
import { CheckCircle2, Construction, XCircle } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { estadoInstrumento } from "@/lib/catalogos/reglas";
import { GUIA_TRASIEGO, PANTALLAS_TRASIEGO } from "@/lib/trasiego/textos";
import type { FichaTrasiego } from "@/lib/trasiego/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { VerComoHacerlo } from "@/components/operacion/Basicos";
import { localDeISO } from "@/components/operacion/Datos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";

export function GuiaTra({ pantalla }: { pantalla: 1 | 2 | 5 | 6 | 7 }) {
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

const Marca = ({ ok }: { ok: boolean }) => (ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-red-600 shrink-0" />);

/** Pantallas 03 y 04 (sub-fase 4b): datos DEMO de solo lectura. */
export function ProximamenteTra({ f, n }: { f: FichaTrasiego; n: 3 | 4 }) {
  const l = f.limpieza;
  const m = f.montaje;
  return (
    <SectionCard title={PANTALLAS_TRASIEGO[n - 1]} subtitle="Pantalla en construcción · llega en la sub-fase 4b" icon={Construction}>
      <div className="flex flex-col gap-4">
        <Aviso tono="info" titulo="Próximamente (sub-fase 4b)">
          {(n === 3 ? l : m) ? "Los datos de esta pantalla vienen de la demostración y se muestran de solo lectura." : "Una ficha nueva continúa desde aquí cuando esta pantalla esté construida."}
        </Aviso>
        {n === 3 && l && (
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
            {l.equipos.map((e) => (
              <li key={e.equipoId} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Marca ok={e.limpio && e.inspeccion} />
                <strong className="text-marine">{e.nombre}</strong>
                <span className="text-slate-600">Limpieza {e.limpio ? "Sí" : "No"} · {e.registro}</span>
                <span className="text-slate-500">{e.responsable} · inspección {e.inspeccion ? "conforme" : "no conforme"}</span>
              </li>
            ))}
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok={l.tapaJuntas} /> Tapa y juntas íntegras
            </li>
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok={l.venteos} /> Venteos y alivios operativos
            </li>
          </ul>
        )}
        {n === 4 && m && (
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok /> Manguera {codigoEquipo(m.mangueraId)}: uso alimentario, sin grietas ni dobleces, juntas completas
            </li>
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok /> Bomba {codigoEquipo(m.bombaId)}: sin daños ni fugas, funcionamiento comprobado
            </li>
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok={m.rutaConexiones} /> Ruta origen–receptor, acoples y ramales ajenos cerrados
            </li>
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok={m.descargaFijada} /> Entrada {m.entrada === "inferior" ? "inferior habilitada" : "superior con extensión"}; descarga próxima al fondo y fijada
            </li>
            <li className="px-3 py-2 flex items-center gap-2">
              <Marca ok={m.sinAireacion} /> Sin aireación intencional
            </li>
          </ul>
        )}
        {n === 4 && f.validacion && (
          <p className="text-xs text-slate-500">
            Preparación validada por {f.validacion.por.nombre} ({f.validacion.por.rol}) · {textoFechaHora(localDeISO(f.validacion.fecha))}
          </p>
        )}
      </div>
    </SectionCard>
  );
}
