"use client";

import React, { useState } from "react";
import { ClipboardList } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando } from "@/lib/demo/usuarios";
import { desviaciones, faltantesEvaluacion, registrarEvaluacion, ultimaEvaluacion, type DatosEvaluacion } from "@/lib/maceracion/flujo";
import { NOTA_PANTALLA_7 } from "@/lib/maceracion/textos";
import { NOMBRE_EVALUACION_TEMPORAL, evaluarTiempo, textoFechaHora, textoMinutos } from "@/lib/maceracion/tiempo";
import { NOMBRE_DISPOSICION, NOMBRE_RESULTADO, type DisposicionProducto, type EvaluacionMaceracion, type Maceracion, type ResultadoOperativo } from "@/lib/maceracion/tipos";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { Aviso, FormField, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { Caja, Grilla, localDeISO } from "./Comunes";
import { GuiaMaceracion } from "./GuiaPantalla";
import { SeguimientoMetanol } from "./Metanol";
import { evaluacionDesactualizada } from "@/lib/maceracion/enmiendas";

const TONO_RESULTADO: Record<ResultadoOperativo, "ok" | "alerta" | "error"> = { conforme: "ok", desviacion_evaluada: "alerta", pendiente: "alerta" };

const VACIA: DatosEvaluacion = { resultado: "", fundamento: "", disposicion: "", responsableSeguimiento: "", seguimiento: "", firma: aFirmaRol(SIN_FIRMA) };

function VistaEvaluacion({ e }: { e: EvaluacionMaceracion }) {
  return (
    <Grilla>
      <Caja etiqueta="Resultado operativo" tono={TONO_RESULTADO[e.resultado]}>
        {NOMBRE_RESULTADO[e.resultado]}
      </Caja>
      <Caja etiqueta="Disposición del producto" tono={e.disposicion === "retener" ? "alerta" : "normal"}>
        {NOMBRE_DISPOSICION[e.disposicion]}
      </Caja>
      <Caja etiqueta="Fundamento" span>
        {e.fundamento}
      </Caja>
      <Caja etiqueta="Responsable y seguimiento">
        {e.responsableSeguimiento || "—"}
        {e.seguimiento && <span className="block text-xs font-medium text-slate-500">{e.seguimiento}</span>}
      </Caja>
      <Caja etiqueta="Evaluado por">
        {e.firma.nombre} ({e.firma.rol})<span className="block text-xs font-medium text-slate-500">{textoFechaHora(localDeISO(e.fecha))}</span>
      </Caja>
    </Grilla>
  );
}

export function Pantalla7({ m, guardarFicha }: { m: Maceracion; guardarFicha: (x: Maceracion) => boolean }) {
  const actuando = useActuando();
  const ultima = ultimaEvaluacion(m);
  const [abierto, setAbierto] = useState(!ultima);
  const [d, setD] = useState<DatosEvaluacion>(VACIA);
  const [error, setError] = useState<string | null>(null);
  const incidencias = getIncidencias();
  const desv = desviaciones(m, incidencias);
  const t = evaluarTiempo(m.inicio.primerContacto, m.separacion.fin, m.parametros.perfil?.valores ?? {});
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.evaluarMac);
  const faltan = faltantesEvaluacion(m, d, incidencias);
  const setDato = (c: Partial<DatosEvaluacion>) => setD((x) => ({ ...x, ...c, ...("firma" in c ? {} : { firma: aFirmaRol(SIN_FIRMA) }) }));

  function guardar() {
    try {
      if (!guardarFicha(registrarEvaluacion(m, d, getIncidencias(), new Date().toISOString()))) return;
      setD(VACIA);
      setAbierto(false);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    }
  }

  return (
    <SectionCard title="Revisión y seguimiento del metanol" subtitle="Calidad evalúa la ejecución y vincula el resultado posterior." icon={ClipboardList}>
      <div className="flex flex-col gap-5">
        <GuiaMaceracion pantalla={7} />
        <Grilla>
          <Caja etiqueta="Duración real" auto>
            {t.minutos === null ? "No acreditada" : `${textoMinutos(t.minutos)} (${t.minutos} min)`}
          </Caja>
          <Caja etiqueta="Evaluación temporal" tono={t.evaluacion === "dentro" ? "ok" : t.evaluacion === "despues" ? "error" : "alerta"}>
            {NOMBRE_EVALUACION_TEMPORAL[t.evaluacion]}
            <span className="block text-xs font-medium opacity-80">{t.motivo}</span>
          </Caja>
          <Caja etiqueta="Desviaciones a la vista" tono={desv.length ? "alerta" : "ok"} span>
            {desv.length ? (
              <ul className="list-disc pl-5">
                {desv.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : (
              "Ninguna: requisitos acreditados"
            )}
          </Caja>
        </Grilla>

        {ultima && evaluacionDesactualizada(m) && (
          <Aviso tono="alerta" titulo="Hay correcciones posteriores a la evaluación vigente">
            Revise los datos corregidos (pantallas 04 y 06) y registre una nueva evaluación de Calidad.
          </Aviso>
        )}
        {ultima && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-bold text-marine-light">Evaluación vigente</p>
            <VistaEvaluacion e={ultima} />
            {m.evaluaciones.length > 1 && (
              <details className="text-sm text-slate-600">
                <summary className="cursor-pointer font-bold">Evaluaciones anteriores ({m.evaluaciones.length - 1}), se conservan</summary>
                <ol className="mt-2 flex flex-col gap-1">
                  {m.evaluaciones.slice(0, -1).map((e) => (
                    <li key={e.id}>
                      {textoFechaHora(localDeISO(e.fecha))} · {NOMBRE_RESULTADO[e.resultado]} · {NOMBRE_DISPOSICION[e.disposicion]} · {e.firma.nombre} · {e.fundamento}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        )}

        {ultima && !abierto && (
          <button type="button" onClick={() => setAbierto(true)} className="self-start px-4 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine hover:bg-slate-50">
            Registrar nueva evaluación
          </button>
        )}

        {abierto && (
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
            <p className="text-sm font-bold text-marine-light">{ultima ? "Nueva evaluación (la anterior se conserva)" : "Evaluación de Calidad"}</p>
            <Grilla>
              <FormField label="Resultado operativo" required>
                <select aria-label="Resultado operativo" value={d.resultado} onChange={(e) => setDato({ resultado: e.target.value as ResultadoOperativo })} className={`${inputBaseClasses} py-2!`}>
                  <option value="" disabled>
                    Elija el resultado…
                  </option>
                  {(Object.keys(NOMBRE_RESULTADO) as ResultadoOperativo[]).map((r) => (
                    <option key={r} value={r} disabled={r === "conforme" && desv.length > 0}>
                      {NOMBRE_RESULTADO[r]}
                      {r === "conforme" && desv.length > 0 ? " (no disponible: hay desviaciones)" : ""}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Disposición del producto" required>
                <select aria-label="Disposición del producto" value={d.disposicion} onChange={(e) => setDato({ disposicion: e.target.value as DisposicionProducto })} className={`${inputBaseClasses} py-2!`}>
                  <option value="" disabled>
                    Seleccionar decisión de Calidad…
                  </option>
                  {(Object.keys(NOMBRE_DISPOSICION) as DisposicionProducto[]).map((r) => (
                    <option key={r} value={r}>
                      {NOMBRE_DISPOSICION[r]}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Fundamento" required>
                  <textarea
                    aria-label="Fundamento"
                    rows={2}
                    value={d.fundamento}
                    onChange={(e) => setDato({ fundamento: e.target.value })}
                    placeholder="Qué se revisó y por qué se decide así"
                    className={`${inputBaseClasses} py-2!`}
                  />
                </FormField>
              </div>
              <FormField label="Responsable del seguimiento" required={d.disposicion === "retener" || d.resultado === "pendiente"}>
                <StyledInput value={d.responsableSeguimiento} onChange={(e) => setDato({ responsableSeguimiento: e.target.value })} placeholder="Nombre" />
              </FormField>
              <FormField label="Seguimiento">
                <StyledInput value={d.seguimiento} onChange={(e) => setDato({ seguimiento: e.target.value })} placeholder="Acción y plazo" />
              </FormField>
            </Grilla>
            <CampoFirma tipo="macEvaluacion" valor={deFirma(d.firma)} onCambiar={(f) => setDato({ firma: aFirmaRol(f) })} />
            {faltan.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {faltan.join(" · ")}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {ultima && (
                <button type="button" onClick={() => setAbierto(false)} className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
                  Cancelar
                </button>
              )}
              <button
                type="button"
                onClick={guardar}
                disabled={faltan.length > 0 || !permitido}
                title={!permitido ? motivoSinRol(ACCIONES.evaluarMac) : undefined}
                className="px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
              >
                Guardar evaluación
              </button>
            </div>
            {!permitido && <p className="self-end text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.evaluarMac)} para evaluar.</p>}
            {error && <Aviso tono="error" titulo={error} />}
          </div>
        )}

        <div className="border-t border-slate-100 pt-5">
          <SeguimientoMetanol m={m} guardarFicha={guardarFicha} />
        </div>
        <p className="text-sm font-medium text-slate-500">{NOTA_PANTALLA_7}</p>
      </div>
    </SectionCard>
  );
}
