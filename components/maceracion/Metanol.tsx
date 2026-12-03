"use client";
// ============================================================
// Pantalla 07 · seguimiento del metanol. Estado analítico independiente
// del cierre operativo: muestra de vino terminado antes del envasado,
// resultado en mg/L del informe (vacío si está pendiente) y evaluación
// frente a la especificación que registra Calidad en cada registro.
// ============================================================
import React, { useState } from "react";
import { FlaskConical } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { getMaceraciones } from "@/lib/maceracion/almacen";
import { REFERENCIA_METANOL, agregarMetanol, evaluarMetanol, faltantesMetanol, muestrasDe, siguienteIdMuestra, ultimoMetanol, type DatosMetanol } from "@/lib/maceracion/metanol";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { ETAPA_MUESTREO_METANOL, NOMBRE_ESTADO_METANOL, VOLUMEN_MUESTRA_METANOL_ML, type EstadoMetanol, type Maceracion, type RegistroMetanol } from "@/lib/maceracion/tipos";
import { useReloj } from "@/lib/use-reloj";
import { Aviso, FormField, NumeroInput, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { Caja, CampoFechaHora, Grilla, localDeISO } from "./Comunes";

const TONO_EVAL = { pendiente: "normal", observado: "alerta", sin_especificacion: "normal", dentro: "ok", fuera: "error" } as const;

function vacio(m: Maceracion, nombre: string): DatosMetanol {
  const u = ultimoMetanol(m);
  return {
    estado: "pendiente",
    idMuestra: "",
    volumenMl: VOLUMEN_MUESTRA_METANOL_ML,
    tomaConfirmada: false,
    muestreo: { punto: "", fecha: "", muestreador: nombre, etiqueta: "", entrega: "", receptor: "" },
    resultadoMgL: "",
    informe: "",
    metodo: "",
    laboratorio: "",
    fechaAnalisis: "",
    observacion: "",
    especificacion: u?.especificacion ?? "",
  };
}

/** Datos de la muestra existente, para actualizar su estado o resultado. */
function deMuestra(r: RegistroMetanol): DatosMetanol {
  const { id: _id, registro: _r, ...d } = r;
  void _id;
  void _r;
  return { ...d, muestreo: { ...d.muestreo } };
}

/** «Pendiente · sin valor» / «312 mg/L» */
export const textoResultadoMetanol = (r: RegistroMetanol | null) => (r?.resultadoMgL ? `${r.resultadoMgL.replace(".", ",")} mg/L` : "Pendiente · sin valor");

export function SeguimientoMetanol({ m, guardarFicha }: { m: Maceracion; guardarFicha: (x: Maceracion) => boolean }) {
  const actuando = useActuando();
  const reloj = useReloj();
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.metanolMac);
  const esCalidad = !!actuando && puede(actuando.usuario.roles, ACCIONES.especificacionMetanol);
  const ultimo = ultimoMetanol(m);
  const ev = evaluarMetanol(ultimo);
  const muestras = muestrasDe(m);
  const [abierto, setAbierto] = useState(false);
  const [d, setD] = useState<DatosMetanol | null>(null);
  const [muestra, setMuestra] = useState("");
  const [error, setError] = useState<string | null>(null);
  const terminado = !!m.separacion.registro;

  function abrir() {
    const x = vacio(m, actuando?.usuario.nombre ?? "");
    setD({ ...x, idMuestra: siguienteIdMuestra(getMaceraciones()) });
    setMuestra("");
    setError(null);
    setAbierto(true);
  }

  function elegirMuestra(id: string) {
    setMuestra(id);
    const e = muestras.find((x) => x.idMuestra === id);
    if (e) setD({ ...deMuestra(e.ultimo), especificacion: d?.especificacion ?? e.ultimo.especificacion });
    else setD({ ...vacio(m, actuando?.usuario.nombre ?? ""), idMuestra: siguienteIdMuestra(getMaceraciones()) });
  }

  const datos: DatosMetanol | null = d ? { ...d, muestreo: { ...d.muestreo, fecha: d.muestreo.fecha || reloj } } : null;
  const faltan = datos ? faltantesMetanol(m, datos, getMaceraciones(), reloj) : [];
  const setM = (c: Partial<DatosMetanol>) => setD((x) => (x ? { ...x, ...c } : x));
  const setS = (c: Partial<DatosMetanol["muestreo"]>) => setD((x) => (x ? { ...x, muestreo: { ...x.muestreo, ...c } } : x));

  function guardar() {
    if (!datos) return;
    try {
      if (guardarFicha(agregarMetanol(m, datos, getMaceraciones(), usuarioRegistro(), new Date().toISOString(), reloj))) {
        setAbierto(false);
        setD(null);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-bold text-marine-light inline-flex items-center gap-2">
        <FlaskConical className="w-4 h-4" /> Seguimiento del metanol (estado analítico independiente)
      </p>
      <Grilla>
        <Caja etiqueta="Estado del metanol" tono={ultimo?.estado === "observado" ? "alerta" : "normal"}>
          {ultimo ? NOMBRE_ESTADO_METANOL[ultimo.estado] : "Pendiente"}
          <span className="block text-xs font-medium text-slate-500">Muestra: {ETAPA_MUESTREO_METANOL.toLowerCase()}</span>
        </Caja>
        <Caja etiqueta="ID de muestra">{ultimo?.idMuestra || "—"}</Caja>
        <Caja etiqueta="Resultado (mg/L)">{textoResultadoMetanol(ultimo)}</Caja>
        <Caja etiqueta="Especificación y evaluación" tono={TONO_EVAL[ev.tipo]}>
          {ultimo?.especificacion ? `Máx. ${ultimo.especificacion.replace(".", ",")} mg/L` : "Especificación vigente sin definir"}
          <span className="block text-xs font-medium opacity-80">{ev.texto}</span>
        </Caja>
      </Grilla>
      {ev.tipo === "fuera" && <Aviso tono="error" titulo="Fuera de especificación → revisión/retención">Informe a Calidad y Enología; la disposición del producto se decide en la evaluación.</Aviso>}
      <p className="text-xs text-slate-500">{REFERENCIA_METANOL} El resultado nunca se calcula desde el tiempo de maceración.</p>

      {m.metanol.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Muestra</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2">Resultado</th>
                <th className="px-3 py-2">Muestreo</th>
                <th className="px-3 py-2">Informe</th>
                <th className="px-3 py-2">Registrado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {m.metanol.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-bold text-marine whitespace-nowrap">
                    {r.idMuestra} · {r.volumenMl} mL
                  </td>
                  <td className="px-3 py-2">{NOMBRE_ESTADO_METANOL[r.estado]}{r.observacion ? ` · ${r.observacion}` : ""}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{textoResultadoMetanol(r)}</td>
                  <td className="px-3 py-2">
                    {r.muestreo.punto} · {textoFechaHora(r.muestreo.fecha)} · {r.muestreo.muestreador} · etiqueta {r.muestreo.etiqueta}
                    {r.muestreo.entrega ? ` · entrega ${r.muestreo.entrega} → ${r.muestreo.receptor}` : ""}
                  </td>
                  <td className="px-3 py-2">{r.informe ? `${r.informe} · ${r.metodo} · ${r.laboratorio} · ${r.fechaAnalisis}` : "—"}</td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                    {r.registro.por.nombre} · {textoFechaHora(localDeISO(r.registro.fecha))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {m.metanol.length > 1 && <p className="text-xs text-slate-500">Los registros anteriores y las repeticiones se conservan; el último es el estado vigente.</p>}

      {!abierto ? (
        <button
          type="button"
          disabled={!permitido || !terminado}
          title={!permitido ? motivoSinRol(ACCIONES.metanolMac) : !terminado ? "Primero registre el fin físico (pantalla 06)" : undefined}
          onClick={abrir}
          className="self-start px-4 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine disabled:opacity-40"
        >
          Registrar seguimiento del metanol
        </button>
      ) : (
        datos && (
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
            {muestras.length > 0 && (
              <FormField label="Muestra">
                <select aria-label="Muestra" value={muestra} onChange={(e) => elegirMuestra(e.target.value)} className={`${inputBaseClasses} py-2!`}>
                  <option value="">Nueva muestra</option>
                  {muestras.map((x) => (
                    <option key={x.idMuestra} value={x.idMuestra}>
                      Actualizar {x.idMuestra} ({NOMBRE_ESTADO_METANOL[x.ultimo.estado]})
                    </option>
                  ))}
                </select>
              </FormField>
            )}
            <Grilla>
              <FormField label="ID de muestra" required ayuda="Código único; no se repite entre fichas">
                <StyledInput aria-label="ID de muestra" value={datos.idMuestra} disabled={!!muestra} onChange={(e) => setM({ idMuestra: e.target.value })} />
              </FormField>
              <FormField label="Estado" required>
                <select aria-label="Estado del metanol" value={datos.estado} onChange={(e) => setM({ estado: e.target.value as EstadoMetanol })} className={`${inputBaseClasses} py-2!`}>
                  {(Object.keys(NOMBRE_ESTADO_METANOL) as EstadoMetanol[]).map((s) => (
                    <option key={s} value={s}>
                      {NOMBRE_ESTADO_METANOL[s]}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Volumen real de muestra (mL)" required ayuda={`Referencia de la guía: ${VOLUMEN_MUESTRA_METANOL_ML} mL`}>
                <NumeroInput aria-label="Volumen real de muestra (mL)" unidad="mL" value={datos.volumenMl} onChange={(v) => setM({ volumenMl: v })} />
              </FormField>
              <FormField label="Tanque o punto de muestreo" required>
                <StyledInput aria-label="Tanque o punto de muestreo" value={datos.muestreo.punto} onChange={(e) => setS({ punto: e.target.value })} placeholder="Tanque del vino terminado" />
              </FormField>
              <CampoFechaHora etiqueta="Fecha y hora del muestreo" requerido valor={datos.muestreo.fecha} onCambiar={(v) => setS({ fecha: v })} ahora={reloj} />
              <FormField label="Muestreador" required>
                <StyledInput aria-label="Muestreador" value={datos.muestreo.muestreador} onChange={(e) => setS({ muestreador: e.target.value })} />
              </FormField>
              <FormField label="Etiqueta de la muestra" required>
                <StyledInput aria-label="Etiqueta de la muestra" value={datos.muestreo.etiqueta} onChange={(e) => setS({ etiqueta: e.target.value })} placeholder="Texto o código de la etiqueta" />
              </FormField>
              <FormField label="Entrega al laboratorio / recibe" required={datos.estado !== "pendiente"}>
                <div className="flex flex-col gap-2">
                  <StyledInput aria-label="Entrega al laboratorio" value={datos.muestreo.entrega} onChange={(e) => setS({ entrega: e.target.value })} placeholder="Fecha, hora y quién entrega" />
                  <StyledInput aria-label="Quién recibe en el laboratorio" value={datos.muestreo.receptor} onChange={(e) => setS({ receptor: e.target.value })} placeholder="Quién recibe" />
                </div>
              </FormField>
              <FormField label="Resultado (mg/L)" ayuda="Vacío si está pendiente (no cero)">
                <NumeroInput aria-label="Resultado (mg/L)" unidad="mg/L" value={datos.resultadoMgL} onChange={(v) => setM({ resultadoMgL: v })} placeholder="Sin valor" />
              </FormField>
              <FormField label="Especificación vigente de Calidad (máx., mg/L)" ayuda={esCalidad ? "La registra Calidad" : "Solo Calidad la modifica"}>
                <NumeroInput aria-label="Especificación (mg/L)" unidad="mg/L" value={datos.especificacion} disabled={!esCalidad} onChange={(v) => setM({ especificacion: v })} placeholder="Sin definir" />
              </FormField>
              <FormField label="Informe">
                <StyledInput aria-label="Informe" value={datos.informe} onChange={(e) => setM({ informe: e.target.value })} placeholder="Código del informe" />
              </FormField>
              <FormField label="Método y laboratorio">
                <div className="flex flex-col gap-2">
                  <StyledInput aria-label="Método" value={datos.metodo} onChange={(e) => setM({ metodo: e.target.value })} placeholder="Método" />
                  <StyledInput aria-label="Laboratorio" value={datos.laboratorio} onChange={(e) => setM({ laboratorio: e.target.value })} placeholder="Laboratorio" />
                </div>
              </FormField>
              <FormField label="Fecha de análisis">
                <StyledInput aria-label="Fecha de análisis" type="date" value={datos.fechaAnalisis} onChange={(e) => setM({ fechaAnalisis: e.target.value })} />
              </FormField>
              {datos.estado === "observado" && (
                <FormField label="Observación" required>
                  <StyledInput aria-label="Observación" value={datos.observacion} onChange={(e) => setM({ observacion: e.target.value })} placeholder="Qué se observa del resultado" />
                </FormField>
              )}
            </Grilla>
            <label className="flex items-start gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" checked={datos.tomaConfirmada} onChange={(e) => setM({ tomaConfirmada: e.target.checked })} className="mt-1 w-4 h-4 accent-marine" />
              Confirmo la toma real de la muestra y su etiqueta
            </label>
            {faltan.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {faltan.join(" · ")}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAbierto(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-600">
                Cancelar
              </button>
              <button type="button" disabled={faltan.length > 0 || !permitido} onClick={guardar} className="px-6 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                Guardar seguimiento
              </button>
            </div>
            {error && <Aviso tono="error" titulo={error} />}
          </div>
        )
      )}
      {!permitido && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.metanolMac)} para registrar el metanol.</p>}
    </div>
  );
}
