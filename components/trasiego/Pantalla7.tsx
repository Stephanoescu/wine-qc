"use client";

import React, { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { textoFechaHora, textoHora, textoMinutos } from "@/lib/maceracion/tiempo";
import { getIncidencias, NOMBRE_ESTADO_INCIDENCIA } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { agregarAV, calculoCierre, calculoTanques, controlDe, desviacionesTrasiego, evaluacionAV, faltantesAV, faltantesEvaluacionTra, registrarEvaluacionTra, type DatosEvaluacionTra } from "@/lib/trasiego/reglas";
import { NOTA_TRA_7, RESPUESTAS } from "@/lib/trasiego/textos";
import { NOMBRE_ESTADO_AV, NOMBRE_MOMENTO, NOMBRE_RESULTADO_TRASIEGO, type EstadoAV, type FichaTrasiego, type MomentoControl, type ResultadoTrasiego, type SeguimientoAV } from "@/lib/trasiego/tipos";
import { useReloj } from "@/lib/use-reloj";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { GuiaTra, codigoTanque } from "./Comunes";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);
const MOMENTOS: MomentoControl[] = ["inicio", "cincuenta", "final_previo"];

export function Pantalla7Tra({ f, guardarFicha }: { f: FichaTrasiego; guardarFicha: (x: FichaTrasiego) => boolean }) {
  const incidencias = getIncidencias();
  const propias = incidencias.filter((i) => i.modulo === "trasiego" && i.operacionId === f.id);
  const desv = desviacionesTrasiego(f, incidencias);
  const k = calculoCierre(f);
  const prog = calculoTanques(f).programado;
  const ev = f.revision.evaluaciones[f.revision.evaluaciones.length - 1] ?? null;
  const [abierto, setAbierto] = useState(!ev);
  const producto = f.identificacion.productoId ? getElemento("productos", f.identificacion.productoId)?.nombre : "";

  return (
    <SectionCard title="Revisión y seguimiento del lote" subtitle="Calidad evalúa la operación y vincula el análisis de acidez volátil." icon={ClipboardCheck}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={7} />
        <p className="text-sm font-bold text-marine-light">Resumen de la ficha</p>
        <Grilla>
          <Caja etiqueta="Lote y tanques">
            {f.identificacion.codigoLote} · {codigoTanque(f.tanques.origenId)} → {codigoTanque(f.tanques.receptorId)}
            {producto && <span className="block text-xs font-medium text-slate-500">{producto}</span>}
          </Caja>
          <Caja etiqueta="Volúmenes">
            {L(prog)} programados · {L(k.real)} reales
            <span className="block text-xs font-medium text-slate-500">Diferencia {k.diferencia === null ? "—" : `${k.diferencia < 0 ? "−" : k.diferencia > 0 ? "+" : ""}${formatear(Math.abs(k.diferencia), 2, 0)} L`}{f.cierre.motivoDiferencia ? ` · ${f.cierre.motivoDiferencia}` : ""}</span>
          </Caja>
          <Caja etiqueta="Tiempos">
            {textoHora(f.transferencia.inicioReal)} → {textoHora(f.cierre.finFlujo)} · {k.duracion === null ? "—" : textoMinutos(k.duracion)}
            <span className="block text-xs font-medium text-slate-500">Cierre del receptor {textoHora(f.cierre.cierreReceptor)} ({k.intervaloCierre === null ? "—" : textoMinutos(k.intervaloCierre)}) · {f.transferencia.pausas.length} pausa(s)</span>
          </Caja>
          <Caja etiqueta="Tres controles">
            {MOMENTOS.map((m) => {
              const c = controlDe(f, m);
              const no = c && c.tipo === "control" && RESPUESTAS.some((r) => c.respuestas[r.clave] === false);
              return (
                <span key={m} className="block">
                  {NOMBRE_MOMENTO[m]}: {!c ? "sin registrar" : c.tipo === "no_realizado" ? "omitido" : `${textoHora(c.hora)} · ${no ? "con No" : "todo Sí"}${c.recontrolDe ? " (recontrol)" : ""}`}
                </span>
              );
            })}
          </Caja>
          <Caja etiqueta="Incidencias" span tono={propias.some((i) => i.estado === "abierta") ? "alerta" : "normal"}>
            {propias.length ? propias.map((i) => `${i.codigo} · ${i.hallazgo.tipo} · ${NOMBRE_ESTADO_INCIDENCIA[i.estado]}`).join("; ") : "Ninguna"}
          </Caja>
          <Caja etiqueta="Desviaciones u omisiones" span tono={desv.length ? "alerta" : "ok"}>
            {desv.length ? desv.join(" · ") : "Ninguna: se puede cerrar Conforme"}
          </Caja>
        </Grilla>

        {ev && (
          <>
            <p className="text-sm font-bold text-marine-light">Evaluación de Calidad{f.revision.evaluaciones.length > 1 ? ` (${f.revision.evaluaciones.length}; las anteriores se conservan)` : ""}</p>
            <Grilla>
              <Caja etiqueta="Resultado operativo" tono={ev.resultado === "conforme" ? "ok" : "alerta"}>
                {NOMBRE_RESULTADO_TRASIEGO[ev.resultado]}
              </Caja>
              <Caja etiqueta="Disposición del lote" tono={ev.disposicion === "retener" ? "alerta" : "normal"}>
                {ev.disposicion === "continuar" ? `Continuar · ${ev.destino}` : `Retener · ${ev.responsable} · próxima revisión ${ev.proximaRevision.split("-").reverse().join("/")}`}
              </Caja>
              <Caja etiqueta="Fundamento y evidencia">
                {ev.fundamento}
                {ev.evidencia && <span className="block text-xs font-medium text-slate-500">Evidencia: {ev.evidencia}</span>}
              </Caja>
              <Caja etiqueta="Revisor / fecha" auto>
                {ev.firma.nombre} ({ev.firma.rol})<span className="block text-xs font-medium text-slate-500">{textoFechaHora(localDeISO(ev.firma.fecha))}</span>
              </Caja>
            </Grilla>
            {f.revision.cierre ? (
              <Aviso tono="ok" titulo={`Cerrada por ${f.revision.cierre.firma.nombre} (${f.revision.cierre.firma.rol}) · ${textoFechaHora(localDeISO(f.revision.cierre.firma.fecha))}`} />
            ) : (
              !abierto && (
                <button type="button" onClick={() => setAbierto(true)} className="self-start px-4 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine">
                  Registrar nueva evaluación
                </button>
              )
            )}
          </>
        )}
        {f.cierre.registro && !f.revision.cierre && abierto && <FormularioEvaluacion f={f} guardarFicha={guardarFicha} onListo={() => setAbierto(false)} />}
        {!f.cierre.registro && <Aviso tono="info" titulo="Primero se envía el cierre físico a Calidad (pantalla 06)." />}

        <SeguimientoAcidez f={f} guardarFicha={guardarFicha} />
        <p className="text-sm font-medium text-slate-500">{NOTA_TRA_7}</p>
      </div>
    </SectionCard>
  );
}

function FormularioEvaluacion({ f, guardarFicha, onListo }: { f: FichaTrasiego; guardarFicha: (x: FichaTrasiego) => boolean; onListo: () => void }) {
  const [d, setD] = useState<DatosEvaluacionTra>({ resultado: "", fundamento: "", evidencia: "", disposicion: "", destino: "", responsable: "", proximaRevision: "", firma: aFirmaRol(SIN_FIRMA) });
  const [error, setError] = useState<string | null>(null);
  const set = (c: Partial<DatosEvaluacionTra>) => setD((x) => ({ ...x, ...c, ...("firma" in c ? {} : { firma: aFirmaRol(SIN_FIRMA) }) }));
  const incidencias = getIncidencias();
  const cerrar = d.resultado !== "pendiente";
  const falta = faltantesEvaluacionTra(f, d, incidencias, cerrar);
  const desv = desviacionesTrasiego(f, incidencias);

  function guardar() {
    try {
      if (guardarFicha(registrarEvaluacionTra(f, d, getIncidencias(), cerrar))) onListo();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Evaluación de Calidad</p>
      <Grilla>
        <FormField label="Resultado operativo" required>
          <select aria-label="Resultado operativo" value={d.resultado} onChange={(e) => set({ resultado: e.target.value as ResultadoTrasiego })} className={`${inputBaseClasses} py-2!`}>
            <option value="" disabled>
              Elija el resultado…
            </option>
            {(Object.keys(NOMBRE_RESULTADO_TRASIEGO) as ResultadoTrasiego[]).map((r) => (
              <option key={r} value={r} disabled={(r === "conforme" && desv.length > 0) || (r === "no_ejecutado" && !f.cierre.noEjecutado)}>
                {NOMBRE_RESULTADO_TRASIEGO[r]}
                {r === "conforme" && desv.length > 0 ? " (no disponible: hay desviación u omisión)" : ""}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Disposición del lote" required>
          <select aria-label="Disposición del lote" value={d.disposicion} onChange={(e) => set({ disposicion: e.target.value as "continuar" | "retener" })} className={`${inputBaseClasses} py-2!`}>
            <option value="" disabled>
              Continuar / Retener…
            </option>
            <option value="continuar">Continuar al destino indicado</option>
            <option value="retener">Retener</option>
          </select>
        </FormField>
        <FormField label="Fundamento" required>
          <StyledInput value={d.fundamento} onChange={(e) => set({ fundamento: e.target.value })} placeholder="Ej.: recontrol documentado" />
        </FormField>
        <FormField label="Evidencia">
          <StyledInput value={d.evidencia} onChange={(e) => set({ evidencia: e.target.value })} placeholder="Referencia del soporte" />
        </FormField>
        {d.disposicion === "continuar" && (
          <FormField label="Destino" required>
            <StyledInput value={d.destino} onChange={(e) => set({ destino: e.target.value })} placeholder="Siguiente etapa o tanque" />
          </FormField>
        )}
        {d.disposicion === "retener" && (
          <>
            <FormField label="Responsable" required>
              <StyledInput value={d.responsable} onChange={(e) => set({ responsable: e.target.value })} placeholder="Nombre" />
            </FormField>
            <FormField label="Próxima revisión" required>
              <StyledInput type="date" value={d.proximaRevision} onChange={(e) => set({ proximaRevision: e.target.value })} />
            </FormField>
          </>
        )}
      </Grilla>
      <CampoFirma tipo="traEvaluacion" valor={deFirma(d.firma)} onCambiar={(x) => setD((y) => ({ ...y, firma: aFirmaRol(x) }))} />
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={guardar} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        {cerrar ? "Aprobar y cerrar" : "Guardar evaluación (Pendiente)"}
      </button>
      <p className="text-[11px] text-slate-500">Solo Calidad cierra, sin incidencias abiertas y con la disposición sustentada. Puede cerrarse con el análisis pendiente si la disposición lo permite.</p>
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}

const AV_VACIO = { estado: "pendiente" as EstadoAV, muestra: "", solicitud: "", informe: "", metodo: "", laboratorio: "", fechaAnalisis: "", resultado: "", especificacion: "" };

function SeguimientoAcidez({ f, guardarFicha }: { f: FichaTrasiego; guardarFicha: (x: FichaTrasiego) => boolean }) {
  const reloj = useReloj();
  const actuando = useActuando();
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.avTrasiego);
  const ultimo = f.revision.av[f.revision.av.length - 1] ?? null;
  const [abierto, setAbierto] = useState(false);
  const [d, setD] = useState(AV_VACIO);
  const [fh, setFh] = useState("");
  const [error, setError] = useState<string | null>(null);
  const datos: Omit<SeguimientoAV, "id" | "registro"> = { ...d, tanqueId: f.tanques.receptorId, fechaHora: fh || reloj, responsable: actuando?.usuario.nombre ?? "" };
  const falta = faltantesAV(datos);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-bold text-marine-light">Seguimiento de acidez volátil (estado analítico independiente)</p>
      <Grilla>
        <Caja etiqueta="Estado de acidez volátil" tono={ultimo?.estado === "observado" ? "alerta" : "normal"}>
          {ultimo ? NOMBRE_ESTADO_AV[ultimo.estado] : "Pendiente"}
        </Caja>
        <Caja etiqueta="Código de muestra">{ultimo?.muestra || "—"}</Caja>
        <Caja etiqueta="Resultado (g/L ácido acético)">{ultimo?.resultado ? ultimo.resultado : "Pendiente · sin valor"}</Caja>
        <Caja etiqueta="Especificación y evaluación">
          {ultimo?.especificacion ? `Máx. ${ultimo.especificacion} g/L` : "Especificación vigente sin definir"}
          <span className="block text-xs font-medium text-slate-500">{evaluacionAV(ultimo ?? { resultado: "", especificacion: "", estado: "pendiente" })}</span>
        </Caja>
      </Grilla>
      {f.revision.av.length > 1 && (
        <details className="text-sm text-slate-600">
          <summary className="cursor-pointer font-bold">Registros anteriores ({f.revision.av.length - 1}), se conservan</summary>
          <ul className="mt-1">
            {f.revision.av.slice(0, -1).map((a) => (
              <li key={a.id}>
                {textoFechaHora(localDeISO(a.registro.fecha))} · {NOMBRE_ESTADO_AV[a.estado]} · {a.muestra || "—"} · {a.resultado || "sin valor"}
              </li>
            ))}
          </ul>
        </details>
      )}
      {ultimo && (
        <p className="text-xs text-slate-500">
          Muestra en {codigoTanque(ultimo.tanqueId)} · {textoFechaHora(ultimo.fechaHora)} · {ultimo.responsable}
          {ultimo.solicitud ? ` · solicitud ${ultimo.solicitud}` : ""}
          {ultimo.informe ? ` · informe ${ultimo.informe}` : ""}
        </p>
      )}
      {!abierto ? (
        <button
          type="button"
          disabled={!permitido}
          title={permitido ? undefined : motivoSinRol(ACCIONES.avTrasiego)}
          onClick={() => setAbierto(true)}
          className="self-start px-4 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine disabled:opacity-40"
        >
          Registrar seguimiento de acidez volátil
        </button>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
          <Grilla>
            <FormField label="Estado" required>
              <select aria-label="Estado de acidez volátil" value={d.estado} onChange={(e) => setD((x) => ({ ...x, estado: e.target.value as EstadoAV }))} className={`${inputBaseClasses} py-2!`}>
                {(Object.keys(NOMBRE_ESTADO_AV) as EstadoAV[]).map((s) => (
                  <option key={s} value={s}>
                    {NOMBRE_ESTADO_AV[s]}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Código de muestra">
              <StyledInput value={d.muestra} onChange={(e) => setD((x) => ({ ...x, muestra: e.target.value }))} placeholder="Ej.: AV-024" />
            </FormField>
            <CampoFechaHora etiqueta="Fecha y hora de la muestra" valor={fh || reloj} onCambiar={setFh} ahora={reloj} />
            <FormField label="Solicitud">
              <StyledInput value={d.solicitud} onChange={(e) => setD((x) => ({ ...x, solicitud: e.target.value }))} placeholder="Referencia de la solicitud" />
            </FormField>
            <FormField label="Resultado (g/L ácido acético)" ayuda="Vacío si no hay informe (no cero)">
              <NumeroInput unidad="g/L" value={d.resultado} onChange={(v) => setD((x) => ({ ...x, resultado: v }))} placeholder="Sin valor" />
            </FormField>
            <FormField label="Especificación vigente de Calidad (máx., g/L)">
              <NumeroInput unidad="g/L" value={d.especificacion} onChange={(v) => setD((x) => ({ ...x, especificacion: v }))} placeholder="Sin definir" />
            </FormField>
            <FormField label="Informe">
              <StyledInput value={d.informe} onChange={(e) => setD((x) => ({ ...x, informe: e.target.value }))} placeholder="Código del informe" />
            </FormField>
            <FormField label="Método y laboratorio">
              <div className="flex flex-col gap-2">
                <StyledInput value={d.metodo} onChange={(e) => setD((x) => ({ ...x, metodo: e.target.value }))} placeholder="Método" />
                <StyledInput value={d.laboratorio} onChange={(e) => setD((x) => ({ ...x, laboratorio: e.target.value }))} placeholder="Laboratorio" />
              </div>
            </FormField>
            <FormField label="Fecha de análisis">
              <StyledInput type="date" value={d.fechaAnalisis} onChange={(e) => setD((x) => ({ ...x, fechaAnalisis: e.target.value }))} />
            </FormField>
          </Grilla>
          {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAbierto(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-600">
              Cancelar
            </button>
            <button
              type="button"
              disabled={falta.length > 0}
              onClick={() => {
                try {
                  if (guardarFicha(agregarAV(f, datos, usuarioRegistro(), new Date().toISOString()))) {
                    setAbierto(false);
                    setD(AV_VACIO);
                    setFh("");
                  }
                  setError(null);
                } catch (e) {
                  setError(e instanceof Error ? e.message : "No se pudo guardar");
                }
              }}
              className="px-6 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              Guardar seguimiento
            </button>
          </div>
          {error && <Aviso tono="error" titulo={error} />}
        </div>
      )}
    </div>
  );
}
