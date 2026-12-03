"use client";
// ============================================================
// Avisos de maceración en toda la app: motor (pone al día las alertas
// cada 15 s), banner inferior, campana del encabezado y diálogo
// «Atender». Modelo: requieren la app abierta.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Bell, BellRing, X } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { getMaceracion } from "@/lib/maceracion/almacen";
import {
  GRAVEDAD,
  MENSAJE_ALERTA,
  MENSAJE_SIN_DISPONIBILIDAD,
  NOMBRE_ALERTA,
  NOTA_MODELO_ALERTAS,
  atenderAlerta,
  esTardia,
  estaPendiente,
  estaSinVer,
  faltantesAtencion,
  guardarAlertas,
  marcarVista,
  sinDisponibilidad,
  type AlertaMaceracion,
  type DatosAtencion,
} from "@/lib/maceracion/alertas";
import { textoFechaHora, textoHora } from "@/lib/maceracion/tiempo";
import { getIncidencias, guardarIncidencia, type Incidencia } from "@/lib/operacion/incidencias";
import { pedirPermiso, permisoNotificacion, sincronizarYAvisar, useAlertas, type PermisoNotificacion } from "@/lib/maceracion/use-alertas";
import { useReloj } from "@/lib/use-reloj";
import { Aviso, FormField, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";

const TONO: Record<AlertaMaceracion["tipo"], string> = {
  maximo: "border-red-300 bg-red-50 text-red-900",
  control: "border-orange-300 bg-orange-50 text-orange-900",
  objetivo: "border-amber-300 bg-amber-50 text-amber-900",
  prealerta: "border-amber-200 bg-amber-50 text-amber-900",
};

export const enlaceFicha = (a: AlertaMaceracion) => `/maceracion/${encodeURIComponent(a.operacionId)}?pantalla=5`;

/** «Emitida 13:16 (aviso tardío, +11 min)» */
export function textoEmision(a: AlertaMaceracion): string {
  return `Emitida ${textoHora(a.emitida.fecha)}${esTardia(a) ? ` · aviso tardío (+${a.emitida.tardeMin} min)` : ""}`;
}

function ordenar(l: AlertaMaceracion[]): AlertaMaceracion[] {
  return [...l].sort((a, b) => GRAVEDAD[b.tipo] - GRAVEDAD[a.tipo] || b.previsto.localeCompare(a.previsto));
}

function verAlertas(l: AlertaMaceracion[]) {
  const por = usuarioRegistro();
  const ahora = new Date().toISOString();
  guardarAlertas(l.filter((a) => !a.vista).map((a) => marcarVista(a, por, ahora)));
}

/** Motor global (en el layout): emite y cierra alertas con el reloj, y muestra el banner. */
export function MotorAvisos() {
  const reloj = useReloj();
  useEffect(() => {
    if (reloj) sincronizarYAvisar();
  }, [reloj]);
  return <BannerAvisos />;
}

function BannerAvisos() {
  const alertas = useAlertas();
  const sinVer = ordenar(alertas.filter(estaSinVer));
  const a = sinVer[0];
  if (!a) return null;
  return (
    <div role="alert" className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:right-4 sm:max-w-md z-40 print:hidden">
      <div className={`rounded-2xl border-2 shadow-xl px-4 py-3 flex flex-col gap-2 ${TONO[a.tipo]}`}>
        <div className="flex items-start gap-2">
          <BellRing className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black">
              {NOMBRE_ALERTA[a.tipo]} · {a.codigo} · {a.codigoLote}
            </p>
            <p className="text-xs font-bold">
              Prevista {textoHora(a.previsto)} · {textoEmision(a)}
            </p>
            <p className="text-xs font-medium mt-0.5">{MENSAJE_ALERTA[a.tipo]}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => verAlertas([a])} className="px-3 py-1.5 rounded-lg border border-current text-xs font-black bg-white/70">
            Visto
          </button>
          <Link href={enlaceFicha(a)} onClick={() => verAlertas([a])} className="px-3 py-1.5 rounded-lg bg-marine text-white text-xs font-black">
            Abrir ficha
          </Link>
          {sinVer.length > 1 && <span className="text-xs font-bold">+{sinVer.length - 1} más sin ver</span>}
        </div>
      </div>
    </div>
  );
}

/** Campana del encabezado: alertas pendientes y permiso de notificaciones. */
export function CentroAvisos() {
  const alertas = useAlertas();
  const [abierto, setAbierto] = useState(false);
  const [atendiendo, setAtendiendo] = useState<AlertaMaceracion | null>(null);
  const [permiso, setPermiso] = useState<PermisoNotificacion | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const pendientes = ordenar(alertas.filter(estaPendiente));

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  function alternar() {
    if (!abierto) {
      verAlertas(pendientes);
      setPermiso(permisoNotificacion());
    }
    setAbierto((x) => !x);
  }

  return (
    <div className="relative print:hidden" ref={ref}>
      <button
        type="button"
        onClick={alternar}
        aria-expanded={abierto}
        aria-label={pendientes.length ? `Alertas: ${pendientes.length} pendientes` : "Alertas: sin pendientes"}
        className={`relative w-10 h-10 rounded-full border flex items-center justify-center ${pendientes.length ? "border-red-300 bg-red-50 text-red-700" : "border-slate-200 bg-white text-slate-500 hover:text-marine"}`}
      >
        {pendientes.length ? <BellRing className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
        {pendientes.length > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-black flex items-center justify-center">{pendientes.length}</span>}
      </button>
      {abierto && (
        <div role="dialog" aria-label="Alertas" className="fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-16 sm:top-auto sm:mt-2 sm:w-96 max-h-[75vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl z-30 p-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-gold-dark">Alertas pendientes ({pendientes.length})</p>
            <button type="button" onClick={() => setAbierto(false)} className="p-1 rounded-lg text-slate-500 hover:bg-slate-50" aria-label="Cerrar">
              <X className="w-4 h-4" />
            </button>
          </div>
          {pendientes.length === 0 ? (
            <p className="text-sm font-medium text-slate-500">Sin alertas pendientes.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pendientes.map((a) => (
                <li key={a.id} className={`rounded-xl border px-3 py-2 flex flex-col gap-1.5 ${TONO[a.tipo]}`}>
                  <p className="text-sm font-black">
                    {NOMBRE_ALERTA[a.tipo]} · {a.codigo}
                  </p>
                  <p className="text-xs font-bold">
                    {a.codigoLote} · prevista {textoFechaHora(a.previsto)} · {textoEmision(a)}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setAtendiendo(a)} className="px-3 py-1.5 rounded-lg bg-marine text-white text-xs font-black">
                      Atender
                    </button>
                    <Link href={enlaceFicha(a)} onClick={() => setAbierto(false)} className="px-3 py-1.5 rounded-lg border border-current bg-white/70 text-xs font-black">
                      Abrir ficha
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-1 border-t border-slate-100 pt-2">
            {permiso !== "concedido" && permiso !== "no_disponible" && (
              <button type="button" onClick={async () => setPermiso(await pedirPermiso())} className="self-start px-3 py-1.5 rounded-lg border border-gold text-xs font-black text-gold-dark">
                Activar notificaciones y sonido
              </button>
            )}
            <p className="text-[11px] text-slate-500">
              Notificaciones: {permiso === "concedido" ? "activadas" : permiso === "denegado" ? "bloqueadas en el navegador" : permiso === "no_disponible" ? "no disponibles en este navegador" : "sin activar"}. {NOTA_MODELO_ALERTAS}
            </p>
          </div>
        </div>
      )}
      {atendiendo && <DialogoAtencion alerta={atendiendo} onCerrar={() => setAtendiendo(null)} />}
    </div>
  );
}

/** «Atender» una alerta: responsable, disponibilidad (prealerta) y nota. */
export function DialogoAtencion({ alerta, onCerrar, onHecho }: { alerta: AlertaMaceracion; onCerrar: () => void; onHecho?: (i: Incidencia | null) => void }) {
  const actuando = useActuando();
  const [d, setD] = useState<DatosAtencion>(() => ({ responsable: usuarioRegistro().nombre === "—" ? "" : usuarioRegistro().nombre, equipo: null, receptor: null, personal: null, nota: "" }));
  const [error, setError] = useState<string | null>(null);
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.atenderAlertaMac);
  const faltan = faltantesAtencion(alerta, d);
  const pre = alerta.tipo === "prealerta";

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCerrar]);

  function confirmar() {
    const m = getMaceracion(alerta.operacionId);
    if (!m) return setError("No se encontró la ficha");
    try {
      const ahoraISO = new Date().toISOString();
      const r = atenderAlerta(alerta, d, m, { por: usuarioRegistro(), ahoraISO, incidencias: getIncidencias() });
      if (r.incidencia) {
        const g = guardarIncidencia(r.incidencia);
        if (!g.ok) return setError(g.error);
      }
      const g = guardarAlertas([r.alerta]);
      if (!g.ok) return setError(g.error);
      onHecho?.(r.incidencia);
      onCerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar la atención");
    }
  }

  // Portal: el encabezado (con desenfoque) haría de contenedor de lo «fixed».
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-marine-dark/50 backdrop-blur-sm sm:p-4 print:hidden" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label={`Atender ${NOMBRE_ALERTA[alerta.tipo]}`} onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50">
          <div>
            <h2 className="text-base font-black text-marine">Atender: {NOMBRE_ALERTA[alerta.tipo]}</h2>
            <p className="text-xs font-bold text-slate-500">
              {alerta.codigo} · {alerta.codigoLote} · prevista {textoFechaHora(alerta.previsto)} · {textoEmision(alerta)}
            </p>
          </div>
          <button type="button" onClick={onCerrar} className="p-1.5 rounded-lg text-slate-500 hover:bg-white" aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <p className="text-sm font-medium text-slate-700">{MENSAJE_ALERTA[alerta.tipo]}</p>
          {!permitido && <Aviso tono="alerta" titulo={`${motivoSinRol(ACCIONES.atenderAlertaMac)} para atender alertas.`} />}
          <FormField label="Responsable que atiende" required>
            <StyledInput aria-label="Responsable que atiende" value={d.responsable} onChange={(e) => setD((x) => ({ ...x, responsable: e.target.value }))} />
          </FormField>
          {pre && (
            <div className="flex flex-col gap-3">
              <SiNo pregunta="¿Equipo de separación disponible?" value={d.equipo} siEsBueno onChange={(v) => setD((x) => ({ ...x, equipo: v }))} />
              <SiNo pregunta="¿Tanque receptor disponible?" value={d.receptor} siEsBueno onChange={(v) => setD((x) => ({ ...x, receptor: v }))} />
              <SiNo pregunta="¿Personal disponible?" value={d.personal} siEsBueno onChange={(v) => setD((x) => ({ ...x, personal: v }))} />
              {sinDisponibilidad(d) && (
                <Aviso tono="alerta" titulo={MENSAJE_SIN_DISPONIBILIDAD}>
                  Al guardar se registra la incidencia «Alarma» en la ficha.
                </Aviso>
              )}
            </div>
          )}
          <FormField label={alerta.tipo === "maximo" ? "A quién se escaló y qué se decidió" : "Nota (opcional)"} required={alerta.tipo === "maximo"}>
            <textarea aria-label="Nota de la atención" rows={2} value={d.nota} onChange={(e) => setD((x) => ({ ...x, nota: e.target.value }))} className={`${inputBaseClasses} resize-y`} />
          </FormField>
          {faltan.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {faltan.join(" · ")}</p>}
          {error && <Aviso tono="error" titulo={error} />}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <button type="button" onClick={onCerrar} className="px-5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
              Cancelar
            </button>
            <button type="button" disabled={!permitido || faltan.length > 0} onClick={confirmar} className="px-5 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
              Registrar atención
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
