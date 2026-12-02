"use client";

import React, { useState } from "react";
import { Waves } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando } from "@/lib/demo/usuarios";
import { textoFechaHora, textoHora } from "@/lib/maceracion/tiempo";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { actualizarLectura, avance, calculoTanques, confirmarReanudacion, controlDe, faltantesControl, faltantesInicio, lectura, pausaAbierta, registrarControl, registrarInicio, registrarOmitido } from "@/lib/trasiego/reglas";
import { NOTA_ALCANCE, NOTA_TRA_5, RESPUESTAS } from "@/lib/trasiego/textos";
import { NOMBRE_MOMENTO, type ClaveRespuesta, type ControlTrasiego, type FichaTrasiego, type MomentoControl } from "@/lib/trasiego/tipos";
import { useReloj } from "@/lib/use-reloj";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput } from "@/components/recepcion/WizardUI";
import { contexto } from "@/components/maceracion/Comunes";
import { GuiaTra } from "./Comunes";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);
const MOMENTOS: MomentoControl[] = ["inicio", "cincuenta", "final_previo"];
export type EjecutarTra = (fn: (f: FichaTrasiego) => { ficha: FichaTrasiego; incidencias?: import("@/lib/operacion/incidencias").Incidencia[] }) => string | null;

export function Pantalla5Tra({ f, set, ejecutar }: { f: FichaTrasiego; set: (fn: (x: FichaTrasiego) => FichaTrasiego) => void; ejecutar: EjecutarTra }) {
  const reloj = useReloj();
  const actuando = useActuando();
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.operarTrasiego);
  const t = f.transferencia;
  const cerrado = !!f.cierre.registro;
  const prog = calculoTanques(f).programado;
  const primeraPendiente = MOMENTOS.find((m) => !controlDe(f, m)) ?? "cincuenta";
  const [tab, setTab] = useState<MomentoControl>(cerrado ? "cincuenta" : primeraPendiente);
  const [error, setError] = useState<string | null>(null);
  const control = controlDe(f, tab);
  const lecturaMostrada = control?.tipo === "control" ? control.lectura : t.lecturaActual;
  const av = avance(f, lecturaMostrada);
  const pausa = pausaAbierta(f);
  const [nuevaLectura, setNuevaLectura] = useState("");

  if (!t.inicio) {
    const falta = faltantesInicio(f, reloj);
    return (
      <SectionCard title="Transferencia y control del aire" subtitle="Registrar observaciones reales durante el flujo de vino." icon={Waves}>
        <div className="flex flex-col gap-5">
          <GuiaTra pantalla={5} />
          <Grilla>
            <CampoFechaHora etiqueta="Inicio real (con vino circulando)" requerido valor={t.inicioReal} onCambiar={(v) => set((x) => ({ ...x, transferencia: { ...x.transferencia, inicioReal: v } }))} ahora={reloj} />
            <FormField label="Lectura inicial del contador (L)" required ayuda="Lectura acumulada antes del arranque">
              <NumeroInput unidad="L" value={t.lecturaInicial} onChange={(v) => set((x) => ({ ...x, transferencia: { ...x.transferencia, lecturaInicial: v } }))} placeholder="Lectura" />
            </FormField>
          </Grilla>
          {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
          <button
            type="button"
            disabled={falta.length > 0 || !permitido}
            title={!permitido ? motivoSinRol(ACCIONES.operarTrasiego) : undefined}
            onClick={() => setError(ejecutar((x) => ({ ficha: registrarInicio(x, contexto()) })))}
            className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
          >
            Registrar inicio
          </button>
          {error && <Aviso tono="error" titulo={error} />}
          <p className="text-xs text-slate-500">La web registra, no acciona la bomba. {NOTA_ALCANCE}</p>
        </div>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Transferencia y control del aire" subtitle="Registrar observaciones reales durante el flujo de vino." icon={Waves}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={5} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
          <p className="text-lg font-black text-marine">Lectura inicial: {L(lectura(t.lecturaInicial))}</p>
          <p className="text-lg font-black text-marine">
            Lectura {control?.tipo === "control" ? `al ${NOMBRE_MOMENTO[tab]}` : "actual"}: {L(lectura(lecturaMostrada))}
          </p>
        </div>
        <div className="relative h-12 rounded-xl bg-slate-200/70 overflow-hidden" aria-label="Avance">
          <div className="absolute inset-y-0 left-0 bg-marine/30" style={{ width: `${Math.max(0, Math.min(100, av.porcentaje ?? 0))}%` }} />
          <p className="relative h-full flex items-center px-4 text-lg font-black text-marine">
            {av.transferido === null ? "Sin lectura" : `${L(av.transferido)} de ${L(prog)}`}
            {av.porcentaje !== null && ` · ${formatear(av.porcentaje, 1, 0)} %`}
          </p>
        </div>
        <p className="text-xs text-slate-500">
          Transferido = lectura − lectura inicial; avance = transferido ÷ programado × 100. Inicio real {textoFechaHora(t.inicioReal)}.{cerrado && ` Lectura final (cierre): ${L(lectura(f.cierre.lecturaFinal))}.`}
        </p>

        {!cerrado && (
          <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
            <FormField label="Lectura actual del contador (L)">
              <NumeroInput unidad="L" value={nuevaLectura} onChange={setNuevaLectura} placeholder={t.lecturaActual || "Lectura"} />
            </FormField>
            <button
              type="button"
              disabled={!nuevaLectura || !permitido}
              onClick={() => {
                const e = ejecutar((x) => ({ ficha: actualizarLectura(x, nuevaLectura) }));
                setError(e);
                if (!e) setNuevaLectura("");
              }}
              className="px-4 py-3 rounded-xl border border-marine/30 text-sm font-bold text-marine disabled:opacity-40"
            >
              Actualizar lectura
            </button>
          </div>
        )}

        {pausa && !cerrado && <Reanudacion f={f} reloj={reloj} ejecutar={ejecutar} />}

        <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Tarjetas de control">
          {MOMENTOS.map((m) => {
            const c = controlDe(f, m);
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={tab === m}
                onClick={() => setTab(m)}
                className={`px-2 py-2.5 rounded-xl border text-sm font-bold ${tab === m ? "bg-marine text-white border-marine" : "bg-white text-marine border-slate-300"}`}
              >
                {NOMBRE_MOMENTO[m]}
                {c ? (c.tipo === "no_realizado" ? " · omitido" : " registrado") : ""}
              </button>
            );
          })}
        </div>

        {control ? <VistaControl f={f} c={control} /> : cerrado ? <Aviso tono="alerta" titulo={`Control ${NOMBRE_MOMENTO[tab]} sin registrar`} /> : null}
        {!cerrado && (!control || (control.tipo === "control" && RESPUESTAS.some((x) => control.respuestas[x.clave] === false))) && (
          permitido ? <FormularioControl key={`${tab}-${f.transferencia.controles.length}`} f={f} momento={tab} recontrolDe={control?.id} reloj={reloj} ejecutar={ejecutar} /> : <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.operarTrasiego)} para registrar controles.</p>
        )}
        {error && <Aviso tono="error" titulo={error} />}
        <p className="text-sm font-medium text-slate-500">{NOTA_TRA_5}</p>
        <p className="text-xs text-slate-500">Ventana del 50 %: la define Enología en el piloto (por definir; no se evalúa). {NOTA_ALCANCE}</p>
      </div>
    </SectionCard>
  );
}

function VistaControl({ f, c }: { f: FichaTrasiego; c: ControlTrasiego }) {
  const av = avance(f, c.lectura);
  const anteriores = f.transferencia.controles.filter((x) => x.momento === c.momento && x.id !== c.id);
  const inc = c.incidenciaId ? getIncidencias().find((i) => i.id === c.incidenciaId) : null;
  if (c.tipo === "no_realizado")
    return (
      <Aviso tono="alerta" titulo={`Control ${NOMBRE_MOMENTO[c.momento]} no realizado`}>
        {c.motivo} · {c.registro.por.nombre} · {textoFechaHora(localDeISO(c.registro.fecha))}
        {inc ? ` · ${inc.codigo}` : ""}
      </Aviso>
    );
  return (
    <div className="flex flex-col gap-3">
      <Grilla>
        <Caja etiqueta="Hora real">{textoFechaHora(c.hora)}</Caja>
        <Caja etiqueta="Lectura / volumen observado">
          {L(lectura(c.lectura))} · {L(av.transferido)} transferidos{av.porcentaje !== null ? ` (${formatear(av.porcentaje, 1, 0)} %)` : ""}
        </Caja>
        {RESPUESTAS.map((r) => (
          <Caja key={r.clave} etiqueta={r.texto} tono={c.respuestas[r.clave] ? "ok" : "error"}>
            {c.respuestas[r.clave] ? "Sí" : "No"}
          </Caja>
        ))}
        <Caja etiqueta="Responsable" span>
          {c.registro.por.nombre} ({c.registro.por.rol}) · registrado {textoFechaHora(localDeISO(c.registro.fecha))}
          {c.recontrolDe && <span className="block text-xs font-medium text-slate-500">Recontrol (el control original se conserva)</span>}
          {inc && <span className="block text-xs font-bold text-red-700">Incidencia {inc.codigo} · {inc.hallazgo.tipo}</span>}
        </Caja>
      </Grilla>
      {anteriores.length > 0 && (
        <details className="text-sm text-slate-600">
          <summary className="cursor-pointer font-bold">Controles anteriores de este momento ({anteriores.length}), se conservan</summary>
          <ul className="mt-1">
            {anteriores.map((x) => (
              <li key={x.id}>
                {textoHora(x.hora)} · {x.lectura} L · {RESPUESTAS.filter((r) => x.respuestas[r.clave] === false).map((r) => `No: ${r.texto.toLowerCase()}`).join(", ") || "todo Sí"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const SIN_RESPUESTAS: Record<ClaveRespuesta, boolean | null> = { descargaEstable: null, sinCaidaLibre: null, sinSalpicaduras: null, conexionesSinAnomalias: null };

function FormularioControl({ f, momento, recontrolDe, reloj, ejecutar }: { f: FichaTrasiego; momento: MomentoControl; recontrolDe?: string; reloj: string; ejecutar: EjecutarTra }) {
  const [hora, setHora] = useState("");
  const [lect, setLect] = useState("");
  const [resp, setResp] = useState(SIN_RESPUESTAS);
  const [omitir, setOmitir] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const datos = { momento, hora: hora || reloj, lectura: lect, respuestas: resp, ...(recontrolDe ? { recontrolDe } : {}) };
  const falta = faltantesControl(f, datos, reloj);
  const p50 = calculoTanques(f).punto50;
  const ini = lectura(f.transferencia.lecturaInicial);
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">
        {recontrolDe ? "Recontrol" : "Control"} · {NOMBRE_MOMENTO[momento]}
        {momento === "cincuenta" && p50 !== null && ini !== null && <span className="font-medium text-slate-500"> · punto 50 % = {L(p50)} (contador ≈ {L(ini + p50)})</span>}
      </p>
      {omitir ? (
        <div className="flex flex-col gap-2">
          <FormField label="Motivo del control omitido" required>
            <StyledInput value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Qué impidió el control" />
          </FormField>
          <div className="flex gap-2">
            <button type="button" disabled={!motivo.trim()} onClick={() => setError(ejecutar((x) => registrarOmitido(x, { momento, motivo }, contexto())))} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-bold disabled:opacity-50">
              Registrar control omitido
            </button>
            <button type="button" onClick={() => setOmitir(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-600">
              Cancelar
            </button>
          </div>
          <p className="text-[11px] text-slate-500">Registre No realizado y motivo. No reconstruya una observación pasada.</p>
        </div>
      ) : (
        <>
          <Grilla>
            <CampoFechaHora etiqueta="Hora real" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
            <FormField label="Lectura del contador (L)" required>
              <NumeroInput unidad="L" value={lect} onChange={setLect} placeholder="Lectura acumulada" />
            </FormField>
            {RESPUESTAS.map((r) => (
              <SiNo key={r.clave} pregunta={r.texto} value={resp[r.clave]} siEsBueno onChange={(v) => setResp((x) => ({ ...x, [r.clave]: v }))} />
            ))}
          </Grilla>
          {RESPUESTAS.some((r) => resp[r.clave] === false) && <Aviso tono="error" titulo="Un No exige detener físicamente y registrar incidencia: al guardar, la operación queda Pausada." />}
          {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {!recontrolDe && (
              <button type="button" onClick={() => setOmitir(true)} className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-sm font-bold text-red-700">
                Registrar control omitido
              </button>
            )}
            <button type="button" disabled={falta.length > 0} onClick={() => setError(ejecutar((x) => registrarControl(x, datos, contexto())))} className="px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
              Guardar control
            </button>
          </div>
        </>
      )}
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}

function Reanudacion({ f, reloj, ejecutar }: { f: FichaTrasiego; reloj: string; ejecutar: EjecutarTra }) {
  const p = pausaAbierta(f)!;
  const [hora, setHora] = useState("");
  const [autorizacion, setAutorizacion] = useState("");
  const [verificacion, setVerificacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-red-200 bg-red-50/50 p-3 sm:p-4">
      <p className="text-sm font-black text-red-800">Pausada desde las {textoHora(p.inicio)} · {p.motivo}</p>
      <p className="text-xs text-red-800">Registre la corrección y el recontrol en la incidencia; luego confirme la reanudación. Si persiste, vuelva a detener y marque Pendiente de evaluación.</p>
      <Grilla>
        <CampoFechaHora etiqueta="Hora real de reanudación" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
        <FormField label="Autorización (cuando corresponda)">
          <StyledInput value={autorizacion} onChange={(e) => setAutorizacion(e.target.value)} placeholder="Quién autorizó" />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Resultado de la verificación" required>
            <StyledInput value={verificacion} onChange={(e) => setVerificacion(e.target.value)} placeholder="Ej.: descarga reubicada y fijada; recontrol conforme" />
          </FormField>
        </div>
      </Grilla>
      <button
        type="button"
        disabled={!verificacion.trim()}
        onClick={() => setError(ejecutar((x) => ({ ficha: confirmarReanudacion(x, { hora: hora || reloj, autorizacion, verificacion }, contexto()) })))}
        className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
      >
        Confirmar reanudación
      </button>
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}
