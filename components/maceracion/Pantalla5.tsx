"use client";

import React, { useState } from "react";
import { BellRing, Thermometer } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando } from "@/lib/demo/usuarios";
import { agregarControl, controlesOrdenados, faltantesControl, proximoControl, rangoTemperatura, registrarNoRealizado } from "@/lib/maceracion/flujo";
import { minutosDe } from "@/lib/maceracion/perfil";
import { CONDICIONES_RECIPIENTE } from "@/lib/maceracion/textos";
import { aMinutos, horario, minutosEntre, textoFechaHora, textoHora, textoMinutos } from "@/lib/maceracion/tiempo";
import type { ControlTemperatura, Maceracion } from "@/lib/maceracion/tipos";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { NOMBRE_ALERTA, NOTA_MODELO_ALERTAS, alertasDe, estaPendiente, textoEstadoAlerta, type AlertaMaceracion } from "@/lib/maceracion/alertas";
import { useAlertas } from "@/lib/maceracion/use-alertas";
import { DialogoAtencion, textoEmision } from "./Avisos";
import { SelectorInstrumento } from "@/components/catalogos/Selectores";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { CampoFechaHora, contexto, localDeISO } from "./Comunes";
import { GuiaMaceracion } from "./GuiaPantalla";
import type { Ejecutar } from "./Pantalla4";

function Tarjeta({ etiqueta, valor, sub }: { etiqueta: string; valor: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 min-w-0">
      <p className="text-sm font-bold text-slate-500">{etiqueta}</p>
      <p className="text-2xl sm:text-3xl font-black text-marine leading-tight">{valor}</p>
      {sub && <p className="text-xs font-medium text-slate-500">{sub}</p>}
    </div>
  );
}

export function Pantalla5({ m, ejecutar, onIncidencia }: { m: Maceracion; ejecutar: Ejecutar; onIncidencia?: () => void }) {
  const reloj = useReloj();
  const actuando = useActuando();
  const valores = m.parametros.perfil?.valores ?? {};
  const inicio = m.inicio.primerContacto;
  const h = horario(inicio, valores);
  const terminado = !!m.separacion.registro;
  const hasta = terminado ? m.separacion.fin : reloj;
  const transcurrido = inicio ? minutosEntre(inicio, hasta) : null;
  const rango = rangoTemperatura(valores);
  const frec = minutosDe(valores, "frecuenciaControl");
  const proximo = proximoControl(m);
  const ahoraMin = aMinutos(reloj);
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.controlMac);

  let banner: React.ReactNode = null;
  if (!terminado && h && ahoraMin !== null) {
    if (ahoraMin >= aMinutos(h.maximo)!)
      banner = <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-base font-bold text-red-800">Hora máxima {textoHora(h.maximo, inicio)} superada · Mantener el conteo y escalar a Enología y Calidad</div>;
    else if (ahoraMin >= aMinutos(h.prealerta)!)
      banner = <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-base font-bold text-amber-900">Prealerta {textoHora(h.prealerta, inicio)} · Preparar separación y confirmar disponibilidad</div>;
    else banner = <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600">Prealerta a las {textoHora(h.prealerta, inicio)} · el aviso no detiene la maceración</div>;
  }

  return (
    <SectionCard title="Vigilancia y alertas" subtitle="Supervisar temperatura, tiempo y disponibilidad de separación." icon={Thermometer}>
      <div className="flex flex-col gap-5">
        <GuiaMaceracion pantalla={5} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Tarjeta etiqueta={terminado ? "Duración real" : "Tiempo transcurrido"} valor={transcurrido === null ? "No acreditado" : textoMinutos(transcurrido, true)} sub={terminado ? `Fin físico ${textoHora(m.separacion.fin, inicio)}` : reloj ? `a las ${textoHora(reloj)}` : undefined} />
          <Tarjeta etiqueta="Objetivo de fin" valor={h ? textoHora(h.objetivo, inicio) : "—"} sub={h ? textoFechaHora(h.objetivo).slice(0, 10) : undefined} />
          <Tarjeta etiqueta="Hora máxima" valor={h ? textoHora(h.maximo, inicio) : "—"} sub={h ? `mínimo ${textoHora(h.finMinimo, inicio)}` : undefined} />
        </div>
        {banner}
        {terminado && <Aviso tono="ok" titulo="Contacto terminado: la vigilancia queda como historial." />}

        <p className="text-sm text-slate-600">
          Rango aprobado: <strong className="text-marine">{rango ? `${formatear(rango.min, 1, 0)} a ${formatear(rango.max, 1, 0)} °C` : "sin rango en el perfil"}</strong> · frecuencia{" "}
          <strong className="text-marine">{frec !== null ? `cada ${frec} min` : "—"}</strong>
          {proximo && !terminado && (
            <>
              {" "}
              · próximo control <strong className={ahoraMin !== null && aMinutos(proximo)! < ahoraMin ? "text-red-700" : "text-marine"}>{textoHora(proximo, inicio)}</strong>
              {ahoraMin !== null && aMinutos(proximo)! < ahoraMin ? " (vencido)" : ""}
            </>
          )}
        </p>

        {!terminado && (permitido ? <FormularioControl m={m} ejecutar={ejecutar} reloj={reloj} /> : <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.controlMac)} para registrar controles.</p>)}

        <Historial controles={controlesOrdenados(m)} inicio={inicio} />
        <AlertasFicha m={m} onIncidencia={onIncidencia} />
        <p className="text-xs text-slate-500">{NOTA_MODELO_ALERTAS} Se emiten una sola vez según las horas guardadas; si la app estuvo cerrada, el aviso queda marcado como tardío.</p>
      </div>
    </SectionCard>
  );
}

function FormularioControl({ m, ejecutar, reloj }: { m: Maceracion; ejecutar: Ejecutar; reloj: string }) {
  const valores = m.parametros.perfil?.valores ?? {};
  const [temperatura, setTemperatura] = useState("");
  const [punto, setPunto] = useState(valores.puntoMedicion ?? "");
  const [instrumentoId, setInstrumentoId] = useState(m.preparacion.termometroId);
  const [real, setReal] = useState("");
  const [condicion, setCondicion] = useState("Sin anomalías");
  const [detalle, setDetalle] = useState("");
  const [recontrolDe, setRecontrolDe] = useState("");
  const [modoNo, setModoNo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const hoy = fechaLocalHoy();
  const previsto = proximoControl(m) ?? "";
  const instrumento = instrumentoId ? getElemento("instrumentos", instrumentoId) : null;
  const datos = { previsto, real: real || reloj, temperaturaC: temperatura, punto, instrumento, condicion, detalleCondicion: detalle, recontrolDe };
  const faltan = faltantesControl(m, datos, reloj, hoy);
  const observados = m.vigilancia.controles.filter((c) => c.fueraDeRango || (c.tipo === "control" && c.condicion !== "Sin anomalías"));

  function guardar() {
    const e = ejecutar((x) => agregarControl(x, datos, { ...contexto(), hoy }));
    setError(e);
    if (!e) {
      setOk(`Control guardado (${textoHora(datos.real)}).`);
      setTemperatura("");
      setReal("");
      setDetalle("");
      setRecontrolDe("");
      setCondicion("Sin anomalías");
    }
  }

  function noRealizado() {
    const e = ejecutar((x) => registrarNoRealizado(x, { previsto, motivo }, contexto()));
    setError(e);
    if (!e) {
      setOk("Control no realizado registrado, con su motivo.");
      setMotivo("");
      setModoNo(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Control de temperatura{previsto ? ` · previsto ${textoFechaHora(previsto)}` : ""}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Temperatura medida (°C)" required>
          <NumeroInput unidad="°C" value={temperatura} onChange={setTemperatura} placeholder="Ingresar lectura real" />
        </FormField>
        <FormField label="Punto / instrumento" required>
          <div className="flex flex-col gap-2">
            <StyledInput value={punto} onChange={(e) => setPunto(e.target.value)} placeholder="Punto del perfil" />
            <SelectorInstrumento valor={instrumentoId} onCambiar={(i) => setInstrumentoId(i?.id ?? "")} tipos={["termometro"]} etiqueta="Termómetro" />
          </div>
        </FormField>
        <CampoFechaHora etiqueta="Fecha y hora real" requerido valor={real || reloj} onCambiar={setReal} ahora={reloj} />
        <FormField label="Condición del recipiente" required>
          <div className="flex flex-col gap-2">
            <select aria-label="Condición del recipiente" value={condicion} onChange={(e) => setCondicion(e.target.value)} className={`${inputBaseClasses} py-2!`}>
              {CONDICIONES_RECIPIENTE.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {condicion !== "Sin anomalías" && <StyledInput value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Describa lo observado" />}
          </div>
        </FormField>
        {observados.length > 0 && (
          <FormField label="¿Es un recontrol?">
            <select aria-label="Recontrol de" value={recontrolDe} onChange={(e) => setRecontrolDe(e.target.value)} className={`${inputBaseClasses} py-2!`}>
              <option value="">No, control periódico</option>
              {observados.map((c) => (
                <option key={c.id} value={c.id}>
                  Recontrol del de las {textoHora(c.real)} ({c.temperaturaC} °C)
                </option>
              ))}
            </select>
          </FormField>
        )}
      </div>
      {faltan.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {faltan.join(" · ")}</p>}
      {modoNo ? (
        <div className="flex flex-col gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
          <FormField label="Motivo del control no realizado" required>
            <StyledInput value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: instrumento averiado" />
          </FormField>
          <div className="flex gap-2">
            <button type="button" disabled={!motivo.trim()} onClick={noRealizado} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-bold disabled:opacity-50">
              Registrar no realizado
            </button>
            <button type="button" onClick={() => setModoNo(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-600">
              Cancelar
            </button>
          </div>
          <p className="text-[11px] text-slate-500">No se copia la lectura anterior ni se escribe cero: queda la fila con el motivo y una incidencia «Omisión».</p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={() => setModoNo(true)} className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50">
            No realizado
          </button>
          <button type="button" disabled={faltan.length > 0} onClick={guardar} className="px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
            Guardar control
          </button>
        </div>
      )}
      {ok && !error && <Aviso tono="ok" titulo={ok} />}
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}

function Historial({ controles, inicio }: { controles: ControlTemperatura[]; inicio: string }) {
  if (!controles.length) return <p className="text-sm text-slate-500">Aún no hay controles registrados.</p>;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-marine-light">Historial de controles ({controles.length})</p>
      <ol className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
        {controles.map((c) => (
          <li key={c.id} className="px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
            <span className="font-mono font-bold text-marine">{textoHora(c.real, inicio)}</span>
            {c.tipo === "no_realizado" ? (
              <span className="font-bold text-red-700">
                No realizado (previsto {textoHora(c.previsto, inicio)}) · {c.motivo}
              </span>
            ) : (
              <>
                <span className={`font-bold ${c.fueraDeRango ? "text-red-700" : "text-emerald-800"}`}>
                  {c.temperaturaC} °C{c.fueraDeRango ? " · fuera de rango" : ""}
                </span>
                <span className="text-slate-600">
                  {c.punto} / {c.instrumentoCodigo}
                </span>
                <span className={c.condicion === "Sin anomalías" ? "text-slate-600" : "font-bold text-amber-900"}>
                  {c.condicion}
                  {c.detalleCondicion ? `: ${c.detalleCondicion}` : ""}
                </span>
                {c.recontrolDe && <span className="text-xs font-bold text-marine">Recontrol</span>}
              </>
            )}
            <span className="w-full text-xs text-slate-500">
              {c.previsto && c.tipo === "control" ? `Previsto ${textoHora(c.previsto, inicio)} · ` : ""}
              {c.registro.por.nombre} · digitado {textoFechaHora(localDeISO(c.registro.fecha))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function AlertasFicha({ m, onIncidencia }: { m: Maceracion; onIncidencia?: () => void }) {
  const todas = useAlertas();
  const [atendiendo, setAtendiendo] = useState<AlertaMaceracion | null>(null);
  const lista = alertasDe(m.id, todas);
  const inicio = m.inicio.primerContacto;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-marine-light inline-flex items-center gap-2">
        <BellRing className="w-4 h-4" /> Alertas de esta ficha ({lista.length})
      </p>
      {lista.length === 0 ? (
        <p className="text-sm text-slate-500">Aún no se emitió ninguna alerta.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
          {lista.map((a) => (
            <li key={a.id} className="px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className="font-mono font-bold text-marine">{textoHora(a.previsto, inicio)}</span>
              <span className="font-bold text-marine">{NOMBRE_ALERTA[a.tipo]}</span>
              <span className={`text-xs font-black px-2 py-0.5 rounded-full ${a.atendida ? "bg-emerald-100 text-emerald-800" : estaPendiente(a) ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-600"}`}>{textoEstadoAlerta(a)}</span>
              {estaPendiente(a) && (
                <button type="button" onClick={() => setAtendiendo(a)} className="ml-auto px-3 py-1.5 rounded-lg bg-marine text-white text-xs font-black">
                  Atender
                </button>
              )}
              <span className="w-full text-xs text-slate-500">
                {textoEmision(a)}
                {a.vista ? ` · vista por ${a.vista.por.nombre} (${textoHora(localDeISO(a.vista.fecha))})` : ""}
                {a.atendida
                  ? ` · atendida por ${a.atendida.responsable} (${textoHora(localDeISO(a.atendida.fecha))})${a.atendida.equipo !== null ? ` · equipo ${a.atendida.equipo ? "Sí" : "No"}, receptor ${a.atendida.receptor ? "Sí" : "No"}, personal ${a.atendida.personal ? "Sí" : "No"}` : ""}${a.atendida.nota ? ` · ${a.atendida.nota}` : ""}`
                  : ""}
                {a.cerrada ? ` · ${a.cerrada.motivo}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
      {atendiendo && <DialogoAtencion alerta={atendiendo} onCerrar={() => setAtendiendo(null)} onHecho={(i) => i && onIncidencia?.()} />}
    </div>
  );
}
