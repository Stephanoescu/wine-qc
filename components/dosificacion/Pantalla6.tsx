"use client";

import React, { useState } from "react";
import { Beaker, CheckSquare, Square } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { AVISO_PROTOCOLO, SOLUCION_VACIA, faltantesSolucion, prepararSolucion, type DatosSolucion } from "@/lib/dosificacion/ensayo";
import { faltantesGrupo, rolPermite } from "@/lib/dosificacion/muestreo";
import { CHECKS_SOLUCION, PASOS_PREPARACION_SOLUCION } from "@/lib/dosificacion/textos";
import type { FichaDosificacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { VerComoHacerlo } from "@/components/operacion/Basicos";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, SectionCard, SiNo, StyledInput } from "@/components/recepcion/WizardUI";
import { GuiaDosificacion } from "./Guia";

type Set = (fn: (x: FichaDosificacion) => FichaDosificacion) => void;

export function EtiquetaLaboratorio() {
  return <span className="self-start text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded border border-marine/30 bg-marine/5 text-marine">Uso de laboratorio</span>;
}

export function Pantalla6({ f, set, guardarFicha, bloqueada }: { f: FichaDosificacion; set: Set; guardarFicha: (x: FichaDosificacion) => boolean; bloqueada: boolean }) {
  const actuando = useActuando();
  const permitido = !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.ensayoDos);
  const v = f.parametros.perfil?.valores ?? {};
  const autorizado = f.decisiones[f.decisiones.length - 1]?.tipo === "ensayo";
  const s = f.solucion ?? SOLUCION_VACIA;
  const preparada = s.preparada;
  const editable = permitido && !preparada && !bloqueada && autorizado;
  const falta = faltantesSolucion(f);
  const materiales = faltantesGrupo(f, "ensayo");
  const [error, setError] = useState<string | null>(null);
  const setS = (c: Partial<DatosSolucion>) => set((x) => ({ ...x, solucion: { ...(x.solucion ?? SOLUCION_VACIA), ...c } }));

  function confirmar() {
    try {
      if (guardarFicha(prepararSolucion(f, usuarioRegistro(), new Date().toISOString()))) setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo confirmar");
    }
  }

  return (
    <SectionCard title="Preparar la solución del ensayo" subtitle="50 g de ácido llevados a 100 mL finales (50 % m/v)." icon={Beaker}>
      <div className="flex flex-col gap-5">
        <EtiquetaLaboratorio />
        <GuiaDosificacion pantalla={6} />
        {!autorizado ? (
          <Aviso tono="info" titulo="Se habilita cuando Enología autoriza el ensayo (pantalla 5)." />
        ) : (
          <>
            <Grilla>
              <Caja etiqueta="Corrector previsto (producto, marca y ficha)">{v.corrector || "Sin corrector en el perfil"}</Caja>
              <Caja etiqueta="Protocolo de referencia">
                50 g de ácido llevados a 100 mL finales
                <span className="block text-xs font-medium text-slate-500">Equivale a 50 % masa/volumen · la solución no se incorpora al tanque</span>
              </Caja>
            </Grilla>
            {materiales.length > 0 && !preparada && (
              <Aviso tono="alerta" titulo="Materiales del ensayo por confirmar (pantalla 2)">
                {materiales.join(" · ")}
              </Aviso>
            )}

            {preparada ? (
              <div className="flex flex-col gap-3">
                <Grilla>
                  <Caja etiqueta="Lote del producto">{s.loteProducto}</Caja>
                  <Caja etiqueta="Identificación de la solución">{s.identificacion}</Caja>
                  <Caja etiqueta="Responsable">{s.responsable}</Caja>
                  <Caja etiqueta="Vigencia">{s.vigencia}</Caja>
                </Grilla>
                <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-700">
                  {CHECKS_SOLUCION.map((c) => (
                    <li key={c.id} className="flex items-center gap-1.5">
                      {s.checks[c.id] ? <CheckSquare className="w-4 h-4 text-emerald-600" /> : <Square className="w-4 h-4 text-slate-300" />}
                      {c.texto}
                    </li>
                  ))}
                </ul>
                <Aviso tono="ok" titulo={`Solución preparada · ${preparada.por.nombre} (${preparada.por.rol}) · ${textoFechaHora(localDeISO(preparada.fecha))}`}>
                  Concentración de 50 % m/v: aplican las equivalencias 25 µL = 0,25 g/L. Continúe con el ensayo por incrementos.
                </Aviso>
              </div>
            ) : (
              <fieldset disabled={!editable} className="flex flex-col gap-4 disabled:opacity-80">
                {!permitido && !bloqueada && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.ensayoDos)} para preparar la solución.</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                  <FormField label="Lote del producto" required>
                    <StyledInput aria-label="Lote del producto" value={s.loteProducto} onChange={(e) => setS({ loteProducto: e.target.value })} placeholder="Lote del corrector usado" />
                  </FormField>
                  <FormField label="Identificación de la solución" required>
                    <StyledInput aria-label="Identificación de la solución" value={s.identificacion} onChange={(e) => setS({ identificacion: e.target.value })} placeholder="Código del rótulo" />
                  </FormField>
                  <FormField label="Responsable" required>
                    <StyledInput aria-label="Responsable de la solución" value={s.responsable} onChange={(e) => setS({ responsable: e.target.value })} placeholder="Quién la preparó" />
                  </FormField>
                  <FormField label="Vigencia" required>
                    <StyledInput aria-label="Vigencia de la solución" value={s.vigencia} onChange={(e) => setS({ vigencia: e.target.value })} placeholder="Hasta cuándo se usa" />
                  </FormField>
                </div>
                <div className="flex flex-col gap-2">
                  {CHECKS_SOLUCION.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="checkbox"
                      aria-checked={!!s.checks[c.id]}
                      onClick={() => setS({ checks: { ...s.checks, [c.id]: !s.checks[c.id] } })}
                      className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm ${s.checks[c.id] ? "bg-slate-50 border-marine/20 text-marine font-bold" : "bg-white border-slate-200 text-marine font-medium hover:bg-slate-50"}`}
                    >
                      {s.checks[c.id] ? <CheckSquare className="w-5 h-5 text-marine shrink-0" /> : <Square className="w-5 h-5 text-slate-300 shrink-0" />}
                      {c.texto}
                    </button>
                  ))}
                </div>
                <VerComoHacerlo titulo="Ver preparación">
                  <ol className="list-decimal pl-5 flex flex-col gap-1">
                    {PASOS_PREPARACION_SOLUCION.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ol>
                  <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
                    <strong>No se agregan 50 g a 100 mL de agua:</strong> los 50 g se llevan a 100 mL de volumen final. <strong>Esta solución no se incorpora al tanque</strong>: es de uso de laboratorio y no constituye la receta del tanque.
                  </p>
                </VerComoHacerlo>
                <SiNo pregunta="¿La concentración es distinta de 50 % m/v?" value={s.concentracionDistinta} onChange={(x) => setS({ concentracionDistinta: x })} />
                {s.concentracionDistinta && <Aviso tono="error" titulo={AVISO_PROTOCOLO} />}
                {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.filter((x) => x !== AVISO_PROTOCOLO).join(" · ") || "revisión del protocolo"}</p>}
                <button type="button" disabled={falta.length > 0} onClick={confirmar} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                  Solución preparada
                </button>
                {error && <Aviso tono="error" titulo={error} />}
              </fieldset>
            )}
          </>
        )}
      </div>
    </SectionCard>
  );
}
