"use client";

import React, { useState } from "react";
import { PlugZap } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_UNIDAD,
  SIMBOLO_UNIDAD,
  confirmarRevisor,
  conciliacionVigente,
  conciliar,
  faltantesConciliacion,
  faltantesFin,
  faltantesInicio,
  faltantesInterrupcion,
  faltantesRevisor,
  faltantesVerificacion,
  finalizarIncorporacion,
  incorporacionDe,
  iniciarIncorporacion,
  interrupcionAbierta,
  pesajeDe,
  pesajeVigente,
  reanudarIncorporacion,
  registrarInterrupcion,
  registrarVerificacion,
  type DatosInterrupcion,
  textoGramos,
} from "@/lib/dosificacion/ejecucion";
import { rolPermite } from "@/lib/dosificacion/muestreo";
import { calculoOrden } from "@/lib/dosificacion/reglas";
import { CHECKS_INCORPORACION } from "@/lib/dosificacion/textos";
import type { FichaDosificacion, InterrupcionDos } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { CampoFechaHora, Caja, Grilla } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput } from "@/components/recepcion/WizardUI";
import { Casilla, ChecksHechos, quien, registrarIncidenciaDos, useEjecutar } from "./Comunes";
import { GuiaDosificacion } from "./Guia";

type Set = (fn: (x: FichaDosificacion) => FichaDosificacion) => void;
const g = (x: number | null) => (x === null ? "—" : `${formatear(x, 3, 0)} g`);

export function Pantalla11({ f, set, guardarFicha }: { f: FichaDosificacion; set: Set; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const actuando = useActuando();
  const yo = actuando ? { nombre: actuando.usuario.nombre, rol: actuando.rol, usuarioId: actuando.usuario.id } : { nombre: "", rol: "" as const };
  const puede = !!actuando && rolPermite(yo, ACCIONES.incorporacionDos);
  const inc = incorporacionDe(f);
  const pz = pesajeDe(f);
  const p = pesajeVigente(f);
  const c = calculoOrden(f);
  const v = f.parametros.perfil?.valores ?? {};
  const tanque = f.identificacion.tanqueId ? getElemento("tanques", f.identificacion.tanqueId)?.codigo ?? "—" : "—";
  const { error, setError, ejecutar } = useEjecutar(guardarFicha);
  const abierta = interrupcionAbierta(f);
  const ahora = () => new Date().toISOString();

  return (
    <SectionCard title="Incorporar la preparación una vez" subtitle="Al tanque identificado, con la secuencia y el ritmo de la orden." icon={PlugZap}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={11} />
        <Grilla>
          <Caja etiqueta="Tanque y contenido">
            {tanque} · {f.identificacion.lotes.map((l) => l.codigoLote).join(", ") || "sin lotes"}
          </Caja>
          <Caja etiqueta="Orden de Dosificación">
            {f.codigo} · {g(c.gramos)} autorizados
            <span className="block text-xs font-medium text-slate-500">Autorizada por {f.orden.autorizacion?.firma.nombre ?? "—"}</span>
          </Caja>
          <Caja etiqueta="Preparación (rótulo)">
            {pz.recipiente || "—"} · {pz.mostoKg ? `${pz.mostoKg} kg de mosto` : "—"}
            <span className="block text-xs font-medium text-slate-500">{p ? `${textoGramos(p.gramos)} de ácido real revisado` : "—"}</span>
          </Caja>
          <Caja etiqueta="Cantidad prevista y forma de incorporar">
            Toda la preparación, una sola vez
            <span className="block text-xs font-medium text-slate-500">{v.incorporacion || "Punto, ritmo y equipo por definir"}</span>
          </Caja>
        </Grilla>

        {/* Verificación de operario y revisor */}
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-marine-light">Verificación antes de incorporar (operario y revisor)</p>
          {inc.verificacion ? (
            <>
              <ChecksHechos lista={CHECKS_INCORPORACION} checks={inc.checks} />
              <p className="text-xs text-slate-600">Operario: {quien(inc.verificacion.operario.por, inc.verificacion.operario.fecha)}</p>
              {inc.verificacion.revisor ? (
                <p className="text-xs text-slate-600">Revisor: {quien(inc.verificacion.revisor.por, inc.verificacion.revisor.fecha)}</p>
              ) : (
                (() => {
                  const falta = actuando ? faltantesRevisor(f, yo) : ["Elija un usuario de demostración"];
                  return (
                    <div className="flex flex-col gap-1 rounded-xl border border-slate-200 p-3">
                      <p className="text-sm text-slate-700">El revisor (Producción o Calidad, otra persona) compara tanque, orden y rótulo.</p>
                      {falta.length > 0 && <p className="text-xs font-bold text-amber-900">{falta[0]}</p>}
                      <button type="button" disabled={falta.length > 0} onClick={() => ejecutar(() => confirmarRevisor(f, usuarioRegistro(), ahora()))} className="self-end px-5 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                        Confirmar como revisor
                      </button>
                    </div>
                  );
                })()
              )}
            </>
          ) : (
            <fieldset disabled={!puede} className="flex flex-col gap-2 disabled:opacity-80">
              {CHECKS_INCORPORACION.map((x) => (
                <Casilla key={x.id} texto={x.texto} marcado={!!inc.checks[x.id]} onCambiar={() => set((y) => ({ ...y, incorporacion: { ...incorporacionDe(y), checks: { ...incorporacionDe(y).checks, [x.id]: !incorporacionDe(y).checks[x.id] } } }))} />
              ))}
              {!puede && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.incorporacionDos)} para registrar la verificación.</p>}
              {faltantesVerificacion(f).length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {faltantesVerificacion(f).join(" · ")}</p>}
              <button type="button" disabled={faltantesVerificacion(f).length > 0} onClick={() => ejecutar(() => registrarVerificacion(f, usuarioRegistro(), ahora()))} className="self-end px-5 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                Registrar verificación
              </button>
            </fieldset>
          )}
        </div>

        {inc.verificacion?.revisor && !inc.inicio && <Inicio f={f} puede={puede} onIniciar={(h) => ejecutar(() => iniciarIncorporacion(f, h, usuarioRegistro(), ahora()))} />}

        {inc.inicio && (
          <Aviso tono={inc.fin ? "ok" : abierta ? "error" : "info"} titulo={inc.fin ? `Incorporación finalizada · ${textoFechaHora(inc.inicio.hora)} → ${textoFechaHora(inc.fin.hora)}` : abierta ? "Incorporación interrumpida" : `En incorporación desde ${textoFechaHora(inc.inicio.hora)}`}>
            Inicio registrado por {quien(inc.inicio.por)}
            {inc.fin ? ` · fin registrado por ${quien(inc.fin.por)}` : ""}
          </Aviso>
        )}

        {inc.interrupciones.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Interrupciones</p>
            <ul className="flex flex-col gap-2">
              {inc.interrupciones.map((i) => (
                <FilaInterrupcion key={i.id} i={i} disposicion={inc.conciliacion?.disposiciones[i.id]} />
              ))}
            </ul>
          </div>
        )}

        {inc.inicio && !inc.fin && puede && (
          <div className="flex flex-col gap-3">
            {abierta ? (
              <Reanudar onReanudar={(h) => ejecutar(() => reanudarIncorporacion(f, h, usuarioRegistro(), ahora()))} />
            ) : (
              <Interrupcion
                f={f}
                onRegistrar={(d) => {
                  const falta = faltantesInterrupcion(f, d);
                  if (falta.length) return false;
                  try {
                    const u = d.unidad ? SIMBOLO_UNIDAD[d.unidad] : "";
                    const inc0 = registrarIncidenciaDos(
                      f,
                      11,
                      {
                        tipo: "Interrupción de la incorporación",
                        hecho: d.motivo,
                        cantidadConocida: `Conocida ${d.conocida} ${u} · remanente ${d.remanente} ${u} · pérdida ${d.perdida} ${u} (${d.unidad ? NOMBRE_UNIDAD[d.unidad] : ""})`,
                        cantidadIncierta: !!d.incierta,
                        detalleIncierta: d.incierta ? d.evidencia : "",
                        accionInmediata: "Incorporación detenida; lo pendiente se conserva identificado. Enología decide después de conciliar.",
                      },
                      usuarioRegistro(),
                    );
                    return ejecutar(() => registrarInterrupcion(f, d, inc0.id, usuarioRegistro(), ahora()));
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "No se pudo registrar la interrupción");
                    return false;
                  }
                }}
              />
            )}
            <Fin f={f} onFin={(h) => ejecutar(() => finalizarIncorporacion(f, h, usuarioRegistro(), ahora()))} />
          </div>
        )}
        {inc.inicio && !inc.fin && !puede && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.incorporacionDos)} para registrar la incorporación.</p>}

        {inc.fin &&
          (conciliacionVigente(f) ? (
            <Aviso tono="ok" titulo={`Cantidad conciliada: ${textoGramos(inc.conciliacion!.gramos)} de ácido`}>
              {inc.conciliacion!.automatica ? "Sin interrupciones: igual al peso real revisado." : `${inc.conciliacion!.motivo} · ${inc.conciliacion!.firma?.nombre} (${inc.conciliacion!.firma?.rol})`} La adición queda en el historial del tanque.
            </Aviso>
          ) : (
            <Conciliacion f={f} onConciliar={(d, firma) => ejecutar(() => conciliar(f, d, firma))} />
          ))}

        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

function FilaInterrupcion({ i, disposicion }: { i: InterrupcionDos; disposicion?: string }) {
  const codigo = i.incidenciaId ? getIncidencias().find((x) => x.id === i.incidenciaId)?.codigo : null;
  const u = SIMBOLO_UNIDAD[i.unidad];
  return (
    <li className="rounded-xl border border-red-200 bg-red-50/40 px-3 py-2 text-sm flex flex-col gap-1">
      <p className="font-bold text-red-800">
        {textoFechaHora(i.hora)} · {i.motivo}
        {codigo ? ` · ${codigo}` : ""}
      </p>
      <p className="text-slate-700">
        En {NOMBRE_UNIDAD[i.unidad]}: conocida {i.conocida} {u} · remanente {i.remanente} {u} · pérdida {i.perdida} {u} · {i.incierta ? <strong className="text-red-700">cantidad incierta</strong> : "cantidad conocida"}
      </p>
      <p className="text-xs text-slate-500">
        Evidencia: {i.evidencia} · {quien(i.por)}
        {i.reanudacion ? ` · reanudada ${textoFechaHora(i.reanudacion.hora)} (${i.reanudacion.por.nombre})` : " · sin reanudar"}
      </p>
      {disposicion && <p className="text-xs font-bold text-emerald-800">Disposición (Enología): {disposicion}</p>}
    </li>
  );
}

function Inicio({ f, puede, onIniciar }: { f: FichaDosificacion; puede: boolean; onIniciar: (h: string) => boolean }) {
  const reloj = useReloj();
  const [hora, setHora] = useState("");
  const falta = faltantesInicio(f, hora || reloj);
  if (!puede) return <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.incorporacionDos)} para registrar el inicio.</p>;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
      <CampoFechaHora etiqueta="Hora de inicio" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={() => onIniciar(hora || reloj)} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar inicio de incorporación
      </button>
    </div>
  );
}

const VACIA: DatosInterrupcion = { hora: "", motivo: "", unidad: "", conocida: "", remanente: "", perdida: "", incierta: null, evidencia: "" };

function Interrupcion({ f, onRegistrar }: { f: FichaDosificacion; onRegistrar: (d: DatosInterrupcion) => boolean }) {
  const reloj = useReloj();
  const [abierto, setAbierto] = useState(false);
  const [d, setD] = useState<DatosInterrupcion>(VACIA);
  const datos = { ...d, hora: d.hora || reloj };
  const falta = faltantesInterrupcion(f, datos);
  const u = d.unidad ? SIMBOLO_UNIDAD[d.unidad] : "";
  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="self-start px-4 py-2.5 rounded-xl border-2 border-red-300 bg-white text-sm font-bold text-red-700 hover:bg-red-50">
        Registrar interrupción
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-red-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-red-800">Registrar interrupción · detenga y conserve lo pendiente identificado</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <CampoFechaHora etiqueta="Hora de la interrupción" requerido valor={d.hora || reloj} onCambiar={(v) => setD((x) => ({ ...x, hora: v }))} ahora={reloj} />
        <FormField label="Motivo" required>
          <StyledInput aria-label="Motivo de la interrupción" value={d.motivo} onChange={(e) => { const t = e.target.value; setD((x) => ({ ...x, motivo: t })); }} placeholder="Qué ocurrió" />
        </FormField>
        <FormField label="Unidad que registra" required ayuda="Nunca se restan kg de preparación de g de ácido">
          <div role="radiogroup" aria-label="Unidad" className="flex gap-2">
            {(["acido_g", "preparacion_kg"] as const).map((x) => (
              <button key={x} type="button" role="radio" aria-checked={d.unidad === x} onClick={() => setD((y) => ({ ...y, unidad: x }))} className={`flex-1 px-3 py-2 rounded-lg border-2 text-sm font-bold ${d.unidad === x ? "border-marine bg-marine/5 text-marine" : "border-slate-200 text-slate-600"}`}>
                {NOMBRE_UNIDAD[x]}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label="Cantidad conocida incorporada" required>
          <NumeroInput aria-label="Cantidad conocida" unidad={u} value={d.conocida} onChange={(v) => setD((x) => ({ ...x, conocida: v }))} placeholder="0 si no hay" />
        </FormField>
        <FormField label="Remanente" required>
          <NumeroInput aria-label="Remanente" unidad={u} value={d.remanente} onChange={(v) => setD((x) => ({ ...x, remanente: v }))} placeholder="0 si no hay" />
        </FormField>
        <FormField label="Pérdida" required>
          <NumeroInput aria-label="Pérdida" unidad={u} value={d.perdida} onChange={(v) => setD((x) => ({ ...x, perdida: v }))} placeholder="0 si no hay" />
        </FormField>
        <FormField label="Evidencia" required>
          <StyledInput aria-label="Evidencia" value={d.evidencia} onChange={(e) => { const t = e.target.value; setD((x) => ({ ...x, evidencia: t })); }} placeholder="Qué respalda las cantidades" />
        </FormField>
      </div>
      <SiNo pregunta="¿Cantidad incierta?" value={d.incierta} onChange={(x) => setD((y) => ({ ...y, incierta: x }))} />
      {d.incierta && <Aviso tono="alerta" titulo="La operación quedará pendiente de conciliación por Enología. No se repite la preparación completa para compensar." />}
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => (setAbierto(false), setD(VACIA))} className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
          Cancelar
        </button>
        <button type="button" disabled={falta.length > 0} onClick={() => onRegistrar(datos) && (setAbierto(false), setD(VACIA))} className="px-5 py-2.5 rounded-xl bg-red-700 text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
          Registrar interrupción
        </button>
      </div>
    </div>
  );
}

function Reanudar({ onReanudar }: { onReanudar: (h: string) => boolean }) {
  const reloj = useReloj();
  const [hora, setHora] = useState("");
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
      <CampoFechaHora etiqueta="Hora de reanudación" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
      <button type="button" onClick={() => onReanudar(hora || reloj)} className="self-end px-5 py-2.5 rounded-xl border border-marine/30 bg-white text-sm font-bold text-marine">
        Reanudar incorporación
      </button>
    </div>
  );
}

function Fin({ f, onFin }: { f: FichaDosificacion; onFin: (h: string) => boolean }) {
  const reloj = useReloj();
  const [hora, setHora] = useState("");
  const [guardando, setGuardando] = useState(false);
  const falta = faltantesFin(f, hora || reloj);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
      <CampoFechaHora etiqueta="Hora de fin" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button
        type="button"
        disabled={falta.length > 0 || guardando}
        onClick={() => {
          setGuardando(true);
          if (!onFin(hora || reloj)) setGuardando(false);
        }}
        className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
      >
        {guardando ? "Guardando…" : "Confirmar incorporación finalizada"}
      </button>
      <p className="text-[11px] text-slate-500">Se confirma una sola vez: una segunda confirmación no crea otra adición.</p>
    </div>
  );
}

function Conciliacion({ f, onConciliar }: { f: FichaDosificacion; onConciliar: (d: { gramos: string; motivo: string; disposiciones: Record<string, string> }, firma: ReturnType<typeof aFirmaRol>) => boolean }) {
  const inc = incorporacionDe(f);
  const p = pesajeVigente(f);
  const [gramos, setGramos] = useState("");
  const [motivo, setMotivo] = useState("");
  const [disp, setDisp] = useState<Record<string, string>>({});
  const [firma, setFirma] = useState(SIN_FIRMA);
  const d = { gramos, motivo, disposiciones: disp };
  const falta = faltantesConciliacion(f, d);
  const cambio = () => setFirma(SIN_FIRMA);
  return (
    <div className="flex flex-col gap-3">
      <Aviso tono="alerta" titulo="Pendiente de conciliación">
        {inc.conciliacion && !inc.conciliacion.automatica ? "Se corrigió el peso real: concilie de nuevo. " : ""}Enología registra la cantidad de ácido incorporada y la disposición de cada interrupción o pérdida. Peso real revisado: {p?.gramos ?? "—"} g. No se propone repetir la preparación completa.
      </Aviso>
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
        <p className="text-sm font-bold text-marine-light">Registrar evaluación (Enología)</p>
        <FormField label="Ácido incorporado (conciliado)" required ayuda="En g de ácido; con lo conocido de los registros">
          <NumeroInput aria-label="Ácido conciliado" unidad="g" value={gramos} onChange={(v) => (setGramos(v), cambio())} placeholder="g" />
        </FormField>
        {inc.interrupciones.map((i) => (
          <FormField key={i.id} label={`Disposición · ${textoFechaHora(i.hora)} · ${i.motivo}`} required>
            <StyledInput aria-label={`Disposición ${i.motivo}`} value={disp[i.id] ?? ""} onChange={(e) => { const t = e.target.value; setDisp((x) => ({ ...x, [i.id]: t })); cambio(); }} placeholder="Qué se hace con el remanente o la pérdida" />
          </FormField>
        ))}
        <FormField label="Motivo de la evaluación" required>
          <StyledInput aria-label="Motivo de la evaluación" value={motivo} onChange={(e) => (setMotivo(e.target.value), cambio())} placeholder="Registros conciliados" />
        </FormField>
        <CampoFirma tipo="dosConciliacion" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
        {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
        <button type="button" disabled={falta.length > 0 || !firma.nombre} onClick={() => onConciliar(d, aFirmaRol(firma))} className="self-end px-6 py-3 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-200">
          Registrar evaluación
        </button>
      </div>
    </div>
  );
}
