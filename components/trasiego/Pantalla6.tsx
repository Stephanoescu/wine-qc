"use client";

import React, { useState } from "react";
import { PackageCheck, Send } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando } from "@/lib/demo/usuarios";
import { textoFechaHora, textoHora, textoMinutos } from "@/lib/maceracion/tiempo";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { formatear } from "@/lib/recepcion/validacion";
import { calculoCierre, enviarACalidad, faltantesCierre, lectura } from "@/lib/trasiego/reglas";
import type { FichaTrasiego } from "@/lib/trasiego/tipos";
import { useReloj } from "@/lib/use-reloj";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { contexto } from "@/components/maceracion/Comunes";
import { GuiaTra, codigoTanque } from "./Comunes";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);
const conSigno = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatear(Math.abs(n), 2, 0)}`);
const ORIGEN = { si: "Sí", no: "No", no_aplica: "No aplica (no queda vino)", "": "—" } as const;
export type EjecutarCierre = (fn: (f: FichaTrasiego) => { ficha: FichaTrasiego; movimientos?: import("@/lib/movimientos/tipos").Movimiento[] }) => string | null;

export function Pantalla6Tra({ f, set, ejecutar }: { f: FichaTrasiego; set: (fn: (x: FichaTrasiego) => FichaTrasiego) => void; ejecutar: EjecutarCierre }) {
  const reloj = useReloj();
  const actuando = useActuando();
  const [error, setError] = useState<string | null>(null);
  const c = f.cierre;
  const k = calculoCierre(f);
  const setC = (x: Partial<FichaTrasiego["cierre"]>) => set((y) => ({ ...y, cierre: { ...y.cierre, ...x } }));
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.operarTrasiego);
  const pie = (
    <p className="text-sm font-medium text-slate-500">
      Duración: {k.duracion === null ? "—" : `${textoMinutos(k.duracion)} (incluye pausas)`} · Intervalo de cierre: {k.intervaloCierre === null ? "—" : textoMinutos(k.intervaloCierre)}.
    </p>
  );

  if (c.registro) {
    const movs = getMovimientos().filter((m) => c.movimientoIds.includes(m.id));
    return (
      <SectionCard title="Finalización y cierre físico" subtitle="Registrar la parada y protección de ambos tanques." icon={PackageCheck}>
        <div className="flex flex-col gap-5">
          <GuiaTra pantalla={6} />
          {c.noEjecutado ? (
            <Aviso tono="alerta" titulo="No ejecutado · 0 L">
              {c.motivoNoEjecutado}
            </Aviso>
          ) : (
            <Grilla>
              <Caja etiqueta="Hora real fin del flujo">
                {textoHora(c.finFlujo)}
                <span className="block text-xs font-medium text-slate-500">{textoFechaHora(c.finFlujo)} · cese del flujo confirmado</span>
              </Caja>
              <Caja etiqueta="Hora real cierre receptor">{textoHora(c.cierreReceptor)}</Caja>
              <Caja etiqueta="Lectura final contador (L)">{formatear(lectura(c.lecturaFinal), 2, 0)}</Caja>
              <Caja etiqueta="Volumen real (L)" auto>
                {formatear(k.real, 2, 0)}
              </Caja>
              <Caja etiqueta="Receptor cerrado" tono={c.receptorCerrado ? "normal" : "alerta"}>
                {c.receptorCerrado ? "Sí" : "No"}
              </Caja>
              <Caja etiqueta="Origen protegido" tono={c.origenProtegido === "no" ? "alerta" : "normal"}>
                {ORIGEN[c.origenProtegido]}
              </Caja>
              <Caja etiqueta="Diferencia frente a plan (L)" auto>
                {conSigno(k.diferencia)}
              </Caja>
              <Caja etiqueta="Motivo de diferencia">{c.motivoDiferencia || "—"}</Caja>
              {c.observaciones && (
                <Caja etiqueta="Observaciones" span>
                  {c.observaciones}
                </Caja>
              )}
            </Grilla>
          )}
          {pie}
          <Aviso tono="ok" titulo={`Enviado a Calidad · ${c.registro.por.nombre} · ${textoFechaHora(localDeISO(c.registro.fecha))}`} />
          {movs.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-bold text-marine-light">Movimientos de tanque generados</p>
              <ul className="text-sm text-slate-700">
                {movs.map((m) => (
                  <li key={m.id}>
                    {codigoTanque(m.tanqueId)} · {m.tipo === "entrada" ? "Entrada" : "Salida"} {L(m.litros)} · {m.origen.detalle} · lote {m.lotes.map((l) => l.codigoLote).join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </SectionCard>
    );
  }

  const falta = faltantesCierre(f, reloj);
  function enviar() {
    const u = actuando?.usuario;
    setError(
      ejecutar((x) =>
        enviarACalidad(x, { ...contexto(), usuario: { ...(u ? { id: u.id } : {}), nombre: u?.nombre ?? "", rol: actuando?.rol ?? "" }, codigoOrigen: codigoTanque(x.tanques.origenId), codigoReceptor: codigoTanque(x.tanques.receptorId) }),
      ),
    );
  }

  return (
    <SectionCard title="Finalización y cierre físico" subtitle="Registrar la parada y protección de ambos tanques." icon={PackageCheck}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={6} />
        <label className="flex items-start gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={c.noEjecutado} onChange={(e) => setC({ noEjecutado: e.target.checked })} className="mt-1 w-4 h-4 accent-marine" />
          No circuló vino: registrar «No ejecutado» con motivo y 0 L
        </label>
        {c.noEjecutado ? (
          <FormField label="Motivo (No ejecutado)" required>
            <StyledInput value={c.motivoNoEjecutado} onChange={(e) => setC({ motivoNoEjecutado: e.target.value })} placeholder="Por qué no circuló vino" />
          </FormField>
        ) : (
          <>
            <Grilla>
              <CampoFechaHora etiqueta="Hora real fin del flujo" requerido valor={c.finFlujo} onCambiar={(v) => setC({ finFlujo: v })} ahora={reloj} />
              <CampoFechaHora etiqueta="Hora real cierre receptor" requerido valor={c.cierreReceptor} onCambiar={(v) => setC({ cierreReceptor: v })} ahora={reloj} />
              <FormField label="Lectura final contador (L)" required>
                <NumeroInput unidad="L" value={c.lecturaFinal} onChange={(v) => setC({ lecturaFinal: v })} placeholder="Lectura acumulada" />
              </FormField>
              <Caja etiqueta="Volumen real (L)" auto>
                {formatear(k.real, 2, 0)}
              </Caja>
              <SiNo pregunta="Cese del flujo confirmado" value={c.ceseFlujo} siEsBueno onChange={(v) => setC({ ceseFlujo: v })} />
              <SiNo pregunta="Receptor cerrado" value={c.receptorCerrado} siEsBueno onChange={(v) => setC({ receptorCerrado: v })} />
              <FormField label="Origen protegido" required>
                <select aria-label="Origen protegido" value={c.origenProtegido} onChange={(e) => setC({ origenProtegido: e.target.value as FichaTrasiego["cierre"]["origenProtegido"] })} className={`${inputBaseClasses} py-2!`}>
                  <option value="" disabled>
                    Sí / No / No aplica
                  </option>
                  <option value="si">Sí</option>
                  <option value="no">No</option>
                  <option value="no_aplica">No aplica (no queda vino)</option>
                </select>
              </FormField>
              <Caja etiqueta="Diferencia frente a plan (L)" auto>
                {conSigno(k.diferencia)}
              </Caja>
              <FormField label="Motivo de diferencia" required={k.diferencia !== null && k.diferencia !== 0}>
                <StyledInput value={c.motivoDiferencia} onChange={(e) => setC({ motivoDiferencia: e.target.value })} placeholder="Ej.: evitar arrastre de sedimento" />
              </FormField>
              <FormField label="Motivo de parada anticipada (si corresponde)">
                <StyledInput value={c.motivoParada} onChange={(e) => setC({ motivoParada: e.target.value })} placeholder="Opcional" />
              </FormField>
              {(c.receptorCerrado === false || c.origenProtegido === "no") && (
                <div className="sm:col-span-2">
                  <FormField label="Protección indicada por Calidad, causa y responsable" required>
                    <StyledInput value={c.observaciones} onChange={(e) => setC({ observaciones: e.target.value })} placeholder="Qué se hizo y quién responde" />
                  </FormField>
                </div>
              )}
            </Grilla>
            {pie}
          </>
        )}
        {falta.length > 0 && (
          <ul className="flex flex-col gap-1 p-3 rounded-xl bg-slate-100 border border-slate-200">
            {falta.map((x) => (
              <li key={x} className="text-xs font-medium text-slate-600">
                • {x}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">Se puede registrar el fin físico aunque falte un control: queda pendiente de evaluación. No se aprueban lecturas decrecientes ni cronología incoherente.</p>
        <button
          type="button"
          onClick={enviar}
          disabled={falta.length > 0 || !permitido}
          title={!permitido ? motivoSinRol(ACCIONES.operarTrasiego) : undefined}
          className="self-end inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Send className="w-4 h-4" /> Enviar a Calidad
        </button>
        {!permitido && <p className="self-end text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.operarTrasiego)} para registrar el cierre.</p>}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}
