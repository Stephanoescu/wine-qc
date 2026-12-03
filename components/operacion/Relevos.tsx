"use client";

import React, { useState } from "react";
import { Repeat } from "lucide-react";
import { getUsuarios, useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { confirmarRecepcion, crearRelevo, guardarRelevo, relevosDe, type Relevo } from "@/lib/operacion/relevos";
import type { Incidencia } from "@/lib/operacion/incidencias";
import { fechaHora } from "@/components/lote/InformeLote";
import { FormField, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";

/** «Registrar relevo»: saliente (usuario activo), entrante, pendientes. No reinicia relojes. */
export function PanelRelevos({
  modulo,
  operacionId,
  ultimoControl = "",
  sugerirPendientes,
}: {
  modulo: Incidencia["modulo"];
  operacionId: string;
  ultimoControl?: string;
  /** Texto propuesto para «Pendientes» (alertas sin atender, incidencias abiertas), al abrir el formulario. */
  sugerirPendientes?: () => string;
}) {
  const actuando = useActuando();
  const [lista, setLista] = useState<Relevo[]>(() => relevosDe(modulo, operacionId));
  const [nuevo, setNuevo] = useState(false);
  const [entranteId, setEntranteId] = useState("");
  const [control, setControl] = useState(ultimoControl);
  const [proxima, setProxima] = useState("");
  const [pendientes, setPendientes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const usuarios = getUsuarios().filter((u) => u.activo && u.id !== actuando?.usuario.id);

  function guardar() {
    const ent = usuarios.find((u) => u.id === entranteId);
    const ahora = new Date().toISOString();
    const r = crearRelevo(
      {
        modulo,
        operacionId,
        saliente: usuarioRegistro(),
        entrante: ent ? { nombre: ent.nombre, rol: ent.roles[0], usuarioId: ent.id } : { nombre: "", rol: "" },
        hora: ahora,
        ultimoControl: control,
        proximaAccion: proxima,
        pendientes,
      },
      ahora,
    );
    if (!r.ok) return setError(r.error);
    guardarRelevo(r.relevo);
    setLista(relevosDe(modulo, operacionId));
    setNuevo(false);
    setError(null);
  }

  function confirmar(r: Relevo) {
    try {
      guardarRelevo(confirmarRecepcion(r, usuarioRegistro(), new Date().toISOString()));
      setLista(relevosDe(modulo, operacionId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo confirmar");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={() => {
          if (!nuevo) {
            setControl((c) => c || ultimoControl);
            setPendientes((t) => t || sugerirPendientes?.() || "");
          }
          setNuevo((x) => !x);
        }} className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
        <Repeat className="w-4 h-4" /> Registrar relevo
      </button>
      {nuevo && (
        <div className="flex flex-col gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50">
          <p className="text-sm font-medium text-slate-700">
            Entrega: <strong>{actuando?.usuario.nombre}</strong> ({actuando?.rol}). El reloj de la operación no se reinicia.
          </p>
          <FormField label="Recibe (entrante)" required>
            <select value={entranteId} onChange={(e) => setEntranteId(e.target.value)} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Elija quién recibe…
              </option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre} — {u.roles.join(", ")}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Último control" required>
            <StyledInput value={control} onChange={(e) => setControl(e.target.value)} />
          </FormField>
          <FormField label="Próxima acción" required>
            <StyledInput value={proxima} onChange={(e) => setProxima(e.target.value)} />
          </FormField>
          <FormField label="Pendientes (alertas e incidencias)">
            <textarea rows={2} value={pendientes} onChange={(e) => setPendientes(e.target.value)} className={`${inputBaseClasses} resize-y`} />
          </FormField>
          {error && <p className="text-sm font-bold text-red-700">{error}</p>}
          <button type="button" onClick={guardar} className="self-start px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold">
            Guardar relevo
          </button>
        </div>
      )}
      {lista.map((r) => (
        <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm flex flex-col gap-1">
          <p className="font-bold text-marine">
            {fechaHora(r.hora)} · {r.saliente.nombre} → {r.entrante.nombre}
          </p>
          <p className="text-slate-600">Último control: {r.ultimoControl} · Próxima acción: {r.proximaAccion}</p>
          {r.pendientes && <p className="text-slate-600">Pendientes: {r.pendientes}</p>}
          {r.recepcion ? (
            <p className="text-xs font-bold text-emerald-800">Recepción confirmada por {r.recepcion.por.nombre} · {fechaHora(r.recepcion.fecha)}</p>
          ) : (
            <button
              type="button"
              disabled={actuando?.usuario.id !== r.entrante.usuarioId}
              title={actuando?.usuario.id !== r.entrante.usuarioId ? `La confirma ${r.entrante.nombre} (cambie de usuario en «Actuando como»)` : undefined}
              onClick={() => confirmar(r)}
              className="self-start px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-marine disabled:opacity-50"
            >
              Confirmar recepción
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
