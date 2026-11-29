"use client";

import React, { useState } from "react";
import { AlertOctagon, Plus } from "lucide-react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_ESTADO_INCIDENCIA,
  NOMBRE_SEGUIMIENTO,
  agregarSeguimiento,
  cambiarEstadoIncidencia,
  crearIncidencia,
  getIncidencias,
  guardarIncidencia,
  incidenciasDe,
  requisitosEstado,
  type EstadoIncidencia,
  type Hallazgo,
  type Incidencia,
  type TipoSeguimiento,
} from "@/lib/operacion/incidencias";
import { fechaHora } from "@/components/lote/InformeLote";
import { FotosCampo } from "@/components/lote/FotosCampo";
import { Aviso, FormField, SiNo, StyledInput, StyledSelect, inputBaseClasses } from "@/components/recepcion/WizardUI";

const HALLAZGO_VACIO: Hallazgo = {
  momento: "",
  tipo: "",
  hecho: "",
  cantidadConocida: "",
  cantidadIncierta: false,
  detalleIncierta: "",
  accionInmediata: "",
  contencion: "",
  fotoIds: [],
  original: "",
};

const TONO: Record<EstadoIncidencia, string> = {
  abierta: "bg-red-100 text-red-800 border-red-200",
  corregida_verificada: "bg-emerald-100 text-emerald-800 border-emerald-200",
  pendiente_evaluacion: "bg-amber-100 text-amber-900 border-amber-200",
  cerrada: "bg-slate-100 text-slate-700 border-slate-200",
};

/**
 * «Registrar incidencia» (disponible en todo el flujo) y lista de las incidencias
 * de la operación. `tipos` y `momentos` los define cada módulo según su fuente.
 */
export function PanelIncidencias({
  modulo,
  operacionId,
  momentos,
  tipos,
  momentoActual = "",
}: {
  modulo: Incidencia["modulo"];
  operacionId: string;
  momentos: readonly string[];
  tipos: readonly string[];
  momentoActual?: string;
}) {
  const [lista, setLista] = useState<Incidencia[]>(() => incidenciasDe(modulo, operacionId));
  const [nueva, setNueva] = useState(false);
  const recargar = () => setLista(incidenciasDe(modulo, operacionId));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setNueva(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-red-200 bg-red-50 text-sm font-bold text-red-800 hover:bg-red-100"
        >
          <AlertOctagon className="w-4 h-4" /> Registrar incidencia
        </button>
        {lista.length > 0 && <span className="text-xs font-bold text-slate-500">{lista.length} incidencia(s) en esta operación</span>}
      </div>
      {nueva && (
        <FormularioIncidencia
          modulo={modulo}
          operacionId={operacionId}
          momentos={momentos}
          tipos={tipos}
          momentoActual={momentoActual}
          onCancelar={() => setNueva(false)}
          onGuardada={() => {
            setNueva(false);
            recargar();
          }}
        />
      )}
      {lista.map((i) => (
        <FichaIncidencia key={i.id} inicial={i} onCambio={recargar} />
      ))}
    </div>
  );
}

function FormularioIncidencia({
  modulo,
  operacionId,
  momentos,
  tipos,
  momentoActual,
  onCancelar,
  onGuardada,
}: {
  modulo: Incidencia["modulo"];
  operacionId: string;
  momentos: readonly string[];
  tipos: readonly string[];
  momentoActual: string;
  onCancelar: () => void;
  onGuardada: () => void;
}) {
  const [h, setH] = useState<Hallazgo>({ ...HALLAZGO_VACIO, momento: momentoActual });
  const [error, setError] = useState<string | null>(null);
  const set = (c: Partial<Hallazgo>) => setH((x) => ({ ...x, ...c }));

  function guardar() {
    const ahora = new Date().toISOString();
    const r = crearIncidencia({ modulo, operacionId, hallazgo: h, fechaHecho: ahora }, usuarioRegistro(), getIncidencias(), ahora);
    if (!r.ok) return setError(r.error);
    const g = guardarIncidencia(r.incidencia);
    if (!g.ok) return setError(g.error);
    onGuardada();
  }

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl border border-red-200 bg-red-50/40">
      <p className="text-sm font-black text-red-900">Nueva incidencia · el hallazgo no se podrá modificar después</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Momento o actividad" required>
          <StyledSelect value={h.momento} onChange={(e) => set({ momento: e.target.value })} options={momentos} />
        </FormField>
        <FormField label="Tipo" required>
          <StyledSelect value={h.tipo} onChange={(e) => set({ tipo: e.target.value })} options={tipos} />
        </FormField>
      </div>
      <FormField label="Hecho observado" required>
        <textarea rows={2} value={h.hecho} onChange={(e) => set({ hecho: e.target.value })} className={`${inputBaseClasses} resize-y`} />
      </FormField>
      <FormField label="Lectura o respuesta original (si aplica)" ayuda="Se conserva tal cual">
        <StyledInput value={h.original} onChange={(e) => set({ original: e.target.value })} />
      </FormField>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Cantidad conocida" ayuda="Con su unidad (p. ej. 20 L)">
          <StyledInput value={h.cantidadConocida} onChange={(e) => set({ cantidadConocida: e.target.value })} />
        </FormField>
        <SiNo pregunta="¿Hay cantidad incierta?" value={h.cantidadIncierta} onChange={(v) => set({ cantidadIncierta: v })} />
      </div>
      {h.cantidadIncierta && (
        <FormField label="Qué cantidad no se pudo determinar y por qué" required>
          <StyledInput value={h.detalleIncierta} onChange={(e) => set({ detalleIncierta: e.target.value })} />
        </FormField>
      )}
      <FormField label="Acción inmediata" required>
        <textarea rows={2} value={h.accionInmediata} onChange={(e) => set({ accionInmediata: e.target.value })} className={`${inputBaseClasses} resize-y`} />
      </FormField>
      <FormField label="Contención" ayuda="Qué se detuvo o separó y cómo quedó">
        <textarea rows={2} value={h.contencion} onChange={(e) => set({ contencion: e.target.value })} className={`${inputBaseClasses} resize-y`} />
      </FormField>
      <FotosCampo nombre="la incidencia" etiqueta="Evidencia" fotoIds={h.fotoIds} onAgregar={(ids) => set({ fotoIds: [...h.fotoIds, ...ids] })} onQuitar={(id) => set({ fotoIds: h.fotoIds.filter((x) => x !== id) })} />
      {error && <p className="text-sm font-bold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={guardar} className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold">
          Guardar incidencia
        </button>
        <button type="button" onClick={onCancelar} className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-600">
          Cancelar
        </button>
      </div>
    </div>
  );
}

function FichaIncidencia({ inicial, onCambio }: { inicial: Incidencia; onCambio: () => void }) {
  const [i, setI] = useState(inicial);
  const [abierta, setAbierta] = useState(false);
  const [tipo, setTipo] = useState<TipoSeguimiento>("correccion");
  const [texto, setTexto] = useState("");
  const [conforme, setConforme] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const h = i.hallazgo;

  function persistir(nueva: Incidencia) {
    const g = guardarIncidencia(nueva);
    if (!g.ok) return setError(g.error);
    setI(nueva);
    setError(null);
    onCambio();
  }

  function agregar() {
    try {
      persistir(agregarSeguimiento(i, { tipo, texto, conforme: tipo === "recontrol" ? conforme : undefined, fotoIds: [], por: usuarioRegistro() }, new Date().toISOString()));
      setTexto("");
      setConforme(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    }
  }

  function estado(e: EstadoIncidencia) {
    try {
      persistir(cambiarEstadoIncidencia(i, e, usuarioRegistro(), NOMBRE_ESTADO_INCIDENCIA[e], new Date().toISOString()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar el estado");
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setAbierta((x) => !x)} aria-expanded={abierta} className="w-full flex flex-wrap items-center gap-2 px-3 py-2.5 text-left">
        <span className="font-mono text-sm font-bold text-marine">{i.codigo}</span>
        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${TONO[i.estado]}`}>{NOMBRE_ESTADO_INCIDENCIA[i.estado]}</span>
        <span className="text-sm font-medium text-slate-700 flex-1 min-w-0 truncate">
          {h.tipo} · {h.hecho}
        </span>
      </button>
      {abierta && (
        <div className="px-3 pb-3 flex flex-col gap-3 text-sm">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-col gap-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">Hallazgo original (no se modifica)</p>
            <p>
              <strong>{h.momento}</strong> · {h.tipo} · {fechaHora(i.fechaHecho)} · {i.registradoPor.nombre} ({i.registradoPor.rol || "sin rol"})
            </p>
            <p>{h.hecho}</p>
            {h.original && <p className="text-slate-600">Original: {h.original}</p>}
            <p className="text-slate-600">
              Cantidad conocida: {h.cantidadConocida || "—"} · Cantidad incierta: {h.cantidadIncierta ? `Sí (${h.detalleIncierta})` : "No"}
            </p>
            <p className="text-slate-600">Acción inmediata: {h.accionInmediata}</p>
            {h.contencion && <p className="text-slate-600">Contención: {h.contencion}</p>}
          </div>
          {i.seguimiento.length > 0 && (
            <ol className="flex flex-col gap-1">
              {i.seguimiento.map((s) => (
                <li key={s.id} className="border-l-2 border-marine/30 pl-2">
                  <strong>{NOMBRE_SEGUIMIENTO[s.tipo]}</strong>
                  {s.tipo === "recontrol" && s.conforme !== undefined && s.conforme !== null && ` (${s.conforme ? "conforme" : "no conforme"})`} · {s.texto}
                  <span className="block text-[11px] text-slate-500">
                    {s.por.nombre} ({s.por.rol || "sin rol"}) · {fechaHora(s.fecha)}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {i.estado !== "cerrada" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-[12rem_minmax(0,1fr)] gap-2">
                <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoSeguimiento)} aria-label="Tipo de seguimiento" className={`${inputBaseClasses} py-2!`}>
                  {(Object.keys(NOMBRE_SEGUIMIENTO) as TipoSeguimiento[]).map((t) => (
                    <option key={t} value={t}>
                      {NOMBRE_SEGUIMIENTO[t]}
                    </option>
                  ))}
                </select>
                <StyledInput value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Acción, ejecutor, resultado o decisión" />
              </div>
              {tipo === "recontrol" && <SiNo pregunta="¿El recontrol es conforme?" value={conforme} onChange={setConforme} siEsBueno />}
              <button type="button" onClick={agregar} disabled={!texto.trim() || (tipo === "recontrol" && conforme === null)} className="self-start inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                <Plus className="w-4 h-4" /> Agregar {NOMBRE_SEGUIMIENTO[tipo].toLowerCase()}
              </button>
              <div className="flex flex-wrap gap-2">
                {(["corregida_verificada", "pendiente_evaluacion", "cerrada"] as EstadoIncidencia[])
                  .filter((e) => e !== i.estado)
                  .map((e) => {
                    const falta = requisitosEstado(i, e);
                    return (
                      <button
                        key={e}
                        type="button"
                        disabled={falta.length > 0}
                        title={falta.length ? `Falta: ${falta.join(" y ")}` : undefined}
                        onClick={() => estado(e)}
                        className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-marine disabled:opacity-50"
                      >
                        Marcar «{NOMBRE_ESTADO_INCIDENCIA[e]}»
                      </button>
                    );
                  })}
              </div>
            </>
          )}
          {error && <Aviso tono="error" titulo={error} />}
        </div>
      )}
    </div>
  );
}
