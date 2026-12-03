"use client";

import React, { useState } from "react";
import { Scale } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_TOLERANCIA,
  bloqueoPesaje,
  evaluarPesaje,
  faltantesPesaje,
  faltantesPreparacion,
  faltantesRevisionPesaje,
  mostoNecesario,
  pesajeDe,
  pesajeVigente,
  prepararCorrector,
  registrarDensidad,
  registrarPesaje,
  revisarPesaje,
  textoDiferencia,
  textoGramos,
  type EstadoTolerancia,
} from "@/lib/dosificacion/ejecucion";
import { faltantesGrupo, rolPermite } from "@/lib/dosificacion/muestreo";
import { calculoOrden } from "@/lib/dosificacion/reglas";
import { CHECKS_PESAJE, CHECKS_PREPARACION_CORRECTOR } from "@/lib/dosificacion/textos";
import type { FichaDosificacion, PesajeAcido } from "@/lib/dosificacion/tipos";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { CampoFechaHora, Caja, Grilla } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { Casilla, ChecksHechos, quien, useEjecutar } from "./Comunes";
import { GuiaDosificacion } from "./Guia";

type Set = (fn: (x: FichaDosificacion) => FichaDosificacion) => void;
const g = (x: number | null) => (x === null ? "—" : `${formatear(x, 3, 0)} g`);
const kg = (x: number | null) => (x === null ? "—" : `${formatear(x, 3, 3)} kg`);

const TONO_TOLERANCIA: Record<EstadoTolerancia, string> = {
  dentro: "bg-emerald-50 text-emerald-800 border-emerald-200",
  fuera: "bg-red-50 text-red-700 border-red-200",
  sin_tolerancia: "bg-amber-50 text-amber-900 border-amber-200",
  sin_dato: "bg-slate-50 text-slate-600 border-slate-200",
};

export function Pantalla10({ f, set, guardarFicha }: { f: FichaDosificacion; set: Set; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const actuando = useActuando();
  const yo = actuando ? { nombre: actuando.usuario.nombre, rol: actuando.rol, usuarioId: actuando.usuario.id } : { nombre: "", rol: "" as const };
  const puedePesar = !!actuando && rolPermite(yo, ACCIONES.pesajeDos);
  const c = calculoOrden(f);
  const v = f.parametros.perfil?.valores ?? {};
  const pz = pesajeDe(f);
  const vigente = pesajeVigente(f);
  const bloqueo = bloqueoPesaje(f);
  const materiales = faltantesGrupo(f, "pesaje");
  const { error, ejecutar } = useEjecutar(guardarFicha);
  const lista = pz.lista;

  return (
    <SectionCard title="Pesar el ácido y preparar el corrector" subtitle="Pesaje revisado y preparación con mosto del mismo tanque." icon={Scale}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={10} />
        <Grilla>
          <Caja etiqueta="Cantidad autorizada (orden)">
            <span className="text-2xl font-black">{g(c.gramos)}</span> <span className="text-sm font-bold text-marine-light">= {kg(c.kg)}</span>
            <span className="block text-xs font-medium text-slate-500">
              {c.dosisGL !== null ? `${formatear(c.dosisGL, 2, 2)} g/L × ${formatear(c.volumenL, 2, 0)} L` : "—"} · autorizada por {f.orden.autorizacion?.firma.nombre ?? "—"}
            </span>
          </Caja>
          <Caja etiqueta="Producto y lote de la orden">
            {v.corrector || "—"}
            <span className="block text-xs font-medium text-slate-500">Lote {f.orden.loteProducto || "—"}</span>
          </Caja>
          <Caja etiqueta="Tolerancia de pesaje aprobada" tono={v.toleranciaPesaje ? "normal" : "alerta"}>
            {v.toleranciaPesaje ? `± ${v.toleranciaPesaje} g` : "Sin tolerancia en el perfil: el pesaje queda en revisión"}
          </Caja>
        </Grilla>

        {materiales.length > 0 && !lista && (
          <Aviso tono="alerta" titulo="Pesaje, incorporación y mezcla por confirmar (pantalla 2)">
            {materiales.join(" · ")}
          </Aviso>
        )}

        {pz.pesajes.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Pesajes del ácido</p>
            <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
              {pz.pesajes.map((p) => (
                <FilaPesaje key={p.id} f={f} p={p} vigente={p.id === vigente?.id} />
              ))}
            </ul>
          </div>
        )}

        {vigente && evaluarPesaje(f, vigente.gramos).estado === "fuera" && !lista && (
          <Aviso tono="error" titulo="Fuera de la tolerancia: pida revisión">
            Separe el material y aclare antes de preparar (si sobra polvo, retírelo a otro recipiente identificado). Registre un nuevo pesaje; el anterior se conserva. No compense un error después de incorporar.
          </Aviso>
        )}

        {!lista && !bloqueo && (puedePesar ? <FormPesaje f={f} nuevo={!!vigente} onRegistrar={(d) => ejecutar(() => registrarPesaje(f, d, usuarioRegistro(), new Date().toISOString()))} /> : <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.pesajeDos)} para registrar el pesaje.</p>)}
        {!lista && bloqueo && !vigente && <Aviso tono="alerta" titulo={bloqueo} />}

        {vigente && !vigente.revision && evaluarPesaje(f, vigente.gramos).estado === "dentro" && (
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
            <p className="text-sm font-bold text-marine-light">Revisión del pesaje (otra persona: Producción o Calidad)</p>
            <p className="text-sm text-slate-700">El revisor confirma lectura ({textoGramos(vigente.gramos)}), unidad y tolerancia de Parámetros de Dosificación.</p>
            {(() => {
              const falta = actuando ? faltantesRevisionPesaje(f, yo) : ["Elija un usuario de demostración"];
              return (
                <>
                  {falta.length > 0 && <p className="text-xs font-bold text-amber-900">{falta[0]}</p>}
                  <button type="button" disabled={falta.length > 0} onClick={() => ejecutar(() => revisarPesaje(f, usuarioRegistro(), new Date().toISOString()))} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                    Pesaje revisado
                  </button>
                </>
              );
            })()}
          </div>
        )}

        {vigente?.revision && <Preparacion f={f} set={set} puede={puedePesar} onLista={() => ejecutar(() => prepararCorrector(f, usuarioRegistro(), new Date().toISOString()))} onDensidad={(x) => ejecutar(() => registrarDensidad(f, x, usuarioRegistro(), new Date().toISOString()))} />}

        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

function FilaPesaje({ f, p, vigente }: { f: FichaDosificacion; p: PesajeAcido; vigente: boolean }) {
  const e = evaluarPesaje(f, p.gramos);
  return (
    <li className={`px-3 py-2 text-sm flex flex-wrap items-center gap-x-3 gap-y-1 ${vigente ? "" : "text-slate-400"}`}>
      <span className="font-black text-marine">{textoGramos(p.gramos)}</span>
      <span className="text-slate-600">Diferencia {textoDiferencia(e.diferenciaG)}</span>
      <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded border ${TONO_TOLERANCIA[e.estado]}`}>{NOMBRE_TOLERANCIA[e.estado]}</span>
      <span className="text-slate-600">{p.balanza}</span>
      <span className="text-xs text-slate-500">Pesó {quien(p.por, undefined, p.hora)}</span>
      {p.revision ? <span className="basis-full text-xs font-bold text-emerald-700">Pesaje revisado por {quien(p.revision.por, p.revision.fecha)}</span> : vigente ? null : <span className="basis-full text-xs">Pesaje anterior (se conserva)</span>}
    </li>
  );
}

function FormPesaje({ f, nuevo, onRegistrar }: { f: FichaDosificacion; nuevo: boolean; onRegistrar: (d: { gramos: string; balanza: string; checks: Record<string, boolean>; hora: string }) => boolean }) {
  const reloj = useReloj();
  const [d, setD] = useState({ gramos: "", balanza: "", checks: {} as Record<string, boolean>, hora: "" });
  const datos = { ...d, hora: d.hora || reloj };
  const falta = faltantesPesaje(f, datos);
  const e = evaluarPesaje(f, d.gramos);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">{nuevo ? "Registrar nuevo pesaje" : "Registrar pesaje"} (operario o Producción)</p>
      <div className="flex flex-col gap-2">
        {CHECKS_PESAJE.map((c) => (
          <Casilla key={c.id} texto={c.texto} marcado={!!d.checks[c.id]} onCambiar={() => setD((x) => ({ ...x, checks: { ...x.checks, [c.id]: !x.checks[c.id] } }))} />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Peso real del ácido" required>
          <NumeroInput aria-label="Peso real del ácido" unidad="g" value={d.gramos} onChange={(v) => setD((x) => ({ ...x, gramos: v }))} placeholder="g" />
        </FormField>
        <FormField label="Balanza" required>
          <StyledInput aria-label="Balanza" value={d.balanza} onChange={(x) => { const t = x.target.value; setD((y) => ({ ...y, balanza: t })); }} placeholder="Código de la balanza" />
        </FormField>
        <CampoFechaHora etiqueta="Hora del pesaje" requerido valor={d.hora || reloj} onCambiar={(v) => setD((x) => ({ ...x, hora: v }))} ahora={reloj} />
        <Caja etiqueta="Diferencia con lo autorizado" tono={e.estado === "dentro" ? "ok" : e.estado === "sin_dato" ? "normal" : "alerta"}>
          {textoDiferencia(e.diferenciaG)}
          <span className="block text-xs font-medium opacity-80">{e.estado === "sin_dato" ? "Ingrese el peso real" : `${NOMBRE_TOLERANCIA[e.estado]}${e.toleranciaG !== null ? ` (± ${formatear(e.toleranciaG, 3, 0)} g)` : ""}`}</span>
        </Caja>
      </div>
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={() => onRegistrar(datos) && setD({ gramos: "", balanza: "", checks: {}, hora: "" })} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar pesaje
      </button>
    </div>
  );
}

function Preparacion({ f, set, puede, onLista, onDensidad }: { f: FichaDosificacion; set: Set; puede: boolean; onLista: () => void; onDensidad: (x: string) => boolean }) {
  const actuando = useActuando();
  const puedeDensidad = !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.densidadDos);
  const pz = pesajeDe(f);
  const m = mostoNecesario(f);
  const v = f.parametros.perfil?.valores ?? {};
  const lista = pz.lista;
  const [verLitros, setVerLitros] = useState(false);
  const [densidad, setDensidad] = useState("");
  const falta = faltantesPreparacion(f);
  const setP = (c: Partial<typeof pz>) => set((x) => ({ ...x, pesaje: { ...pesajeDe(x), ...c } }));
  const editable = puede && !lista;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-black text-marine">Preparar el ácido para el tanque</p>
      <Grilla>
        <Caja etiqueta="Mosto necesario para preparar">
          {m.kg !== null ? (
            <>
              <span className="text-2xl font-black">{kg(m.kg)}</span>
              <span className="block text-xs font-medium text-slate-500">
                {kg(m.acidoKg)} de ácido real revisado × 10 kg/kg (relación por peso; ficha y orden lo autorizan)
              </span>
            </>
          ) : (
            <>
              La ficha o la orden no autorizan 10 kg/kg: aplique la receta real
              <span className="block text-xs font-medium text-slate-500">{v.receta || "Receta por definir"}</span>
            </>
          )}
        </Caja>
        <Caja etiqueta="Receta y criterio de disolución">{v.receta || "Por definir"}</Caja>
      </Grilla>
      {m.kg !== null && (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => setVerLitros((x) => !x)} className="self-start text-sm font-bold text-marine hover:underline">
            {verLitros ? "Ocultar litros" : "Ver en litros"}
          </button>
          {verLitros && (
            <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 text-sm">
              {m.litros !== null ? (
                <p className="text-marine font-bold">
                  {kg(m.kg)} ÷ {pz.densidad!.valor} kg/L = {formatear(m.litros, 3, 2)} L
                  <span className="block text-xs font-medium text-slate-500">Densidad medida por {quien(pz.densidad!.por, pz.densidad!.fecha)}</span>
                </p>
              ) : (
                <p className="text-slate-600">Sin densidad medida: se mantiene en kg (no se igualan kg a litros).</p>
              )}
              {!lista &&
                (puedeDensidad ? (
                  <div className="flex flex-wrap items-end gap-2">
                    <FormField label="Densidad medida del mosto">
                      <NumeroInput aria-label="Densidad medida" unidad="kg/L" value={densidad} onChange={setDensidad} placeholder="kg/L" />
                    </FormField>
                    <button type="button" disabled={!densidad} onClick={() => onDensidad(densidad) && setDensidad("")} className="px-4 py-2.5 rounded-lg border border-marine/30 bg-white text-sm font-bold text-marine disabled:opacity-50">
                      Registrar densidad
                    </button>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.densidadDos)} para registrar la densidad.</p>
                ))}
            </div>
          )}
        </div>
      )}

      {lista ? (
        <div className="flex flex-col gap-3">
          <Grilla>
            <Caja etiqueta="Peso real de mosto">{pz.mostoKg} kg</Caja>
            <Caja etiqueta="Recipiente">{pz.recipiente}</Caja>
          </Grilla>
          <ChecksHechos lista={CHECKS_PREPARACION_CORRECTOR} checks={pz.checks} />
          <Aviso tono="ok" titulo={`Preparación lista · ${quien(lista.por, lista.fecha)}`}>
            Continúe con la incorporación (pantalla 11). No se incorpora la solución acuosa ni las pruebas de laboratorio.
          </Aviso>
        </div>
      ) : (
        <fieldset disabled={!editable} className="flex flex-col gap-3 disabled:opacity-80">
          {!puede && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.pesajeDos)} para registrar la preparación.</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <FormField label="Peso real de mosto" required>
              <NumeroInput aria-label="Peso real de mosto" unidad="kg" value={pz.mostoKg} onChange={(x) => setP({ mostoKg: x })} placeholder="kg" />
            </FormField>
            <FormField label="Código del recipiente" required>
              <StyledInput aria-label="Código del recipiente" value={pz.recipiente} onChange={(e) => setP({ recipiente: e.target.value })} placeholder="Recipiente rotulado" />
            </FormField>
          </div>
          <div className="flex flex-col gap-2">
            {CHECKS_PREPARACION_CORRECTOR.map((c) => (
              <Casilla key={c.id} texto={c.texto} marcado={!!pz.checks[c.id]} onCambiar={() => setP({ checks: { ...pz.checks, [c.id]: !pz.checks[c.id] } })} />
            ))}
          </div>
          {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
          <button type="button" disabled={falta.length > 0} onClick={onLista} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
            Preparación lista
          </button>
        </fieldset>
      )}
    </div>
  );
}
