"use client";

import React, { useState } from "react";
import { BellRing, CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { getElemento } from "@/lib/catalogos/almacen";
import { referenciaVigente } from "@/lib/catalogos/reglas";
import { getUsuarios, useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { faltantesValidacion, motivoNoSi, registrarRespuesta, ultimaRespuesta, validarPreparacion, type ContextoPreparacion } from "@/lib/maceracion/reglas";
import { COMPROBACIONES, NOTA_PANTALLA_3, type ClaveComprobacion } from "@/lib/maceracion/textos";
import type { Maceracion, PruebaAlarma } from "@/lib/maceracion/tipos";
import { getPerfiles } from "@/lib/operacion/perfiles";
import { fechaLocalHoy, nuevoId } from "@/lib/recepcion/borrador";
import { Aviso, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { fechaHora } from "@/components/lote/InformeLote";
import { SelectorInstrumento } from "@/components/catalogos/Selectores";
import { GuiaMaceracion } from "./GuiaPantalla";

type Set = (fn: (m: Maceracion) => Maceracion) => void;

export function contextoPreparacion(m: Maceracion): ContextoPreparacion {
  return {
    perfiles: getPerfiles(),
    hoy: fechaLocalHoy(),
    termometro: m.preparacion.termometroId ? getElemento("instrumentos", m.preparacion.termometroId) : null,
    equipo: m.parametros.reserva.equipoId ? getElemento("equipos", m.parametros.reserva.equipoId) : null,
    receptor: m.parametros.reserva.receptorId ? getElemento("tanques", m.parametros.reserva.receptorId) : null,
  };
}

/** Sonido corto (Web Audio) y notificación del navegador. */
async function probarAlarma(): Promise<{ sonido: boolean; notificacion: PruebaAlarma["notificacion"] }> {
  let sonido = false;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.value = 0.2;
      o.start(ctx.currentTime + i * 0.35);
      o.stop(ctx.currentTime + i * 0.35 + 0.2);
    }
    sonido = true;
  } catch {
    sonido = false;
  }
  let notificacion: PruebaAlarma["notificacion"] = "no_disponible";
  if (typeof Notification !== "undefined") {
    const permiso = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permiso === "granted") {
      new Notification("Prueba de alarma · VitiControl-IE", { body: "Maceración: esta es una prueba del aviso." });
      notificacion = "mostrada";
    } else notificacion = "denegada";
  }
  return { sonido, notificacion };
}

function sugerencia(m: Maceracion, clave: ClaveComprobacion, ctx: ContextoPreparacion): string {
  const e = (id: string, c: "tanques" | "equipos") => (id ? getElemento(c, id)?.codigo ?? "" : "");
  switch (clave) {
    case "identidad":
      return m.identificacion.codigoLote ? `${m.identificacion.codigoLote} · orden ${m.identificacion.orden}` : "";
    case "perfil":
      return m.parametros.perfil ? `${m.parametros.perfil.codigo} v${m.parametros.perfil.version}` : "";
    case "capacidad":
      return m.parametros.limiteRealL ? `Límite real ${m.parametros.limiteRealL} L; cierre y venteos revisados` : "";
    case "equipos": {
      const lim = ctx.equipo ? referenciaVigente(ctx.equipo, "limpieza", ctx.hoy).ref?.codigo : "";
      return [e(m.parametros.reserva.equipoId, "equipos"), e(m.parametros.reserva.receptorId, "tanques"), lim].filter(Boolean).join(" / ");
    }
    case "termometro":
      return ctx.termometro ? `${ctx.termometro.codigo} / ${ctx.termometro.verificacionReferencia}` : "";
    case "alarma": {
      const u = m.preparacion.pruebasAlarma[m.preparacion.pruebasAlarma.length - 1];
      return u ? `Prueba ${fechaHora(u.fecha)}` : "";
    }
    case "personal": {
      const n = (id: string) => getUsuarios().find((u) => u.id === id)?.nombre ?? "";
      return [n(m.identificacion.ejecutorId), n(m.preparacion.relevoId)].filter(Boolean).join(" y ");
    }
    default:
      return "";
  }
}

export function Pantalla3({ m, set }: { m: Maceracion; set: Set }) {
  const actuando = useActuando();
  const ctx = contextoPreparacion(m);
  const validada = !!m.preparacion.validacion;
  const [error, setError] = useState<string | null>(null);
  const faltan = faltantesValidacion(m, ctx);
  const puedeValidar = !!actuando && puede(actuando.usuario.roles, ACCIONES.validarPreparacionMac);

  function validar() {
    try {
      set((x) => validarPreparacion(x, contextoPreparacion(x), usuarioRegistro(), new Date().toISOString()));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo validar");
    }
  }

  return (
    <SectionCard title="Preparación de equipos y alarmas" subtitle="Verificar físicamente los recursos antes del nuevo contacto." icon={ClipboardCheck}>
      <div className="flex flex-col gap-4">
        <GuiaMaceracion pantalla={3} />
        {m.identificacion.contactoPrevio && (
          <Aviso tono="alerta" titulo="El contacto ya empezó">
            Se conserva el inicio registrado y la desviación queda en la incidencia. No se bloquean las acciones físicas de protección.
          </Aviso>
        )}
        {validada && (
          <Aviso tono="ok" titulo={`Preparación validada por ${m.preparacion.validacion!.por.nombre} (${m.preparacion.validacion!.por.rol}) · ${fechaHora(m.preparacion.validacion!.fecha)}`} />
        )}
        <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
          {COMPROBACIONES.map((c) => (
            <Comprobacion key={c.clave} m={m} set={set} clave={c.clave} texto={c.texto} ctx={ctx} bloqueada={validada} />
          ))}
        </ul>
        <p className="text-xs font-medium text-slate-500">{NOTA_PANTALLA_3}</p>
        {!validada && (
          <>
            {faltan.length > 0 && (
              <ul className="flex flex-col gap-1 p-3 rounded-xl bg-slate-100 border border-slate-200">
                {faltan.map((f) => (
                  <li key={f} className="text-xs font-medium text-slate-600">
                    • {f}
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              disabled={faltan.length > 0 || !puedeValidar}
              title={!puedeValidar ? motivoSinRol(ACCIONES.validarPreparacionMac) : faltan.length ? "No iniciar: hay requisitos críticos sin acreditar" : undefined}
              onClick={validar}
              className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              Validar preparación
            </button>
            {!puedeValidar && <p className="self-end text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.validarPreparacionMac)} para validar.</p>}
          </>
        )}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

function Comprobacion({ m, set, clave, texto, ctx, bloqueada }: { m: Maceracion; set: Set; clave: ClaveComprobacion; texto: string; ctx: ContextoPreparacion; bloqueada: boolean }) {
  const ult = ultimaRespuesta(m, clave);
  const historial = m.preparacion.respuestas[clave] ?? [];
  const [referencia, setReferencia] = useState("");
  const [hallazgo, setHallazgo] = useState("");
  const [modoNo, setModoNo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [probando, setProbando] = useState<{ sonido: boolean; notificacion: PruebaAlarma["notificacion"] } | null>(null);
  const motivo = motivoNoSi(m, clave, ctx);
  const ref = referencia || sugerencia(m, clave, ctx);
  const usuarios = getUsuarios().filter((u) => u.activo && u.id !== m.identificacion.ejecutorId);

  function responder(respuesta: boolean) {
    try {
      set((x) => registrarRespuesta(x, clave, { respuesta, referencia: respuesta ? ref : referencia, hallazgo }, contextoPreparacion(x), usuarioRegistro(), new Date().toISOString()));
      setHallazgo("");
      setReferencia("");
      setModoNo(false);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
    }
  }

  return (
    <li className="p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {ult ? ult.respuesta ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <XCircle className="w-5 h-5 text-red-600" /> : <span className="w-5 h-5 rounded-full border-2 border-slate-300" />}
        <p className="flex-1 min-w-0 text-sm font-bold text-marine">{texto}</p>
        {ult && (
          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${ult.respuesta ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
            {ult.respuesta ? "Sí" : "No"}
          </span>
        )}
      </div>
      {ult && (
        <p className="text-xs text-slate-600 pl-7">
          {ult.respuesta ? `Ref.: ${ult.referencia}` : `Hallazgo: ${ult.hallazgo}`} · {ult.por.nombre} ({ult.por.rol || "sin rol"}) · {fechaHora(ult.fecha)}
        </p>
      )}
      {historial.length > 1 && (
        <details className="pl-7 text-xs text-slate-500">
          <summary className="cursor-pointer font-bold">Respuestas anteriores ({historial.length - 1}), se conservan</summary>
          <ol className="mt-1 flex flex-col gap-0.5">
            {historial.slice(0, -1).map((r) => (
              <li key={r.id}>
                {r.respuesta ? "Sí" : "No"} · {r.respuesta ? r.referencia : r.hallazgo} · {r.por.nombre} · {fechaHora(r.fecha)}
              </li>
            ))}
          </ol>
        </details>
      )}

      {!bloqueada && (
        <div className="pl-7 flex flex-col gap-2">
          {clave === "termometro" && (
            <SelectorInstrumento valor={m.preparacion.termometroId} onCambiar={(i) => set((x) => ({ ...x, preparacion: { ...x.preparacion, termometroId: i?.id ?? "" } }))} tipos={["termometro"]} etiqueta="Termómetro" />
          )}
          {clave === "personal" && (
            <select
              aria-label="Relevo"
              value={m.preparacion.relevoId}
              onChange={(e) => set((x) => ({ ...x, preparacion: { ...x.preparacion, relevoId: e.target.value } }))}
              className={`${inputBaseClasses} py-2!`}
            >
              <option value="" disabled>
                Elija el relevo…
              </option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre} — {u.roles.join(", ")}
                </option>
              ))}
            </select>
          )}
          {clave === "alarma" && (
            <div className="flex flex-col gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
              <button
                type="button"
                onClick={async () => setProbando(await probarAlarma())}
                className="self-start inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-gold text-white text-sm font-bold"
              >
                <BellRing className="w-4 h-4" /> Probar alarma
              </button>
              {probando && (
                <div className="flex flex-col gap-2">
                  <p className="text-xs text-slate-600">
                    Sonido: {probando.sonido ? "emitido" : "no disponible"} · Notificación: {probando.notificacion === "mostrada" ? "mostrada" : probando.notificacion === "denegada" ? "permiso denegado" : "no disponible en este navegador"}
                  </p>
                  <SiNo
                    pregunta="¿Se recibió el aviso?"
                    value={null}
                    siEsBueno
                    onChange={(recibido) => {
                      const prueba: PruebaAlarma = { id: nuevoId(), fecha: new Date().toISOString(), ...probando, recibido, por: usuarioRegistro() };
                      set((x) => ({ ...x, preparacion: { ...x.preparacion, pruebasAlarma: [...x.preparacion.pruebasAlarma, prueba] } }));
                      setProbando(null);
                    }}
                  />
                </div>
              )}
              {m.preparacion.pruebasAlarma.length > 0 && (
                <ol className="text-xs text-slate-600">
                  {m.preparacion.pruebasAlarma.map((p) => (
                    <li key={p.id}>
                      {fechaHora(p.fecha)} · {p.recibido ? "recibido" : "no recibido"} · {p.por.nombre}
                    </li>
                  ))}
                </ol>
              )}
              <SiNo pregunta="¿Hay temporizador de respaldo disponible?" value={m.preparacion.respaldoTemporizador} siEsBueno onChange={(v) => set((x) => ({ ...x, preparacion: { ...x.preparacion, respaldoTemporizador: v } }))} />
              <p className="text-[11px] text-slate-500">Modelo: las alertas requieren la app abierta.</p>
            </div>
          )}
          {modoNo ? (
            <div className="flex flex-col gap-2">
              <StyledInput value={hallazgo} onChange={(e) => setHallazgo(e.target.value)} placeholder="Hallazgo: qué falta o qué se observó" />
              <div className="flex gap-2">
                <button type="button" disabled={!hallazgo.trim()} onClick={() => responder(false)} className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold disabled:opacity-50">
                  Registrar No
                </button>
                <button type="button" onClick={() => setModoNo(false)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-600">
                  Cancelar
                </button>
              </div>
              <p className="text-[11px] text-slate-500">Corrija y repita la comprobación: la respuesta No se conserva. Si corresponde, registre la incidencia.</p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <StyledInput value={ref} onChange={(e) => setReferencia(e.target.value)} placeholder={clave === "limpieza" ? "Registro de limpieza: código, fecha y responsable" : "Referencia de la comprobación"} />
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!!motivo || !ref.trim()}
                  title={motivo ?? undefined}
                  onClick={() => responder(true)}
                  className="px-4 py-2 rounded-lg border-2 border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold disabled:opacity-40"
                >
                  Sí
                </button>
                <button type="button" onClick={() => setModoNo(true)} className="px-4 py-2 rounded-lg border-2 border-red-200 bg-red-50 text-red-700 text-xs font-bold">
                  No
                </button>
              </div>
            </div>
          )}
          {motivo && !modoNo && <p className="text-[11px] font-bold text-amber-900">Para responder Sí: {motivo}</p>}
          {error && <p className="text-xs font-bold text-red-700">{error}</p>}
        </div>
      )}
    </li>
  );
}
