"use client";

import React, { useState } from "react";
import { FlaskConical } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { muestrasValidas } from "@/lib/dosificacion/muestreo";
import { agregarAnalisis, analisisVigentes, faltantesAnalisis, faltantesAnalisisFila, homogeneidad, muestraTrabajo } from "@/lib/dosificacion/reglas";
import type { AnalisisDos, FichaDosificacion, PuntoAnalisis } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { formatear } from "@/lib/recepcion/validacion";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { GuiaDosificacion } from "./Guia";

const PUNTOS: PuntoAnalisis[] = ["Válvula", "SUP", "MED", "INF", "Trabajo"];
const NOMBRE_HOMOGENEIDAD = {
  no_aplica: "No aplica (un solo punto)",
  homogeneo: "Homogéneo",
  no_homogeneo: "No homogéneo · Pendiente de evaluación",
  sin_criterio: "Sin criterio en el perfil (no se declara Homogéneo)",
  incompleto: "Pendiente: hay resultados por confirmar",
} as const;

export function Pantalla4({ f, guardarFicha, bloqueada }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean; bloqueada: boolean }) {
  const actuando = useActuando();
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.analisisDos);
  const vigentes = new Set(analisisVigentes(f).map((a) => a.id));
  const h = homogeneidad(f);
  const trabajo = muestraTrabajo(f);
  const faltan = faltantesAnalisis(f);
  const v = f.parametros.perfil?.valores ?? {};

  return (
    <SectionCard title="Registrar los análisis actuales" subtitle="pH y AT del contenido actual, por muestra y punto." icon={FlaskConical}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={4} />
        <p className="text-sm text-slate-600">No se completan resultados con cero ni se copian los de Recepción. Cada resultado se conserva; una confirmación es una fila nueva.</p>

        {f.analisis.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Muestra / punto</th>
                  <th className="px-3 py-2">pH</th>
                  <th className="px-3 py-2">AT (g/L tartárico)</th>
                  <th className="px-3 py-2">°C</th>
                  <th className="px-3 py-2">Método / punto final</th>
                  <th className="px-3 py-2">Informe</th>
                  <th className="px-3 py-2">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {f.analisis.map((a) => (
                  <FilaAnalisis key={a.id} a={a} vigente={vigentes.has(a.id)} />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Grilla>
          <Caja etiqueta="Homogeneidad entre puntos" tono={h.estado === "homogeneo" ? "ok" : h.estado === "no_aplica" ? "normal" : "alerta"}>
            {NOMBRE_HOMOGENEIDAD[h.estado]}
            {h.difPh !== null && (
              <span className="block text-xs font-medium opacity-80">
                Diferencia pH {formatear(h.difPh, 2, 2)} (máx. {v.homogeneidadPh || "—"}) · AT {formatear(h.difAt, 2, 1)} g/L (máx. {v.homogeneidadAt || "—"})
              </span>
            )}
          </Caja>
          <Caja etiqueta="Muestra de trabajo" tono={trabajo ? "normal" : "alerta"}>
            {trabajo ? `${trabajo.muestra} · pH ${trabajo.ph} · AT ${trabajo.at} g/L` : "Sin definir"}
          </Caja>
        </Grilla>

        {!bloqueada &&
          (permitido ? <FormularioAnalisis f={f} guardarFicha={guardarFicha} /> : <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.analisisDos)} para registrar análisis.</p>)}

        {faltan.length > 0 ? (
          <Aviso tono="alerta" titulo="Antes de la evaluación de Enología">
            <ul className="list-disc pl-5">
              {faltan.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Aviso>
        ) : (
          <Aviso tono="ok" titulo="Análisis válidos y muestra de trabajo definida: listo para la evaluación de Enología." />
        )}
      </div>
    </SectionCard>
  );
}

export function FilaAnalisis({ a, vigente }: { a: AnalisisDos; vigente: boolean }) {
  return (
    <tr className={vigente ? "" : "text-slate-400 line-through decoration-slate-300"}>
      <td className="px-3 py-2">
        <span className="font-mono font-bold">{a.muestra}</span> · {a.punto}
        {a.repiteDe && <span className="block text-[11px] text-slate-500 no-underline">Repetición</span>}
      </td>
      <td className="px-3 py-2 font-bold text-marine">{a.ph}</td>
      <td className="px-3 py-2 font-bold text-marine">{a.at}</td>
      <td className="px-3 py-2">{a.temperatura}</td>
      <td className="px-3 py-2 text-slate-600">
        {a.metodo}
        <span className="block text-[11px]">{a.puntoFinal}</span>
      </td>
      <td className="px-3 py-2 text-slate-600">
        {a.informe}
        <span className="block text-[11px]">
          {a.registro.por.nombre} · {textoFechaHora(localDeISO(a.registro.fecha))}
        </span>
      </td>
      <td className="px-3 py-2">
        <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded border ${a.resultado === "valido" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-900 border-amber-200"}`}>
          {a.resultado === "valido" ? "Válido" : "Requiere confirmación"}
        </span>
        {!vigente && <span className="block text-[11px]">Reemplazado (se conserva)</span>}
      </td>
    </tr>
  );
}

const VACIO = { muestra: "", punto: "Trabajo" as PuntoAnalisis, ph: "", at: "", temperatura: "", metodo: "", puntoFinal: "", informe: "", resultado: "valido" as const, repiteDe: "" };

export function FormularioAnalisis({ f, guardarFicha, puntos = PUNTOS, posterior = false }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean; puntos?: PuntoAnalisis[]; posterior?: boolean }) {
  const metodoPerfil = f.parametros.perfil?.valores.metodoAT ?? "";
  const VACIO_F = { ...VACIO, punto: puntos[0] ?? VACIO.punto, metodo: metodoPerfil };
  const [d, setD] = useState<Omit<AnalisisDos, "id" | "registro" | "resultado" | "repiteDe"> & { resultado: AnalisisDos["resultado"]; repiteDe: string }>(VACIO_F);
  const [error, setError] = useState<string | null>(null);
  const set = (c: Partial<typeof d>) => setD((x) => ({ ...x, ...c }));
  const falta = faltantesAnalisisFila(d);
  const validas = muestrasValidas(f);
  const muestras = validas.map((m) => m.codigo);
  const aRepetir = analisisVigentes(f);

  function registrar() {
    try {
      const x = agregarAnalisis(f, { ...d, ...(d.repiteDe ? { repiteDe: d.repiteDe } : { repiteDe: undefined }) }, usuarioRegistro(), new Date().toISOString());
      if (guardarFicha(x)) {
        setD(VACIO_F);
        setError(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">{posterior ? "Registrar resultado posterior (Laboratorio, mismos métodos)" : "Registrar resultado (Laboratorio)"}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Muestra" required>
          <div className="flex flex-col gap-1">
            <StyledInput
              list={posterior ? "muestras-dos-post" : "muestras-dos"}
              aria-label="Muestra"
              value={d.muestra}
              onChange={(e) => {
                const t = e.target.value;
                const m = validas.find((x) => x.codigo === t);
                set(m ? { muestra: t, punto: m.punto } : { muestra: t });
              }}
              placeholder="Código de muestra"
            />
            <span className="text-xs font-medium text-slate-500">
              {muestras.length ? `Recibidas válidas: ${muestras.join(", ")}${posterior ? "" : "; la muestra de trabajo usa su propio código"}` : posterior ? "Sin muestras posteriores válidas recibidas" : "Sin muestras válidas recibidas (pantalla 3)"}
            </span>
            <datalist id={posterior ? "muestras-dos-post" : "muestras-dos"}>
              {muestras.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </FormField>
        <FormField label="Punto" required>
          <select aria-label="Punto" value={d.punto} onChange={(e) => set({ punto: e.target.value as PuntoAnalisis })} className={`${inputBaseClasses} py-2!`}>
            {puntos.map((p) => (
              <option key={p} value={p}>
                {p === "Trabajo" ? "Muestra de trabajo" : p}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="pH" required>
          <NumeroInput value={d.ph} onChange={(v) => set({ ph: v })} placeholder="Lectura" />
        </FormField>
        <FormField label="AT en g/L como ácido tartárico" required>
          <NumeroInput unidad="g/L" value={d.at} onChange={(v) => set({ at: v })} placeholder="Resultado" />
        </FormField>
        <FormField label="Temperatura" required>
          <NumeroInput unidad="°C" value={d.temperatura} onChange={(v) => set({ temperatura: v })} placeholder="°C" />
        </FormField>
        <FormField label="Método" required>
          <StyledInput value={d.metodo} onChange={(e) => set({ metodo: e.target.value })} placeholder="Método aprobado" />
        </FormField>
        <FormField label="Punto final de AT" required>
          <StyledInput value={d.puntoFinal} onChange={(e) => set({ puntoFinal: e.target.value })} placeholder="Ej.: pH de punto final" />
        </FormField>
        <FormField label="Identificación del informe" required>
          <StyledInput value={d.informe} onChange={(e) => set({ informe: e.target.value })} placeholder="Código del informe" />
        </FormField>
        <FormField label="Resultado" required>
          <div className="flex gap-2">
            {(["valido", "confirmar"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => set({ resultado: r })}
                className={`flex-1 px-3 py-2 rounded-lg border-2 text-sm font-bold ${d.resultado === r ? (r === "valido" ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-amber-400 bg-amber-50 text-amber-900") : "border-slate-200 text-slate-600"}`}
              >
                {r === "valido" ? "Resultado válido" : "Requiere confirmación"}
              </button>
            ))}
          </div>
        </FormField>
        {aRepetir.length > 0 && (
          <FormField label="¿Es la repetición de otro resultado?">
            <select aria-label="Repetición de" value={d.repiteDe} onChange={(e) => set({ repiteDe: e.target.value })} className={`${inputBaseClasses} py-2!`}>
              <option value="">No</option>
              {aRepetir.map((a) => (
                <option key={a.id} value={a.id}>
                  Registrar repetición de {a.muestra} · {a.punto} (pH {a.ph})
                </option>
              ))}
            </select>
          </FormField>
        )}
      </div>
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={registrar} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar resultado
      </button>
      {error && <Aviso tono="error" titulo={error} />}
    </div>
  );
}
