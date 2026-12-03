"use client";

import React, { useState } from "react";
import { CheckSquare, Square } from "lucide-react";
import { getDosificaciones } from "@/lib/dosificacion/almacen";
import { adicionesAnterioresA, historialDelTanque } from "@/lib/dosificacion/cierre";
import { MOMENTOS_DOSIFICACION } from "@/lib/dosificacion/textos";
import type { FichaDosificacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { crearIncidencia, getIncidencias, guardarIncidencia, type FirmaHecho } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { localDeISO } from "@/components/operacion/Datos";

export function Casilla({ marcado, texto, onCambiar, deshabilitado }: { marcado: boolean; texto: string; onCambiar: () => void; deshabilitado?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcado}
      disabled={deshabilitado}
      onClick={onCambiar}
      className={`w-full flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-sm disabled:opacity-60 ${marcado ? "bg-slate-50 border-marine/20 text-marine font-bold" : "bg-white border-slate-200 text-marine font-medium hover:bg-slate-50"}`}
    >
      {marcado ? <CheckSquare className="w-5 h-5 text-marine shrink-0" /> : <Square className="w-5 h-5 text-slate-300 shrink-0" />}
      {texto}
    </button>
  );
}

/** Lista de checks ya confirmados (solo lectura). */
export function ChecksHechos({ lista, checks }: { lista: readonly { id: string; texto: string }[]; checks: Record<string, boolean> }) {
  return (
    <ul className="flex flex-col gap-1 text-sm text-slate-700">
      {lista.map((c) => (
        <li key={c.id} className="flex items-start gap-1.5">
          {checks[c.id] ? <CheckSquare className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0" /> : <Square className="w-4 h-4 mt-0.5 text-slate-300 shrink-0" />}
          {c.texto}
        </li>
      ))}
    </ul>
  );
}

/** «Nombre (rol) · fecha» de un registro. */
export function quien(por: FirmaHecho, fechaISO?: string, hora?: string): string {
  const cuando = hora ? textoFechaHora(hora) : fechaISO ? textoFechaHora(localDeISO(fechaISO)) : "";
  return `${por.nombre}${por.rol ? ` (${por.rol})` : ""}${cuando ? ` · ${cuando}` : ""}`;
}

/** Ejecuta una acción que devuelve la ficha nueva y la guarda; muestra el error si falla. */
export function useEjecutar(guardarFicha: (x: FichaDosificacion) => boolean) {
  const [error, setError] = useState<string | null>(null);
  function ejecutar(fn: () => FichaDosificacion): boolean {
    try {
      const ok = guardarFicha(fn());
      if (ok) setError(null);
      return ok;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
      return false;
    }
  }
  return { error, setError, ejecutar };
}

/** Registra una incidencia de Dosificación vinculada a la operación; devuelve su id o lanza el error. */
export function registrarIncidenciaDos(
  f: FichaDosificacion,
  pantalla: number,
  d: { tipo: string; hecho: string; accionInmediata: string; cantidadConocida?: string; cantidadIncierta?: boolean; detalleIncierta?: string; fechaHecho?: string },
  por: FirmaHecho,
): { id: string; codigo: string } {
  const ahora = new Date().toISOString();
  const r = crearIncidencia(
    {
      modulo: "dosificacion",
      operacionId: f.id,
      hallazgo: {
        momento: MOMENTOS_DOSIFICACION[pantalla - 1],
        tipo: d.tipo,
        hecho: d.hecho,
        cantidadConocida: d.cantidadConocida ?? "",
        cantidadIncierta: !!d.cantidadIncierta,
        detalleIncierta: d.detalleIncierta ?? "",
        accionInmediata: d.accionInmediata,
        contencion: "",
        fotoIds: [],
        original: "",
      },
      fechaHecho: d.fechaHecho ?? ahora,
    },
    { nombre: por.nombre, rol: por.rol, ...(por.usuarioId ? { usuarioId: por.usuarioId } : {}) },
    getIncidencias(),
    ahora,
  );
  if (!r.ok) throw new Error(r.error);
  const g = guardarIncidencia(r.incidencia);
  if (!g.ok) throw new Error(g.error);
  return { id: r.incidencia.id, codigo: r.incidencia.codigo };
}

/**
 * Historial de adiciones del tanque.
 * - «anteriores» (pantallas 1, 5 y 9): solo otras operaciones incorporadas antes de abrir esta.
 * - «tanque» (pantalla 14 e informe): todas las incorporadas, incluida esta operación.
 * «abierto»: sin botón, siempre visible (el título lo pone quien lo usa, p. ej. el informe).
 */
export function HistorialAdiciones({ f, modo = "anteriores", abierto = false }: { f: FichaDosificacion; modo?: "anteriores" | "tanque"; abierto?: boolean }) {
  const [ver, setVer] = useState(abierto);
  const tanque = modo === "tanque";
  const h = tanque ? historialDelTanque(f, getDosificaciones()) : adicionesAnterioresA(f, getDosificaciones());
  const total = h.incorporadas.length + h.sinIncorporar.length;
  const titulo = tanque ? `Historial de adiciones del tanque (${total})` : `Adiciones anteriores a esta operación (${total})`;
  return (
    <div>
      {!abierto && (
        <button type="button" onClick={() => setVer((x) => !x)} className="text-sm font-bold text-marine hover:underline">
          {ver ? (tanque ? "Ocultar historial de adiciones del tanque" : "Ocultar adiciones anteriores a esta operación") : titulo}
        </button>
      )}
      {ver && (
        <div className="mt-2 flex flex-col gap-2 text-sm text-slate-700">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-slate-500">{tanque ? "Adiciones incorporadas" : "Incorporadas antes de abrir esta operación"}</p>
            {h.incorporadas.length ? (
              <ul>
                {h.incorporadas.map((a) => (
                  <li key={a.operacionId} className={a.operacionId === f.id ? "font-bold text-marine" : undefined}>
                    {a.codigo}
                    {a.operacionId === f.id ? " (esta operación)" : ""} · {textoFechaHora(a.fecha)} · {a.dosisGL !== null ? `${formatear(a.dosisGL, 2, 2)} g/L` : "—"} · {a.gramos !== null ? `${formatear(a.gramos, 3, 0)} g de ácido` : "Pendiente de conciliación"} · lote {a.lote || "—"}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">{tanque ? "Sin adiciones incorporadas en este tanque." : "Ninguna adición incorporada en este tanque antes de esta operación."}</p>
            )}
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-slate-500">Órdenes autorizadas sin incorporar{tanque ? "" : " (otras operaciones)"}</p>
            {h.sinIncorporar.length ? (
              <ul className="text-amber-900 font-medium">
                {h.sinIncorporar.map((o) => (
                  <li key={o.id}>
                    {o.codigo} · {o.seleccion ? `${formatear(o.seleccion.dosisGL, 2, 2)} g/L` : "—"} · autorizada por {o.orden.autorizacion?.firma.nombre}: posible duplicación, aclare antes de pesar
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">Ninguna.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
