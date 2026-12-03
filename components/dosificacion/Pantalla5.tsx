"use client";

import React, { useState } from "react";
import { Scale } from "lucide-react";
import { PERFIL_DOSIFICACION, valorPerfil } from "@/lib/dosificacion/perfil";
import { decisionesPermitidas, muestraTrabajo, registrarDecision, sugerencia, ultimaDecision } from "@/lib/dosificacion/reglas";
import { SUGERENCIAS } from "@/lib/dosificacion/textos";
import { NOMBRE_DECISION, type DecisionDos, type FichaDosificacion, type TipoDecision } from "@/lib/dosificacion/tipos";
import { faltantesPerfil } from "@/lib/operacion/perfiles";
import { formatear, validarNumero } from "@/lib/recepcion/validacion";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { AvisoParametrosPorCompletar } from "@/components/operacion/Basicos";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { Aviso, FormField, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { HistorialAdiciones } from "./Comunes";
import { GuiaDosificacion } from "./Guia";

const n = (t: string | undefined) => validarNumero(t ?? "", {}).valor;
const f2 = (x: number | null, d = 2) => (x === null ? "—" : formatear(x, d, d));

function VistaDecision({ d }: { d: DecisionDos }) {
  return (
    <Grilla>
      <Caja etiqueta="Decisión de Enología" tono={d.tipo === "pendiente" || d.tipo === "otro_tratamiento" ? "alerta" : "ok"}>
        {NOMBRE_DECISION[d.tipo]}
        <span className="block text-xs font-medium opacity-80">Mensaje de la app al decidir: {d.sugerencia}</span>
      </Caja>
      <Caja etiqueta="Firma">
        {d.firma.nombre} ({d.firma.rol})<span className="block text-xs font-medium text-slate-500">{textoFechaHora(localDeISO(d.firma.fecha))}</span>
      </Caja>
      <Caja etiqueta="Motivo">{d.motivo}</Caja>
      <Caja etiqueta="Siguiente acción">{d.siguienteAccion}</Caja>
    </Grilla>
  );
}

export function Pantalla5({ f, guardarFicha, bloqueada }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean; bloqueada: boolean }) {
  const v = f.parametros.perfil?.valores ?? {};
  const m = muestraTrabajo(f);
  const clave = sugerencia(f);
  const s = SUGERENCIAS[clave];
  const permitidas = decisionesPermitidas(clave);
  const ultima = ultimaDecision(f);
  const ph = n(m?.ph);
  const at = n(m?.at);
  const [phMin, phMax, atMin, atMax] = ["phMin", "phMax", "atMin", "atMax"].map((k) => valorPerfil(v, k));
  const phTono = ph === null || phMin === null || phMax === null ? "normal" : ph > phMax || ph < phMin ? "alerta" : "ok";
  const atTono = at === null || atMin === null || atMax === null ? "normal" : at > atMax || at < atMin ? "alerta" : "ok";
  const [abierto, setAbierto] = useState(!ultima);

  return (
    <SectionCard title="Mostrar la decisión antes de dosificar" subtitle="Enología compara el análisis actual con el perfil y registra la decisión." icon={Scale}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={5} />
        <Grilla>
          <Caja etiqueta="pH actual (muestra de trabajo)" tono={phTono}>
            {m ? m.ph : "—"}
            <span className="block text-xs font-medium opacity-80">
              Intervalo {f2(phMin)} a {f2(phMax)} (incluidos) · objetivo de trabajo {v.phObjetivo || "—"}
            </span>
          </Caja>
          <Caja etiqueta="AT actual (g/L como ácido tartárico)" tono={atTono}>
            {m ? m.at : "—"}
            <span className="block text-xs font-medium opacity-80">
              Mínimo {f2(atMin, 1)} · máximo {f2(atMax, 1)} g/L
            </span>
          </Caja>
        </Grilla>
        <Aviso tono={s.tono} titulo={s.titulo}>
          {s.accion}
        </Aviso>
        {f.parametros.perfil && <AvisoParametrosPorCompletar faltantes={faltantesPerfil(PERFIL_DOSIFICACION, f.parametros.perfil)} accion="La decisión de conformidad y la autorización de la dosis" />}
        <p className="text-xs text-slate-500">
          Valores del perfil guardado en la operación ({f.parametros.perfil ? `${f.parametros.perfil.codigo} v${f.parametros.perfil.version}` : "sin perfil"}). Ningún pH por sí solo genera gramos de ácido.
        </p>
        <HistorialAdiciones f={f} />

        {ultima && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-bold text-marine-light">Decisión registrada</p>
            <VistaDecision d={ultima} />
            {f.decisiones.length > 1 && (
              <details className="text-sm text-slate-600">
                <summary className="cursor-pointer font-bold">Decisiones anteriores ({f.decisiones.length - 1}), se conservan</summary>
                <ol className="mt-1">
                  {f.decisiones.slice(0, -1).map((d) => (
                    <li key={d.id}>
                      {NOMBRE_DECISION[d.tipo]} · {d.firma.nombre} · {textoFechaHora(localDeISO(d.firma.fecha))} · {d.motivo}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        )}
        {!bloqueada && ultima && !abierto && (
          <button type="button" onClick={() => setAbierto(true)} className="self-start px-4 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine">
            Registrar otra decisión (la anterior se conserva)
          </button>
        )}
        {!bloqueada && abierto && <FormularioDecision f={f} permitidas={permitidas} onGuardar={(x) => guardarFicha(x) && setAbierto(false)} />}
      </div>
    </SectionCard>
  );
}

function FormularioDecision({ f, permitidas, onGuardar }: { f: FichaDosificacion; permitidas: TipoDecision[]; onGuardar: (x: FichaDosificacion) => boolean | void }) {
  const [tipo, setTipo] = useState<TipoDecision | "">(permitidas.length === 1 ? permitidas[0] : "");
  const [motivo, setMotivo] = useState("");
  const [siguiente, setSiguiente] = useState("");
  const [firma, setFirma] = useState(SIN_FIRMA);
  const [error, setError] = useState<string | null>(null);
  const limpiarFirma = () => setFirma(SIN_FIRMA);

  function registrar() {
    try {
      if (!tipo) throw new Error("Elija la decisión");
      onGuardar(registrarDecision(f, { tipo, motivo, siguienteAccion: siguiente, firma: aFirmaRol(firma) }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Registrar decisión (Enología)</p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Decisión">
        {(Object.keys(NOMBRE_DECISION) as TipoDecision[]).map((t) => {
          const ok = permitidas.includes(t);
          return (
            <label key={t} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold ${tipo === t ? "border-marine bg-slate-50 text-marine" : "border-slate-200 text-slate-700"} ${ok ? "" : "opacity-40"}`}>
              <input type="radio" name="decision-dos" disabled={!ok} checked={tipo === t} onChange={() => (setTipo(t), limpiarFirma())} className="accent-marine" />
              {NOMBRE_DECISION[t]}
              {!ok && <span className="text-[11px] font-medium">(no corresponde a este resultado)</span>}
            </label>
          );
        })}
      </div>
      <FormField label="Motivo" required>
        <StyledInput value={motivo} onChange={(e) => (setMotivo(e.target.value), limpiarFirma())} placeholder="Qué se revisó: pH, AT, etapa e historial" />
      </FormField>
      <FormField label="Siguiente acción" required>
        <StyledInput value={siguiente} onChange={(e) => (setSiguiente(e.target.value), limpiarFirma())} placeholder="Ej.: preparar solución y ensayo" />
      </FormField>
      <CampoFirma tipo="dosDecision" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
      <button type="button" onClick={registrar} disabled={!tipo || !firma.nombre} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar decisión
      </button>
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}
