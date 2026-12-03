"use client";

import React, { useState } from "react";
import { BadgeCheck, Wrench } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { equipoDe, puedeOperar, respuestaActual, respuestasDe, responderMontaje } from "@/lib/trasiego/preparacion";
import { faltantesValidacion, validarPreparacion } from "@/lib/trasiego/reglas";
import { AVISO_AIREACION, NOMBRE_ENTRADA, NOTA_TRA_4, PREGUNTAS_MONTAJE } from "@/lib/trasiego/textos";
import type { ClaveMontaje, FichaTrasiego } from "@/lib/trasiego/tipos";
import { Caja, Grilla } from "@/components/operacion/Datos";
import { Aviso, FormField, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { GuiaTra, SiNoTexto, codigoEquipo, contextoValidacion, quienCuando } from "./Comunes";

type Set = (fn: (f: FichaTrasiego) => FichaTrasiego) => void;

export function Pantalla4Tra({ f, set, guardarFicha, onIr }: { f: FichaTrasiego; set: Set; guardarFicha: (x: FichaTrasiego) => boolean; onIr: (n: number) => void }) {
  const actuando = useActuando();
  const permitido = !!actuando && puedeOperar({ rol: actuando.rol });
  const soloLectura = !!f.validacion;
  const [error, setError] = useState<string | null>(null);
  const m = f.montaje;
  const manguera = equipoDe(f, "manguera");
  const bomba = equipoDe(f, "bomba");
  const faltan = soloLectura ? [] : faltantesValidacion(f, contextoValidacion(f));
  const aireacion = respuestaActual(f, "sinAireacion")?.valor === false;

  function ejecutar(fn: () => FichaTrasiego): boolean {
    try {
      const ok = guardarFicha(fn());
      if (ok) setError(null);
      return ok;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
      return false;
    }
  }

  return (
    <SectionCard title="Montaje y preparación" subtitle="Confirmar que la línea está instalada sin caída libre del vino." icon={Wrench}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={4} />
        {!soloLectura && !permitido && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.operarTrasiego)} para registrar el montaje.</p>}
        <Grilla>
          <Caja etiqueta="ID de manguera" tono={manguera ? "normal" : "alerta"}>
            {manguera ? codigoEquipo(manguera) : "Sin elegir"}
            <span className="block text-xs font-medium text-slate-500">La de la limpieza (pantalla 03)</span>
          </Caja>
          <Caja etiqueta="ID de bomba" tono={bomba ? "normal" : "alerta"}>
            {bomba ? codigoEquipo(bomba) : "Sin elegir"}
            <span className="block text-xs font-medium text-slate-500">La de la limpieza (pantalla 03)</span>
          </Caja>
          {soloLectura ? (
            <>
              <Caja etiqueta="Tipo de entrada">{m.entrada ? NOMBRE_ENTRADA[m.entrada] : "—"}</Caja>
              <Caja etiqueta="Instrucción de bomba">{m.instruccionBomba || "—"}</Caja>
            </>
          ) : (
            <>
              <FormField label="Tipo de entrada" required>
                <select
                  aria-label="Tipo de entrada"
                  value={m.entrada}
                  disabled={!permitido}
                  onChange={(e) => set((x) => ({ ...x, montaje: { ...x.montaje, entrada: e.target.value as FichaTrasiego["montaje"]["entrada"] } }))}
                  className={`${inputBaseClasses} py-2!`}
                >
                  <option value="" disabled>
                    Elija la entrada…
                  </option>
                  <option value="inferior">{NOMBRE_ENTRADA.inferior}</option>
                  <option value="superior">{NOMBRE_ENTRADA.superior}</option>
                </select>
              </FormField>
              <FormField label="Instrucción de bomba" required ayuda="Referencia de arranque y parada">
                <StyledInput
                  aria-label="Instrucción de bomba"
                  value={m.instruccionBomba}
                  disabled={!permitido}
                  onChange={(e) => {
                    const t = e.target.value;
                    set((x) => ({ ...x, montaje: { ...x.montaje, instruccionBomba: t } }));
                  }}
                  placeholder="Ej. IT-BOM-01"
                />
              </FormField>
            </>
          )}
        </Grilla>
        {!soloLectura && (!manguera || !bomba) && (
          <button type="button" onClick={() => onIr(3)} className="self-start text-sm font-bold text-marine underline underline-offset-2">
            Elegir la manguera y la bomba en la pantalla 03
          </button>
        )}

        {PREGUNTAS_MONTAJE.map((g) => (
          <div key={g.grupo} className="flex flex-col gap-2">
            <p className="text-sm font-black text-marine">
              {g.grupo}
              {g.grupo === "Manguera" && manguera ? ` ${codigoEquipo(manguera)}` : g.grupo === "Bomba" && bomba ? ` ${codigoEquipo(bomba)}` : ""}
            </p>
            {g.preguntas.map((p) => (
              <PreguntaMontaje key={p.clave} f={f} clave={p.clave} texto={p.texto} editable={!soloLectura && permitido} ejecutar={ejecutar} />
            ))}
          </div>
        ))}
        {aireacion && <Aviso tono="error" titulo={AVISO_AIREACION} />}

        {error && <Aviso tono="error" titulo={error} />}
        {soloLectura ? (
          <Aviso tono="ok" titulo="Preparación validada">
            <span className="inline-flex items-center gap-1">
              <BadgeCheck className="w-4 h-4" /> {quienCuando(f.validacion!)}. Las pantallas 01 a 04 quedan de solo lectura.
            </span>
          </Aviso>
        ) : (
          <>
            {faltan.length > 0 ? (
              <Aviso tono="alerta" titulo={`Faltan ${faltan.length} requisito(s) de las pantallas 01 a 04`}>
                <ul className="list-disc pl-5">
                  {faltan.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </Aviso>
            ) : (
              <Aviso tono="ok" titulo="Preparación completa: puede validarla." />
            )}
            <p className="text-xs text-slate-500">{NOTA_TRA_4} No se incluye gas ni la opción por gravedad.</p>
            <button
              type="button"
              disabled={faltan.length > 0 || !permitido}
              title={!permitido ? motivoSinRol(ACCIONES.operarTrasiego) : faltan[0]}
              onClick={() => ejecutar(() => validarPreparacion(f, contextoValidacion(f), usuarioRegistro(), new Date().toISOString()))}
              className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              Validar preparación
            </button>
          </>
        )}
      </div>
    </SectionCard>
  );
}

function PreguntaMontaje({ f, clave, texto, editable, ejecutar }: { f: FichaTrasiego; clave: ClaveMontaje; texto: string; editable: boolean; ejecutar: (fn: () => FichaTrasiego) => boolean }) {
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [correccion, setCorreccion] = useState("");
  const historial = respuestasDe(f, clave);
  const actual = historial[historial.length - 1] ?? null;

  function responder(v: boolean) {
    if (actual?.valor === v) return;
    if (actual?.valor === false && v) {
      setCorrigiendo(true);
      return;
    }
    ejecutar(() => responderMontaje(f, clave, v, "", usuarioRegistro(), new Date().toISOString()));
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 px-3 py-2">
      {editable ? (
        <SiNo pregunta={texto} value={actual ? actual.valor : null} siEsBueno onChange={responder} />
      ) : (
        <p className="text-sm font-bold text-marine-light">
          {texto}: <SiNoTexto v={actual ? actual.valor : null} />
        </p>
      )}
      {historial.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-[11px] text-slate-500">
          {historial.map((r, k) => (
            <li key={k}>
              {r.valor ? "Sí" : "No"}
              {r.correccion ? ` · corrección: ${r.correccion}` : ""} · {quienCuando(r)}
            </li>
          ))}
        </ul>
      )}
      {editable && corrigiendo && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-2">
          <FormField label="Corrección realizada" required>
            <StyledInput aria-label={`Corrección ${texto}`} value={correccion} onChange={(e) => setCorreccion(e.target.value)} placeholder="Qué se corrigió (el No original se conserva)" />
          </FormField>
          <button
            type="button"
            disabled={!correccion.trim()}
            onClick={() => {
              if (ejecutar(() => responderMontaje(f, clave, true, correccion, usuarioRegistro(), new Date().toISOString()))) {
                setCorrigiendo(false);
                setCorreccion("");
              }
            }}
            className="px-4 py-2.5 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
          >
            Registrar nueva verificación
          </button>
        </div>
      )}
    </div>
  );
}
