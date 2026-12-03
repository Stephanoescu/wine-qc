"use client";

import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  MEZCLA_SIN_DEFINIR,
  cicloActual,
  ciclos,
  definicionMezcla,
  duracionCiclo,
  faltantesFinMezcla,
  faltantesInicioMezcla,
  finalizarMezcla,
  horaControlPosterior,
  iniciarMezcla,
  instruirMezclaAdicional,
  mezclaCompleta,
  type DatosFinMezcla,
} from "@/lib/dosificacion/ejecucion";
import { rolPermite } from "@/lib/dosificacion/muestreo";
import { NOTA_MEZCLA } from "@/lib/dosificacion/textos";
import type { CicloMezcla, FichaDosificacion } from "@/lib/dosificacion/tipos";
import { aMinutos, textoFechaHora } from "@/lib/maceracion/tiempo";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { useReloj } from "@/lib/use-reloj";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { CampoFechaHora, Caja, Grilla } from "@/components/operacion/Datos";
import { Aviso, FormField, SectionCard, SiNo, StyledInput } from "@/components/recepcion/WizardUI";
import { quien, registrarIncidenciaDos, useEjecutar } from "./Comunes";
import { GuiaDosificacion } from "./Guia";

export function Pantalla12({ f, guardarFicha, onIr }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean; onIr?: (n: number) => void }) {
  const actuando = useActuando();
  const puede = !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.mezclaDos);
  const m = definicionMezcla(f);
  const v = f.parametros.perfil?.valores ?? {};
  const l = ciclos(f);
  const c = cicloActual(f);
  const { error, setError, ejecutar } = useEjecutar(guardarFicha);
  const ahora = () => new Date().toISOString();
  const sinDefinir = !m.ciclo || m.tiempoMin === null;
  const puedeIniciar = !c || (!!c.fin && !!c.falla && !!c.instruccion);
  const hora = horaControlPosterior(f);

  return (
    <SectionCard title="Ejecutar la mezcla aprobada" subtitle="Equipo, ciclo y ajustes de Parámetros de Dosificación." icon={RefreshCw}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={12} />
        <Grilla>
          <Caja etiqueta="Equipo, ciclo y ajustes (orden)" tono={m.ciclo ? "normal" : "alerta"}>
            {m.ciclo || "Mezcla pendiente de definición"}
          </Caja>
          <Caja etiqueta="Tiempo establecido" tono={m.tiempoMin !== null ? "normal" : "alerta"}>
            {m.tiempoMin !== null ? `${m.tiempoMin} min` : "Por definir"}
            <span className="block text-xs font-medium text-slate-500">Validado para el tanque y la matriz</span>
          </Caja>
          <Caja etiqueta="Control posterior" span>
            {v.controlPosterior || "Por definir"}
            <span className="block text-xs font-medium text-slate-500">{m.esperaMin !== null ? `${m.esperaMin} min después del fin de la mezcla` : "Espera por definir en el perfil"}</span>
          </Caja>
        </Grilla>
        {sinDefinir && <Aviso tono="error" titulo={MEZCLA_SIN_DEFINIR} />}

        {l.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Ciclos de mezcla</p>
            <ul className="flex flex-col gap-2">
              {l.map((x, k) => (
                <FilaCiclo key={x.id} c={x} n={k + 1} tiempoMin={m.tiempoMin} />
              ))}
            </ul>
          </div>
        )}

        {!sinDefinir && puedeIniciar && !mezclaCompleta(f) && (puede ? <Inicio f={f} adicional={!!c} onIniciar={(d) => ejecutar(() => iniciarMezcla(f, d, usuarioRegistro(), ahora()))} /> : <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.mezclaDos)} para registrar la mezcla.</p>)}

        {c && !c.fin &&
          (puede ? (
            <Fin
              f={f}
              c={c}
              tiempoMin={m.tiempoMin}
              onFin={(d) => {
                if (faltantesFinMezcla(f, d).length) return false;
                try {
                  const inc = d.falla
                    ? registrarIncidenciaDos(f, 12, { tipo: "Mezcla", hecho: d.descripcionFalla, accionInmediata: "Mezcla detenida con el mando previsto; contenido pendiente de mezcla y evaluación. Se informa a Producción y Enología." }, usuarioRegistro()).id
                    : "";
                  return ejecutar(() => finalizarMezcla(f, d, inc, usuarioRegistro(), ahora()));
                } catch (e) {
                  setError(e instanceof Error ? e.message : "No se pudo registrar el fin de la mezcla");
                  return false;
                }
              }}
            />
          ) : (
            <p className="text-xs font-bold text-amber-900">Ciclo en curso: {motivoSinRol(ACCIONES.mezclaDos)} para registrar el fin.</p>
          ))}

        {c?.fin && c.falla && !c.instruccion && (
          <div className="flex flex-col gap-3">
            <Aviso tono="error" titulo="Mezcla con falla: contenido pendiente de evaluación">
              La mezcla adicional requiere una instrucción definida por Enología. No se da por homogéneo ni conforme.
            </Aviso>
            <Instruccion onInstruir={(texto, firma) => ejecutar(() => instruirMezclaAdicional(f, texto, firma))} />
          </div>
        )}

        {mezclaCompleta(f) && (
          <div className="flex flex-col gap-3">
            <Aviso tono="ok" titulo={hora ? `Mezcla registrada · muestras posteriores a las ${textoFechaHora(hora)}` : "Mezcla registrada · momento del control según el perfil"}>
              {NOTA_MEZCLA}
            </Aviso>
            {onIr && (
              <button type="button" onClick={() => onIr(13)} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold">
                Ir al control posterior
              </button>
            )}
          </div>
        )}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

function FilaCiclo({ c, n, tiempoMin }: { c: CicloMezcla; n: number; tiempoMin: number | null }) {
  const dur = duracionCiclo(c);
  const codigo = c.incidenciaId ? getIncidencias().find((x) => x.id === c.incidenciaId)?.codigo : null;
  return (
    <li className={`rounded-xl border px-3 py-2 text-sm flex flex-col gap-1 ${c.falla ? "border-red-200 bg-red-50/40" : "border-slate-200"}`}>
      <p className="font-bold text-marine">
        Ciclo {n} · {c.equipo} · {textoFechaHora(c.inicio.hora)} → {c.fin ? textoFechaHora(c.fin.hora) : "en curso"}
      </p>
      {c.fin && (
        <p className="text-slate-700">
          Duración real {dur} min{tiempoMin !== null ? ` · establecido ${tiempoMin} min` : ""}
          {dur !== null && tiempoMin !== null && dur < tiempoMin ? <strong className="text-amber-800"> · menor que lo establecido</strong> : ""}
          {" · "}
          {c.ajustesReales ? `Ajustes reales: ${c.ajustesReales}` : "Ajustes establecidos"}
        </p>
      )}
      {c.falla && (
        <p className="text-xs font-bold text-red-700">
          Falla o desviación: {c.descripcionFalla}
          {codigo ? ` · ${codigo}` : ""}
        </p>
      )}
      {c.instruccion && <p className="text-xs font-bold text-emerald-800">Instrucción de Enología: {c.instruccion.texto} · {c.instruccion.firma.nombre}</p>}
      <p className="text-xs text-slate-500">
        Inicio: {quien(c.inicio.por)}
        {c.fin ? ` · fin: ${quien(c.fin.por)}` : ""}
      </p>
    </li>
  );
}

function Inicio({ f, adicional, onIniciar }: { f: FichaDosificacion; adicional: boolean; onIniciar: (d: { equipo: string; hora: string }) => boolean }) {
  const reloj = useReloj();
  const [d, setD] = useState({ equipo: "", hora: "" });
  const datos = { ...d, hora: d.hora || reloj };
  const falta = faltantesInicioMezcla(f, datos);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">{adicional ? "Ciclo de mezcla adicional (instruido por Enología)" : "Registrar la mezcla (Producción)"}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Equipo" required>
          <StyledInput aria-label="Equipo de mezcla" value={d.equipo} onChange={(e) => { const t = e.target.value; setD((x) => ({ ...x, equipo: t })); }} placeholder="Equipo apto para el mosto y sus sólidos" />
        </FormField>
        <CampoFechaHora etiqueta="Hora de inicio" requerido valor={d.hora || reloj} onCambiar={(v) => setD((x) => ({ ...x, hora: v }))} ahora={reloj} />
      </div>
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={() => onIniciar(datos) && setD({ equipo: "", hora: "" })} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar inicio de mezcla
      </button>
    </div>
  );
}

function Fin({ f, c, tiempoMin, onFin }: { f: FichaDosificacion; c: CicloMezcla; tiempoMin: number | null; onFin: (d: DatosFinMezcla) => boolean }) {
  const reloj = useReloj();
  const [d, setD] = useState<DatosFinMezcla>({ hora: "", falla: null, ajustesReales: "", descripcionFalla: "" });
  const datos = { ...d, hora: d.hora || reloj };
  const falta = faltantesFinMezcla(f, datos);
  const a = aMinutos(c.inicio.hora);
  const b = aMinutos(datos.hora);
  const dur = a !== null && b !== null ? b - a : null;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Ciclo en curso desde {textoFechaHora(c.inicio.hora)} · {c.equipo}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <CampoFechaHora etiqueta="Hora de fin" requerido valor={d.hora || reloj} onCambiar={(v) => setD((x) => ({ ...x, hora: v }))} ahora={reloj} />
        <Caja etiqueta="Duración real" tono={dur !== null && tiempoMin !== null && dur < tiempoMin ? "alerta" : "normal"}>
          {dur !== null && dur >= 0 ? `${dur} min` : "—"}
          <span className="block text-xs font-medium opacity-80">{tiempoMin !== null ? `Establecido: ${tiempoMin} min` : "Sin tiempo establecido"}</span>
        </Caja>
        <FormField label="Ajustes reales (si difieren de los establecidos)">
          <StyledInput aria-label="Ajustes reales" value={d.ajustesReales} onChange={(e) => { const t = e.target.value; setD((x) => ({ ...x, ajustesReales: t })); }} placeholder="Vacío = los establecidos" />
        </FormField>
      </div>
      <SiNo pregunta="¿Hubo falla o desviación?" value={d.falla} onChange={(x) => setD((y) => ({ ...y, falla: x }))} />
      {d.falla && (
        <FormField label="Describa la falla o desviación" required>
          <StyledInput aria-label="Falla o desviación" value={d.descripcionFalla} onChange={(e) => { const t = e.target.value; setD((x) => ({ ...x, descripcionFalla: t })); }} placeholder="Se abre una incidencia de Mezcla" />
        </FormField>
      )}
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={() => onFin(datos)} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar fin de mezcla
      </button>
    </div>
  );
}

function Instruccion({ onInstruir }: { onInstruir: (texto: string, firma: ReturnType<typeof aFirmaRol>) => boolean }) {
  const [texto, setTexto] = useState("");
  const [firma, setFirma] = useState(SIN_FIRMA);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Instrucción de mezcla adicional (Enología)</p>
      <FormField label="Instrucción definida" required>
        <StyledInput aria-label="Instrucción de mezcla" value={texto} onChange={(e) => (setTexto(e.target.value), setFirma(SIN_FIRMA))} placeholder="Equipo, ciclo y tiempo de la mezcla adicional" />
      </FormField>
      <CampoFirma tipo="dosInstruccionMezcla" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
      <button type="button" disabled={!texto.trim() || !firma.nombre} onClick={() => onInstruir(texto, aFirmaRol(firma))} className="self-end px-6 py-3 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-200">
        Registrar instrucción
      </button>
    </div>
  );
}
