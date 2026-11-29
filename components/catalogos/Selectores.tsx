"use client";

import React from "react";
import { getCatalogo } from "@/lib/catalogos/almacen";
import { estadoInstrumento, estadoTanque, NOMBRE_ESTADO_TANQUE, referenciaVigente } from "@/lib/catalogos/reglas";
import { NOMBRE_TIPO_INSTRUMENTO, NOMBRE_TIPO_REFERENCIA, NOMBRE_TIPO_TANQUE, type Equipo, type Instrumento, type Tanque, type TipoEquipo, type TipoInstrumento, type TipoReferencia } from "@/lib/catalogos/tipos";
import { contenidoTanque, litrosLibres } from "@/lib/movimientos/contenido";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { formatear } from "@/lib/recepcion/validacion";
import { inputBaseClasses } from "@/components/recepcion/WizardUI";

const L = (n: number | null) => (n === null ? "límite real sin acreditar" : `${formatear(n, 0, 0)} L`);

export const OTRO_DESTINO = "__otro__";

/** Tanques del catálogo (activos y en servicio) con su contenido; opción «Otro destino» para texto libre. */
export function SelectorTanque({
  valor,
  onCambiar,
  permitirOtro = false,
  otro = false,
  etiqueta = "Tanque",
}: {
  valor: string | undefined;
  onCambiar: (t: Tanque | null, otro: boolean) => void;
  permitirOtro?: boolean;
  /** Se eligió «Otro destino (texto)». */
  otro?: boolean;
  etiqueta?: string;
}) {
  const tanques = getCatalogo("tanques");
  const movs = getMovimientos();
  const opciones = tanques
    .filter((t) => t.activo || t.id === valor)
    .map((t) => {
      const c = contenidoTanque(t.id, movs).litros;
      const estado = estadoTanque(t, c);
      return { t, c, estado, libres: litrosLibres(t, c) };
    });
  return (
    <select
      aria-label={etiqueta}
      value={otro ? OTRO_DESTINO : (valor ?? "")}
      onChange={(e) => {
        const v = e.target.value;
        if (v === OTRO_DESTINO) onCambiar(null, true);
        else onCambiar(tanques.find((t) => t.id === v) ?? null, false);
      }}
      className={`${inputBaseClasses} py-2! ${valor || otro ? "text-marine" : "text-slate-400"}`}
    >
      <option value="" disabled>
        {opciones.length ? "Elija un tanque del catálogo…" : "No hay tanques en el catálogo"}
      </option>
      {opciones.map(({ t, c, estado, libres }) => (
        <option key={t.id} value={t.id} disabled={estado === "fuera_de_servicio" && t.id !== valor} className="text-marine">
          {t.codigo} · {NOMBRE_TIPO_TANQUE[t.tipo]} · {formatear(c, 0, 0)} L · libres {L(libres)}
          {estado === "fuera_de_servicio" ? ` · ${NOMBRE_ESTADO_TANQUE[estado]}` : ""}
        </option>
      ))}
      {permitirOtro && <option value={OTRO_DESTINO}>Otro destino (texto libre, sin movimiento)</option>}
    </select>
  );
}

/**
 * Instrumentos del catálogo. Con `exigeVerificacion`, los «No verificados»
 * (vencidos o sin fecha) aparecen deshabilitados con su motivo.
 */
export function SelectorInstrumento({
  valor,
  onCambiar,
  tipos,
  exigeVerificacion = true,
  etiqueta = "Instrumento",
  hoy,
}: {
  valor: string;
  onCambiar: (i: Instrumento | null) => void;
  tipos?: TipoInstrumento[];
  exigeVerificacion?: boolean;
  etiqueta?: string;
  hoy?: string;
}) {
  const lista = getCatalogo("instrumentos").filter((i) => (!tipos || tipos.includes(i.tipo)) && (i.activo || i.id === valor));
  const sel = lista.find((i) => i.id === valor);
  const estadoSel = sel ? estadoInstrumento(sel, hoy) : null;
  return (
    <div className="flex flex-col gap-1">
      <select
        aria-label={etiqueta}
        value={valor}
        onChange={(e) => onCambiar(lista.find((i) => i.id === e.target.value) ?? null)}
        className={`${inputBaseClasses} py-2! ${valor ? "text-marine" : "text-slate-400"}`}
      >
        <option value="" disabled>
          {lista.length ? "Elija un instrumento…" : "No hay instrumentos de este tipo en el catálogo"}
        </option>
        {lista.map((i) => {
          const est = estadoInstrumento(i, hoy);
          return (
            <option key={i.id} value={i.id} disabled={exigeVerificacion && !est.vigente && i.id !== valor} className="text-marine">
              {i.codigo} · {NOMBRE_TIPO_INSTRUMENTO[i.tipo]} · {est.vigente ? `verificado hasta ${est.hasta.split("-").reverse().join("/")}` : est.motivo}
            </option>
          );
        })}
      </select>
      {estadoSel && !estadoSel.vigente && exigeVerificacion && <p className="text-xs font-bold text-red-700">{estadoSel.motivo}: no se puede usar donde se exige verificación.</p>}
    </div>
  );
}

/** Equipos del catálogo; con `exige`, solo los que tienen esas referencias vigentes. */
export function SelectorEquipo({
  valor,
  onCambiar,
  tipos,
  exige = [],
  etiqueta = "Equipo",
  hoy,
}: {
  valor: string;
  onCambiar: (e: Equipo | null) => void;
  tipos?: TipoEquipo[];
  exige?: TipoReferencia[];
  etiqueta?: string;
  hoy?: string;
}) {
  const lista = getCatalogo("equipos").filter((e) => (!tipos || tipos.includes(e.tipo)) && (e.activo || e.id === valor));
  const faltan = (e: Equipo) => exige.filter((t) => !referenciaVigente(e, t, hoy).estado.vigente);
  return (
    <select
      aria-label={etiqueta}
      value={valor}
      onChange={(ev) => onCambiar(lista.find((e) => e.id === ev.target.value) ?? null)}
      className={`${inputBaseClasses} py-2! ${valor ? "text-marine" : "text-slate-400"}`}
    >
      <option value="" disabled>
        {lista.length ? "Elija un equipo…" : "No hay equipos de este tipo en el catálogo"}
      </option>
      {lista.map((e) => {
        const f = faltan(e);
        return (
          <option key={e.id} value={e.id} disabled={f.length > 0 && e.id !== valor} className="text-marine">
            {e.codigo} · {e.marca} {e.modelo}
            {f.length ? ` · sin ${f.map((t) => NOMBRE_TIPO_REFERENCIA[t].toLowerCase()).join(", ")} vigente` : ""}
          </option>
        );
      })}
    </select>
  );
}
