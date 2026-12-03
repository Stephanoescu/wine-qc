"use client";

import React, { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_CONTINUACION,
  NOMBRE_RESULTADO,
  comparacionPosterior,
  continuacionesPermitidas,
  decidirContinuacion,
  dePosterior,
  generarMuestrasPosteriores,
  posteriorDe,
  solicitarEvaluacion,
  vistaPosterior,
  type EstadoResultado,
} from "@/lib/dosificacion/cierre";
import { horaControlPosterior } from "@/lib/dosificacion/ejecucion";
import { checksToma, entregaPendiente, entregarMuestras, estadoMuestra, porEntregar, puntosPlan, recibirMuestras, registrarToma, rolPermite, ultimaDelPunto } from "@/lib/dosificacion/muestreo";
import { analisisVigentes } from "@/lib/dosificacion/reglas";
import type { FichaDosificacion, PuntoAnalisis, TipoContinuacion } from "@/lib/dosificacion/tipos";
import { aMinutos, textoFechaHora } from "@/lib/maceracion/tiempo";
import { getIncidencias, incidenciasDe } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { Casilla, quien, registrarIncidenciaDos, useEjecutar } from "./Comunes";
import { GuiaDosificacion } from "./Guia";
import { Entrega, FilaPunto, Recepcion } from "./Pantalla3";
import { FilaAnalisis, FormularioAnalisis } from "./Pantalla4";

type Set = (fn: (x: FichaDosificacion) => FichaDosificacion) => void;

const TONO: Record<EstadoResultado, string> = {
  cumple: "bg-emerald-50 text-emerald-800 border-emerald-200",
  no_cumple: "bg-red-50 text-red-700 border-red-200",
  pendiente: "bg-slate-50 text-slate-600 border-slate-200",
};

function Estado({ e }: { e: EstadoResultado }) {
  return <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded border ${TONO[e]}`}>{NOMBRE_RESULTADO[e]}</span>;
}

const NOMBRE_HOMOGENEIDAD = {
  no_aplica: "No aplica (un solo punto)",
  homogeneo: "Homogéneo",
  no_homogeneo: "No homogéneo",
  sin_criterio: "Sin criterio en el perfil (no se declara Homogéneo)",
  incompleto: "Pendiente: hay resultados por confirmar",
} as const;

export function Pantalla13({ f, set, guardarFicha }: { f: FichaDosificacion; set: Set; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const actuando = useActuando();
  const reloj = useReloj();
  const post = posteriorDe(f);
  const decidida = !!post.decision;
  const puedeTomar = !decidida && !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.muestreoDos);
  const puedeRecibir = !decidida && !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.recepcionMuestrasDos);
  const puedeAnalizar = !decidida && !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.analisisDos);
  const vista = vistaPosterior(f);
  const hora = horaControlPosterior(f);
  const antes = hora && aMinutos(reloj) !== null && aMinutos(reloj)! < aMinutos(hora)!;
  const { error, setError, ejecutar } = useEjecutar(guardarFicha);
  const enVista = (fn: () => FichaDosificacion) => ejecutar(() => dePosterior(f, fn()));
  const ahora = () => new Date().toISOString();
  const puntos = puntosPlan(vista);
  const necesitaToma = puntos.some((p) => {
    const u = ultimaDelPunto(vista, p);
    return !u || estadoMuestra(vista, u) === "no_valida";
  });
  const comp = comparacionPosterior(f);
  const vigentes = new Set(analisisVigentes(vista).map((a) => a.id));
  const v = f.parametros.perfil?.valores ?? {};

  return (
    <SectionCard title="Evaluar el resultado" subtitle="Muestras posteriores por el plan aprobado; pH y AT frente a los objetivos." icon={ClipboardCheck}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={13} />
        <Grilla>
          <Caja etiqueta="Momento del control posterior" tono={antes && !post.decision ? "alerta" : "normal"}>
            {hora ? textoFechaHora(hora) : "Según el perfil"}
            <span className="block text-xs font-medium text-slate-500">{v.controlPosterior || "—"}</span>
          </Caja>
          <Caja etiqueta="Objetivos de la etapa (perfil)">
            pH {comp.objetivos.phMin || "—"}–{comp.objetivos.phMax || "—"} · AT {comp.objetivos.atMin || "—"}–{comp.objetivos.atMax || "—"} g/L
            <span className="block text-xs font-medium text-slate-500">Objetivo de trabajo pH {comp.objetivos.phObjetivo || "—"} (informativo)</span>
          </Caja>
        </Grilla>
        {antes && !post.decision && <Aviso tono="alerta" titulo={`Aún no es el momento indicado: las muestras posteriores tocan a las ${textoFechaHora(hora!)}`} />}

        {!post.muestreo ? (
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
            <p className="text-sm text-slate-700">Se generan con los puntos, la vía y la cantidad del plan aprobado ({puntosPlan(f).join(", ") || "—"}), con códigos nuevos. No reemplazan a las muestras iniciales.</p>
            {puedeTomar ? (
              <button type="button" onClick={() => ejecutar(() => generarMuestrasPosteriores(f, usuarioRegistro()))} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold">
                Generar muestras posteriores
              </button>
            ) : (
              <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.muestreoDos)} para generar las muestras.</p>
            )}
          </div>
        ) : (
          <>
            <p className="text-sm font-black text-marine">Muestras posteriores</p>
            {necesitaToma && puedeTomar && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-bold text-marine-light">Checks de la toma</p>
                {checksToma(vista).map((c) => (
                  <Casilla
                    key={c.id}
                    texto={c.texto}
                    marcado={!!vista.muestreo.checks[c.id]}
                    onCambiar={() =>
                      set((x) => {
                        const vx = vistaPosterior(x);
                        return dePosterior(x, { ...vx, muestreo: { ...vx.muestreo, checks: { ...vx.muestreo.checks, [c.id]: !vx.muestreo.checks[c.id] } } });
                      })
                    }
                  />
                ))}
              </div>
            )}
            <div className="flex flex-col gap-3">
              {puntos.map((p) => (
                <FilaPunto key={p} f={vista} punto={p} puedeTomar={puedeTomar} onRegistrar={(d) => enVista(() => registrarToma(vista, d, usuarioRegistro(), ahora()))} />
              ))}
            </div>
            {porEntregar(vista).length > 0 && !decidida && <Entrega f={vista} puede={puedeTomar} onEntregar={(c) => enVista(() => entregarMuestras(vista, c, usuarioRegistro(), ahora()))} />}
            {entregaPendiente(vista) && !decidida && <Recepcion f={vista} puede={puedeRecibir} onRecibir={(d) => enVista(() => recibirMuestras(vista, d, usuarioRegistro(), ahora()))} />}
            {vista.muestreo.entregas.length > 0 && (
              <ul className="flex flex-col gap-1 text-xs text-slate-600">
                {vista.muestreo.entregas.map((e) => {
                  const r = vista.muestreo.recepciones.find((x) => x.entregaId === e.id);
                  const cod = e.muestras.map((id) => vista.muestreo.muestras.find((m) => m.id === id)?.codigo ?? "").join(", ");
                  return (
                    <li key={e.id}>
                      Entregadas {cod} por {e.por.nombre} · {textoFechaHora(localDeISO(e.fecha))}
                      {r ? ` · Laboratorio recibió: ${r.por.nombre} · ${r.hora ? textoFechaHora(r.hora) : ""} · ${r.condicion}` : " · por recibir"}
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="text-sm font-black text-marine">Análisis posteriores</p>
            {post.analisis.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Muestra / punto</th>
                      <th className="px-3 py-2">pH</th>
                      <th className="px-3 py-2">AT (g/L tartárico)</th>
                      <th className="px-3 py-2">°C</th>
                      <th className="px-3 py-2">Método / punto final</th>
                      <th className="px-3 py-2">Informe</th>
                      <th className="px-3 py-2">Resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {post.analisis.map((a) => (
                      <FilaAnalisis key={a.id} a={a} vigente={vigentes.has(a.id)} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!decidida &&
              (puedeAnalizar ? (
                <FormularioAnalisis f={vista} posterior puntos={puntos as PuntoAnalisis[]} guardarFicha={(x) => guardarFicha(dePosterior(f, x))} />
              ) : (
                <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.analisisDos)} para registrar los análisis posteriores.</p>
              ))}
          </>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-sm font-black text-marine">Inicial · posterior · objetivo</p>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Punto</th>
                  <th className="px-3 py-2">Inicial pH · AT</th>
                  <th className="px-3 py-2">Posterior pH · AT</th>
                  <th className="px-3 py-2">pH</th>
                  <th className="px-3 py-2">AT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comp.filas.map((x) => (
                  <tr key={x.punto}>
                    <td className="px-3 py-2 font-bold text-marine">{x.punto}</td>
                    <td className="px-3 py-2">{x.inicial ? `${x.inicial.ph} · ${x.inicial.at} g/L` : "—"}</td>
                    <td className="px-3 py-2 font-bold text-marine">{x.posterior ? `${x.posterior.ph} · ${x.posterior.at} g/L` : "Pendiente"}</td>
                    <td className="px-3 py-2">
                      <Estado e={x.estadoPh} />
                    </td>
                    <td className="px-3 py-2">
                      <Estado e={x.estadoAt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Grilla>
            <Caja etiqueta="Homogeneidad (criterio del perfil)" tono={comp.homogeneidad.estado === "homogeneo" ? "ok" : comp.homogeneidad.estado === "no_aplica" ? "normal" : "alerta"}>
              {NOMBRE_HOMOGENEIDAD[comp.homogeneidad.estado]}
              {comp.homogeneidad.difPh !== null && (
                <span className="block text-xs font-medium opacity-80">
                  Diferencia pH {formatear(comp.homogeneidad.difPh, 2, 2)} (máx. {v.homogeneidadPh || "—"}) · AT {formatear(comp.homogeneidad.difAt, 2, 1)} g/L (máx. {v.homogeneidadAt || "—"})
                </span>
              )}
            </Caja>
            <Caja etiqueta="Resultado del control" tono={comp.global === "cumple" ? "ok" : comp.global === "no_cumple" ? "alerta" : "normal"}>
              {NOMBRE_RESULTADO[comp.global]}
              <span className="block text-xs font-medium opacity-80">Cumple: pH y AT dentro del intervalo del perfil y homogeneidad conforme</span>
            </Caja>
          </Grilla>
        </div>

        {comp.global === "no_cumple" && !post.decision && (
          <Aviso tono="error" titulo="Resultado fuera de objetivo: mantener el lote pendiente">
            <div className="flex flex-col gap-2">
              <span>Producción y Laboratorio revisan ejecución y homogeneidad con Enología. Se conserva el historial de ácido; la app no calcula otra adición. Una nueva intervención requiere otra orden vinculada a esta (pantalla 14).</span>
              {post.evaluacionSolicitada ? (
                <strong>Evaluación solicitada · {getIncidencias().find((i) => i.id === post.evaluacionSolicitada!.incidenciaId)?.codigo ?? ""} · {quien(post.evaluacionSolicitada.por, post.evaluacionSolicitada.fecha)}</strong>
              ) : (
                <button
                  type="button"
                  disabled={!actuando}
                  onClick={() => {
                    try {
                      const inc = registrarIncidenciaDos(
                        f,
                        13,
                        {
                          tipo: "Resultado posterior fuera de objetivo",
                          hecho: comp.filas.map((x) => `${x.punto}: pH ${x.posterior?.ph ?? "—"} (${NOMBRE_RESULTADO[x.estadoPh]}), AT ${x.posterior?.at ?? "—"} (${NOMBRE_RESULTADO[x.estadoAt]})`).join("; ") + ` · homogeneidad: ${NOMBRE_HOMOGENEIDAD[comp.homogeneidad.estado]}`,
                          accionInmediata: "Lote pendiente; evaluación de Enología antes de otra intervención.",
                        },
                        usuarioRegistro(),
                      );
                      ejecutar(() => solicitarEvaluacion(f, inc.id, usuarioRegistro(), ahora()));
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "No se pudo solicitar la evaluación");
                    }
                  }}
                  className="self-start px-4 py-2 rounded-lg bg-red-700 text-white text-sm font-bold disabled:opacity-50"
                >
                  Solicitar evaluación
                </button>
              )}
            </div>
          </Aviso>
        )}

        {post.decision ? (
          <Aviso tono={post.decision.tipo === "continuar" ? "ok" : "alerta"} titulo={`${NOMBRE_CONTINUACION[post.decision.tipo]} · ${post.decision.firma.nombre} (${post.decision.firma.rol}) · ${textoFechaHora(localDeISO(post.decision.firma.fecha))}`}>
            {post.decision.motivo} · Siguiente control: {post.decision.siguienteControl}
          </Aviso>
        ) : (
          post.muestreo && comp.global !== "pendiente" && <Decision f={f} onDecidir={(d) => ejecutar(() => decidirContinuacion(f, d, incidenciasDe("dosificacion", f.id)))} />
        )}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

function Decision({ f, onDecidir }: { f: FichaDosificacion; onDecidir: (d: { tipo: TipoContinuacion; motivo: string; siguienteControl: string; firma: ReturnType<typeof aFirmaRol> }) => boolean }) {
  const ops = continuacionesPermitidas(f, incidenciasDe("dosificacion", f.id));
  const [tipo, setTipo] = useState<TipoContinuacion | "">("");
  const [motivo, setMotivo] = useState("");
  const [siguiente, setSiguiente] = useState("");
  const [firma, setFirma] = useState(SIN_FIRMA);
  const elegida = ops.find((o) => o.tipo === tipo);
  const cambio = () => setFirma(SIN_FIRMA);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Decisión de Enología: continuación o retención</p>
      <p className="text-xs text-slate-600">Enología revisa resultados, homogeneidad, cantidad e incidencias. Una nueva intervención requiere otra orden vinculada a esta.</p>
      <div role="radiogroup" aria-label="Decisión" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {ops.map((o) => (
          <button
            key={o.tipo}
            type="button"
            role="radio"
            aria-checked={tipo === o.tipo}
            disabled={!!o.motivo}
            onClick={() => (setTipo(o.tipo), cambio())}
            className={`px-3 py-3 rounded-xl border-2 text-sm font-bold text-left disabled:cursor-not-allowed ${tipo === o.tipo ? "border-marine bg-marine/5 text-marine" : o.motivo ? "border-dashed border-slate-200 text-slate-400" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            {o.tipo === "continuar" ? "Autorizar continuación" : "Retener para evaluación"}
            {o.motivo && <span className="block text-[11px] font-medium">{o.motivo}</span>}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Motivo" required>
          <StyledInput aria-label="Motivo de la decisión" value={motivo} onChange={(e) => (setMotivo(e.target.value), cambio())} placeholder="Resultados, homogeneidad, cantidad e incidencias" />
        </FormField>
        <FormField label="Siguiente control" required>
          <StyledInput aria-label="Siguiente control" value={siguiente} onChange={(e) => (setSiguiente(e.target.value), cambio())} placeholder="Próximo control durante fermentación" />
        </FormField>
      </div>
      <CampoFirma tipo="dosContinuacion" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
      <button
        type="button"
        disabled={!elegida || !!elegida.motivo || !motivo.trim() || !siguiente.trim() || !firma.nombre}
        onClick={() => tipo && onDecidir({ tipo, motivo, siguienteControl: siguiente, firma: aFirmaRol(firma) })}
        className="self-end px-6 py-3 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-200"
      >
        {tipo === "retener" ? "Retener para evaluación" : "Autorizar continuación"}
      </button>
    </div>
  );
}
