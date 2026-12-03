"use client";

import React, { useState } from "react";
import { ListChecks } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { valorPerfil } from "@/lib/dosificacion/perfil";
import { NOMBRE_ESTADO_CANDIDATA, agregarCandidata, confirmarSeleccion, dosisPermitidas, estadoCandidata, faltantesCandidata, muestraTrabajo } from "@/lib/dosificacion/reglas";
import type { CandidataDos, FichaDosificacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora, textoHora } from "@/lib/maceracion/tiempo";
import { formatear } from "@/lib/recepcion/validacion";
import { lecturaDelEnsayo } from "@/lib/dosificacion/ensayo";
import { useReloj } from "@/lib/use-reloj";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { GuiaDosificacion } from "./Guia";

const dosisTexto = (t: string) => `${formatear(Number(t.replace(",", ".")), 2, 2)} g/L`;
const TONO = { cumple: "bg-emerald-50 text-emerald-800 border-emerald-200", no_cumple: "bg-red-50 text-red-700 border-red-200", pendiente: "bg-amber-50 text-amber-900 border-amber-200" };

export function Pantalla8({ f, guardarFicha, bloqueada }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean; bloqueada: boolean }) {
  const actuando = useActuando();
  const v = f.parametros.perfil?.valores ?? {};
  const tope = valorPerfil(v, "topeEnsayo");
  const m = muestraTrabajo(f);
  const ensayadas = dosisPermitidas(f);
  const estados = f.candidatas.map((c) => estadoCandidata(c, v));
  const algunaCumple = f.candidatas.some((c, k) => !c.control && estados[k] === "cumple");
  const sel = f.seleccion;
  const puedeRegistrar = !!actuando && puede(actuando.usuario.roles, ACCIONES.candidatasDos);

  return (
    <SectionCard title="Comparar y seleccionar las dosis candidatas" subtitle="Confirmar en porciones nuevas de 50 mL y seleccionar un tratamiento." icon={ListChecks}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={8} />
        <Grilla>
          <Caja etiqueta="Muestra de trabajo">{m ? `${m.muestra} · pH ${m.ph} · AT ${m.at} g/L` : "—"}</Caja>
          <Caja etiqueta="Ensayo y tope autorizado">
            {ensayadas.length ? `Ensayado hasta ${formatear(Math.max(...ensayadas), 2, 2)} g/L` : "Sin ensayo registrado"} · tope {tope === null ? "sin aprobar" : `${formatear(tope, 2, 2)} g/L`}
            <span className="block text-xs font-medium text-slate-500">
              Objetivo: pH {v.phMin || "—"} a {v.phMax || "—"} · AT {v.atMin || "—"} a {v.atMax || "—"} g/L
            </span>
            {f.ensayo?.motivoFin && <span className="block text-xs font-medium text-slate-500">Fin del ensayo: {f.ensayo.motivoFin}</span>}
          </Caja>
        </Grilla>

        {f.candidatas.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Confirmación</th>
                  <th className="px-3 py-2">Dosis</th>
                  <th className="px-3 py-2">pH</th>
                  <th className="px-3 py-2">AT (g/L)</th>
                  <th className="px-3 py-2">Momento</th>
                  <th className="px-3 py-2">Porción nueva 50 mL</th>
                  <th className="px-3 py-2">Evaluación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {f.candidatas.map((c, k) => (
                  <tr key={c.id} className={sel?.candidataId === c.id ? "bg-emerald-50/60" : ""}>
                    <td className="px-3 py-2 font-bold text-marine">
                      {c.control ? "Control sin ácido" : `Candidata ${f.candidatas.filter((x) => !x.control).indexOf(c) + 1}`}
                      {sel?.candidataId === c.id && <span className="block text-[11px] font-black uppercase text-emerald-800">Seleccionada</span>}
                    </td>
                    <td className="px-3 py-2">{c.control ? "0 g/L" : dosisTexto(c.dosis)}</td>
                    <td className="px-3 py-2 font-bold text-marine">
                      {c.ph}
                      <PhEnsayo f={f} c={c} />
                    </td>
                    <td className="px-3 py-2 font-bold text-marine">{c.at}</td>
                    <td className="px-3 py-2 text-slate-600">{textoHora(c.momento)}</td>
                    <td className="px-3 py-2">{c.control ? "—" : c.porcionNueva ? "Sí" : "No"}</td>
                    <td className="px-3 py-2">
                      <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded border ${TONO[estados[k]]}`}>{NOMBRE_ESTADO_CANDIDATA[estados[k]]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-slate-500">Cumple / No cumple / Pendiente según pH y AT del perfil. La app no elige una candidata por tener el pH más bajo.</p>

        {!bloqueada && !sel && (puedeRegistrar ? <FormularioCandidata f={f} ensayadas={ensayadas} guardarFicha={guardarFicha} /> : <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.candidatasDos)} para registrar confirmaciones.</p>)}

        {sel ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-bold text-marine-light">Selección confirmada</p>
            <Grilla>
              <Caja etiqueta="Dosis seleccionada" tono="ok">
                {formatear(sel.dosisGL, 2, 2)} g/L
              </Caja>
              <Caja etiqueta="Informe del ensayo">{sel.informe}</Caja>
              <Caja etiqueta="Motivo">{sel.motivo}</Caja>
              <Caja etiqueta="Confirmó">
                {sel.firma.nombre} ({sel.firma.rol})<span className="block text-xs font-medium text-slate-500">{textoFechaHora(localDeISO(sel.firma.fecha))}</span>
              </Caja>
            </Grilla>
          </div>
        ) : f.candidatas.some((c) => !c.control) && !algunaCumple ? (
          <Aviso tono="alerta" titulo="Ninguna candidata cumple · Solicitar otra evaluación">
            La orden queda bloqueada. Si cambia el corrector, se revisa el ensayo antes de reutilizar sus resultados.
          </Aviso>
        ) : (
          algunaCumple && !bloqueada && <Seleccion f={f} guardarFicha={guardarFicha} />
        )}
      </div>
    </SectionCard>
  );
}

/** pH que dio el ensayo (pantalla 7) con la misma dosis, para comparar con la confirmación. */
function PhEnsayo({ f, c }: { f: FichaDosificacion; c: CandidataDos }) {
  const d = Number(c.dosis.replace(",", "."));
  const r = lecturaDelEnsayo(f, c.control ? 0 : Number.isFinite(d) ? d : null);
  if (!r) return null;
  const igual = r.ph.replace(",", ".") === c.ph.replace(",", ".");
  return <span className={`block text-[11px] font-medium ${igual ? "text-slate-500" : "text-amber-800"}`}>ensayo: {r.ph}</span>;
}

function FormularioCandidata({ f, ensayadas, guardarFicha }: { f: FichaDosificacion; ensayadas: number[]; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const reloj = useReloj();
  const control = !f.candidatas.some((c) => c.control);
  const opciones = ensayadas;
  const [d, setD] = useState({ dosis: "", ph: "", at: "", momento: "", porcionNueva: false });
  const [error, setError] = useState<string | null>(null);
  const datos: Omit<CandidataDos, "id" | "registro"> = { control, ...d, momento: d.momento || reloj };
  const falta = faltantesCandidata(f, datos);

  function registrar() {
    try {
      if (guardarFicha(agregarCandidata(f, datos, usuarioRegistro(), new Date().toISOString()))) {
        setD({ dosis: "", ph: "", at: "", momento: "", porcionNueva: false });
        setError(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">{control ? "Control sin ácido (dosis 0 g/L)" : "Agregar dosis candidata"}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        {!control && (
          <FormField label="Dosis del ensayo (g/L)" required ayuda="Solo las dosis alcanzadas en el ensayo (pantalla 7), dentro del tope">
            <select aria-label="Dosis candidata" value={d.dosis} onChange={(e) => setD((x) => ({ ...x, dosis: e.target.value }))} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                {opciones.length ? "Elija la dosis…" : "Sin dosis alcanzadas en el ensayo"}
              </option>
              {opciones.map((x) => (
                <option key={x} value={String(x)}>
                  {formatear(x, 2, 2)} g/L
                </option>
              ))}
            </select>
          </FormField>
        )}
        <FormField label="pH" required>
          <NumeroInput value={d.ph} onChange={(v) => setD((x) => ({ ...x, ph: v }))} placeholder="Lectura" />
        </FormField>
        <FormField label="AT" required>
          <NumeroInput unidad="g/L" value={d.at} onChange={(v) => setD((x) => ({ ...x, at: v }))} placeholder="Resultado" />
        </FormField>
        <CampoFechaHora etiqueta="Momento de lectura" requerido valor={d.momento || reloj} onCambiar={(v) => setD((x) => ({ ...x, momento: v }))} ahora={reloj} />
        {!control && (
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
            <input type="checkbox" checked={d.porcionNueva} onChange={(e) => setD((x) => ({ ...x, porcionNueva: e.target.checked }))} className="w-4 h-4 accent-marine" />
            Porción nueva de 50 mL de la misma muestra de trabajo
          </label>
        )}
      </div>
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={registrar} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        {control ? "Registrar control" : "Agregar dosis candidata"}
      </button>
      {error && <Aviso tono="error" titulo={error} />}
      <p className="text-[11px] text-slate-500">Momento sugerido: {textoFechaHora(reloj)}</p>
    </div>
  );
}

function Seleccion({ f, guardarFicha }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const v = f.parametros.perfil?.valores ?? {};
  const cumplen = f.candidatas.filter((c) => !c.control && estadoCandidata(c, v) === "cumple");
  const [candidataId, setCandidataId] = useState("");
  const [informe, setInforme] = useState("");
  const [motivo, setMotivo] = useState("");
  const [firma, setFirma] = useState(SIN_FIRMA);
  const [error, setError] = useState<string | null>(null);

  function confirmar() {
    try {
      guardarFicha(confirmarSeleccion(f, { candidataId, informe, motivo, firma: aFirmaRol(firma) }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo confirmar");
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Confirmar selección (Enología)</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Candidata">
        {cumplen.map((c) => (
          <label key={c.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold ${candidataId === c.id ? "border-marine bg-slate-50 text-marine" : "border-slate-200 text-slate-700"}`}>
            <input type="radio" name="candidata" checked={candidataId === c.id} onChange={() => (setCandidataId(c.id), setFirma(SIN_FIRMA))} className="accent-marine" />
            {dosisTexto(c.dosis)} · pH {c.ph} · AT {c.at}
          </label>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Informe del ensayo" required>
          <StyledInput value={informe} onChange={(e) => (setInforme(e.target.value), setFirma(SIN_FIRMA))} placeholder="Código del informe" />
        </FormField>
        <FormField label="Motivo" required>
          <StyledInput value={motivo} onChange={(e) => (setMotivo(e.target.value), setFirma(SIN_FIRMA))} placeholder="Por qué esta dosis" />
        </FormField>
      </div>
      <CampoFirma tipo="dosSeleccion" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
      <button type="button" disabled={!candidataId || !firma.nombre} onClick={confirmar} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Confirmar selección
      </button>
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}
