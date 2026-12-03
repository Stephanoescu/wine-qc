"use client";

import React, { useState } from "react";
import { CheckSquare, Square, TestTubes } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_ESTADO_MUESTRA,
  NOMBRE_VIA,
  SIN_VIA,
  checksToma,
  elegirVia,
  entregaPendiente,
  entregarMuestras,
  estadoMuestra,
  faltantesEntrega,
  faltantesPantalla3,
  faltantesRecepcion,
  faltantesToma,
  planMuestreo,
  porEntregar,
  puntosPlan,
  recepcionDeMuestra,
  recibirMuestras,
  registrarToma,
  rolPermite,
  ultimaDelPunto,
  type EstadoMuestra,
  type ViaMuestreo,
} from "@/lib/dosificacion/muestreo";
import { CHECKS_CIERRE_MUESTREO } from "@/lib/dosificacion/textos";
import type { FichaDosificacion, MuestraDos, PuntoMuestra } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { useReloj } from "@/lib/use-reloj";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { GuiaDosificacion } from "./Guia";

type Set = (fn: (x: FichaDosificacion) => FichaDosificacion) => void;
const TONO_MUESTRA: Record<EstadoMuestra, string> = {
  tomada: "bg-slate-50 text-slate-700 border-slate-200",
  entregada: "bg-amber-50 text-amber-900 border-amber-200",
  valida: "bg-emerald-50 text-emerald-800 border-emerald-200",
  no_valida: "bg-red-50 text-red-700 border-red-200",
};

function Casilla({ marcado, texto, onCambiar, deshabilitado }: { marcado: boolean; texto: string; onCambiar: () => void; deshabilitado?: boolean }) {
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

export function Pantalla3({ f, set, guardarFicha, bloqueada }: { f: FichaDosificacion; set: Set; guardarFicha: (x: FichaDosificacion) => boolean; bloqueada: boolean }) {
  const actuando = useActuando();
  const puedeTomar = !bloqueada && !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.muestreoDos);
  const puedeRecibir = !bloqueada && !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.recepcionMuestrasDos);
  const plan = planMuestreo(f);
  const via = f.muestreo.via;
  const puntos = puntosPlan(f);
  const faltan = faltantesPantalla3(f);
  const [error, setError] = useState<string | null>(null);
  const necesitaToma = puntos.some((p) => {
    const u = ultimaDelPunto(f, p);
    return !u || estadoMuestra(f, u) === "no_valida";
  });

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

  function cambiarVia(v: ViaMuestreo) {
    try {
      set((x) => elegirVia(x, v));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cambiar la vía");
    }
  }

  return (
    <SectionCard title="Tomar y entregar las muestras" subtitle="Muestrear por la vía aprobada, rotular y entregar a Laboratorio." icon={TestTubes}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={3} />

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
          <p className="text-sm font-black text-marine">Plan de muestreo</p>
          {plan.vias.length === 0 ? (
            <Aviso tono="error" titulo={SIN_VIA}>
              {f.parametros.perfil ? `El perfil ${f.parametros.perfil.codigo} v${f.parametros.perfil.version} no autoriza ninguna vía.` : "La operación no tiene Parámetros de Dosificación aprobados."} Los demás parámetros faltantes no bloquean el muestreo.
            </Aviso>
          ) : (
            <Grilla>
              <Caja etiqueta="Cantidad solicitada por Laboratorio">{plan.cantidadMl ? `${plan.cantidadMl} mL por punto` : "Por definir en el perfil"}</Caja>
              <Caja etiqueta="Vías autorizadas">{plan.vias.map((v) => NOMBRE_VIA[v]).join(" · ")}</Caja>
              <Caja etiqueta="Puntos aprobados">
                {plan.alturas.length > 0 && <span className="block">Por alturas: {plan.alturas.map((a) => `${a.punto} ${a.profundidad}`).join(" · ")}</span>}
                {plan.vias.includes("valvula") && <span className="block">Por válvula: {plan.puntoValvula || "—"}</span>}
              </Caja>
              <Caja etiqueta="Entrega a Laboratorio">{plan.entrega || "Por definir en el perfil"}</Caja>
              {plan.ruta && (
                <Caja etiqueta="Ruta aprobada" span>
                  {plan.ruta}
                </Caja>
              )}
            </Grilla>
          )}
          <p className="text-xs font-medium text-slate-500">
            El número de muestras depende del plan del tanque{f.identificacion.lotes.length > 1 ? `, aunque haya ${f.identificacion.lotes.length} lotes de origen` : ""}.
          </p>
        </div>

        {plan.vias.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Vía de muestreo</p>
            <div role="radiogroup" aria-label="Vía de muestreo" className="grid grid-cols-2 gap-2">
              {(["valvula", "alturas"] as const).map((v) => {
                const autorizada = plan.vias.includes(v);
                return (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={via === v}
                    disabled={!autorizada || f.muestreo.muestras.length > 0 || !puedeTomar}
                    onClick={() => cambiarVia(v)}
                    className={`px-3 py-3 rounded-xl border-2 text-sm font-bold disabled:cursor-not-allowed ${via === v ? "border-marine bg-marine/5 text-marine" : autorizada ? "border-slate-200 text-slate-600 hover:bg-slate-50" : "border-dashed border-slate-200 text-slate-400"}`}
                  >
                    {NOMBRE_VIA[v]}
                    {!autorizada && <span className="block text-[11px] font-medium">No autorizada en el perfil</span>}
                  </button>
                );
              })}
            </div>
            {f.muestreo.muestras.length > 0 && <p className="text-xs text-slate-500">Con tomas registradas la vía no se cambia.</p>}
            {!puedeTomar && !bloqueada && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.muestreoDos)} para registrar tomas.</p>}
          </div>
        )}

        {error && <Aviso tono="error" titulo={error} />}

        {via && necesitaToma && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Checks de la toma</p>
            {checksToma(f).map((c) => (
              <Casilla
                key={c.id}
                texto={c.texto}
                marcado={!!f.muestreo.checks[c.id]}
                deshabilitado={!puedeTomar}
                onCambiar={() => set((x) => ({ ...x, muestreo: { ...x.muestreo, checks: { ...x.muestreo.checks, [c.id]: !x.muestreo.checks[c.id] } } }))}
              />
            ))}
          </div>
        )}

        {via && (
          <div className="flex flex-col gap-3">
            {puntos.map((p) => (
              <FilaPunto key={p} f={f} punto={p} puedeTomar={puedeTomar} onRegistrar={(d) => ejecutar(() => registrarToma(f, d, usuarioRegistro(), new Date().toISOString()))} />
            ))}
          </div>
        )}

        {porEntregar(f).length > 0 && <Entrega f={f} puede={puedeTomar} onEntregar={(c) => ejecutar(() => entregarMuestras(f, c, usuarioRegistro(), new Date().toISOString()))} />}
        {entregaPendiente(f) && (
          <Recepcion f={f} puede={puedeRecibir} onRecibir={(d) => ejecutar(() => recibirMuestras(f, d, usuarioRegistro(), new Date().toISOString()))} />
        )}

        {f.muestreo.entregas.length > 0 && (
          <ul className="flex flex-col gap-1 text-xs text-slate-600">
            {f.muestreo.entregas.map((e) => {
              const r = f.muestreo.recepciones.find((x) => x.entregaId === e.id);
              const cod = e.muestras.map((id) => f.muestreo.muestras.find((m) => m.id === id)?.codigo ?? "").join(", ");
              return (
                <li key={e.id}>
                  Entregadas {cod} por {e.por.nombre} · {textoFechaHora(localDeISO(e.fecha))} (acceso cerrado con venteo, rotuladas)
                  {r ? ` · Laboratorio recibió: ${r.por.nombre} · ${r.hora ? textoFechaHora(r.hora) : textoFechaHora(localDeISO(r.fecha))} · ${r.condicion}` : " · por recibir"}
                </li>
              );
            })}
          </ul>
        )}

        {faltan.length ? (
          <Aviso tono="alerta" titulo="Antes de los análisis">
            <ul className="list-disc pl-5">
              {faltan.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Aviso>
        ) : (
          <Aviso tono="ok" titulo="Cada punto del plan tiene su muestra recibida y válida: continúe con los análisis." />
        )}
      </div>
    </SectionCard>
  );
}

export function FilaPunto({ f, punto, puedeTomar, onRegistrar }: { f: FichaDosificacion; punto: PuntoMuestra; puedeTomar: boolean; onRegistrar: (d: { punto: PuntoMuestra; profundidad: string; cantidadMl: string; fecha: string; purga?: string }) => boolean }) {
  const reloj = useReloj();
  const plan = planMuestreo(f);
  const valvula = punto === "Válvula";
  const aprobada = valvula ? plan.puntoValvula : plan.alturas.find((a) => a.punto === punto)?.profundidad ?? "";
  const tomas = f.muestreo.muestras.filter((m) => m.punto === punto);
  const ult = tomas[tomas.length - 1] ?? null;
  const toca = !ult || estadoMuestra(f, ult) === "no_valida";
  const [d, setD] = useState({ profundidad: "", cantidadMl: "", fecha: "", purga: "" });
  const datos = { punto, profundidad: d.profundidad, cantidadMl: d.cantidadMl, fecha: d.fecha || reloj, ...(valvula ? { purga: d.purga } : {}) };
  const falta = faltantesToma(f, datos);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className="text-sm font-black text-marine">{valvula ? "Por válvula" : `Punto ${punto}`}</p>
        <p className="text-xs font-medium text-slate-500">
          {valvula ? "Punto de acceso aprobado" : "Profundidad aprobada"}: {aprobada || "—"}
          {plan.cantidadMl ? ` · ${plan.cantidadMl} mL` : ""}
        </p>
      </div>
      {tomas.length > 0 && <ListaTomas f={f} tomas={tomas} />}
      {toca &&
        (puedeTomar ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <FormField label={valvula ? "Punto de acceso" : "Profundidad real"} required>
                <StyledInput aria-label={valvula ? "Punto de acceso" : `Profundidad real ${punto}`} value={d.profundidad} onChange={(e) => setD((x) => ({ ...x, profundidad: e.target.value }))} placeholder={valvula ? "Válvula usada" : "Profundidad medida"} />
              </FormField>
              {valvula && (
                <FormField label="Criterio de purga aplicado" required ayuda={plan.criterioPurga ? `Aprobado: ${plan.criterioPurga}` : undefined}>
                  <StyledInput aria-label="Criterio de purga" value={d.purga} onChange={(e) => setD((x) => ({ ...x, purga: e.target.value }))} placeholder="Purga realizada" />
                </FormField>
              )}
              <FormField label="Cantidad de muestra" required>
                <NumeroInput aria-label={`Cantidad ${punto}`} unidad="mL" value={d.cantidadMl} onChange={(v) => setD((x) => ({ ...x, cantidadMl: v }))} placeholder="mL" />
              </FormField>
              <CampoFechaHora etiqueta="Fecha y hora de la toma" requerido valor={d.fecha || reloj} onCambiar={(v) => setD((x) => ({ ...x, fecha: v }))} ahora={reloj} />
            </div>
            {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
            <button
              type="button"
              disabled={falta.length > 0}
              onClick={() => onRegistrar(datos) && setD({ profundidad: "", cantidadMl: "", fecha: "", purga: "" })}
              className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              {ult ? "Repetir muestra" : "Registrar toma"}
            </button>
          </>
        ) : (
          <p className="text-xs font-medium text-slate-500">{ult ? "Muestra no válida: falta repetirla." : "Toma pendiente."}</p>
        ))}
    </div>
  );
}

export function ListaTomas({ f, tomas }: { f: FichaDosificacion; tomas: MuestraDos[] }) {
  return (
    <ul className="flex flex-col divide-y divide-slate-100 rounded-lg border border-slate-100">
      {tomas.map((m) => {
        const e = estadoMuestra(f, m);
        const nv = recepcionDeMuestra(f, m.id).noValida;
        return (
          <li key={m.id} className="px-3 py-2 text-sm flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono font-bold text-marine">{m.codigo}</span>
            <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded border ${TONO_MUESTRA[e]}`}>{NOMBRE_ESTADO_MUESTRA[e]}</span>
            <span className="text-slate-700">{m.profundidad}</span>
            <span className="text-slate-700">{m.cantidadMl} mL</span>
            {m.purga && <span className="text-slate-600">Purga: {m.purga}</span>}
            <span className="text-xs text-slate-500">
              {textoFechaHora(m.fecha)} · {m.responsable}
            </span>
            {nv && <span className="basis-full text-xs font-bold text-red-700">No válida: {nv.motivo} (se conserva)</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function Entrega({ f, puede, onEntregar }: { f: FichaDosificacion; puede: boolean; onEntregar: (c: { accesoCerrado: boolean; rotuladas: boolean }) => boolean }) {
  const [c, setC] = useState({ accesoCerrado: false, rotuladas: false });
  const falta = faltantesEntrega(f, c);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Al terminar: cerrar y entregar ({porEntregar(f).map((m) => m.codigo).join(", ")})</p>
      {CHECKS_CIERRE_MUESTREO.map((x) => (
        <Casilla key={x.id} texto={x.texto} marcado={c[x.id]} deshabilitado={!puede} onCambiar={() => setC((y) => ({ ...y, [x.id]: !y[x.id] }))} />
      ))}
      {puede ? (
        <>
          {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
          <button type="button" disabled={falta.length > 0} onClick={() => onEntregar(c) && setC({ accesoCerrado: false, rotuladas: false })} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
            Entregar a Laboratorio
          </button>
        </>
      ) : (
        <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.muestreoDos)} para entregar.</p>
      )}
    </div>
  );
}

export function Recepcion({ f, puede, onRecibir }: { f: FichaDosificacion; puede: boolean; onRecibir: (d: { hora: string; condicion: string; noValidas: { muestraId: string; motivo: string }[] }) => boolean }) {
  const reloj = useReloj();
  const e = entregaPendiente(f)!;
  const muestras = e.muestras.map((id) => f.muestreo.muestras.find((m) => m.id === id)).filter((m): m is MuestraDos => !!m);
  const [hora, setHora] = useState("");
  const [condicion, setCondicion] = useState("");
  const [noValidas, setNoValidas] = useState<Record<string, string | undefined>>({});
  const datos = { hora: hora || reloj, condicion, noValidas: Object.entries(noValidas).filter((x): x is [string, string] => x[1] !== undefined).map(([muestraId, motivo]) => ({ muestraId, motivo })) };
  const falta = faltantesRecepcion(f, datos);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Recepción en Laboratorio</p>
      {puede ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <CampoFechaHora etiqueta="Hora de recepción" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
            <FormField label="Condición de las muestras" required>
              <StyledInput aria-label="Condición de las muestras" value={condicion} onChange={(x) => setCondicion(x.target.value)} placeholder="Rótulo, cierre, temperatura…" />
            </FormField>
          </div>
          <ul className="flex flex-col gap-2">
            {muestras.map((m) => {
              const nv = noValidas[m.id] !== undefined;
              return (
                <li key={m.id} className="flex flex-col gap-2 rounded-lg border border-slate-100 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-marine flex-1">
                      {m.codigo} · {m.punto}
                    </span>
                    <div role="radiogroup" aria-label={`Validez ${m.codigo}`} className="flex gap-2">
                      <button type="button" role="radio" aria-checked={!nv} onClick={() => setNoValidas((x) => ({ ...x, [m.id]: undefined }))} className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${!nv ? "bg-emerald-100 border-emerald-300 text-emerald-800" : "bg-white border-slate-300 text-slate-600"}`}>
                        Válida
                      </button>
                      <button type="button" role="radio" aria-checked={nv} onClick={() => setNoValidas((x) => ({ ...x, [m.id]: x[m.id] ?? "" }))} className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${nv ? "bg-red-100 border-red-300 text-red-800" : "bg-white border-slate-300 text-slate-600"}`}>
                        No válida
                      </button>
                    </div>
                  </div>
                  {nv && <StyledInput aria-label={`Motivo ${m.codigo}`} value={noValidas[m.id] ?? ""} onChange={(x) => { const t = x.target.value; setNoValidas((y) => ({ ...y, [m.id]: t })); }} placeholder="Motivo (contaminación, pérdida de identidad…)" />}
                </li>
              );
            })}
          </ul>
          {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
          <button type="button" disabled={falta.length > 0} onClick={() => onRecibir(datos) && (setCondicion(""), setNoValidas({}))} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
            Confirmar recepción
          </button>
          <p className="text-[11px] text-slate-500">Una muestra no válida habilita «Repetir muestra» en su punto; la anterior se conserva.</p>
        </>
      ) : (
        <p className="text-xs font-bold text-amber-900">
          Entregadas {muestras.map((m) => m.codigo).join(", ")}: {motivoSinRol(ACCIONES.recepcionMuestrasDos)} para confirmar la recepción.
        </p>
      )}
    </div>
  );
}
