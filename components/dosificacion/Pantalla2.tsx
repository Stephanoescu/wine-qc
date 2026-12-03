"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, Circle, PackageSearch, XCircle } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { aplicaGrupo, faltantesGrupo, faltantesPantalla2, grupoCerrado, itemsDeGrupo, marcarItem, rolPermite, type AplicaGrupo } from "@/lib/dosificacion/muestreo";
import { GRUPOS_PREPARACION, ITEMS_PREPARACION, type ConfirmaPreparacion, type GrupoPreparacion } from "@/lib/dosificacion/textos";
import type { FichaDosificacion, ItemPreparacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { localDeISO } from "@/components/operacion/Datos";
import { Aviso, SectionCard, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { GuiaDosificacion } from "./Guia";

const QUIEN: Record<ConfirmaPreparacion, string> = { puestoDos: "Producción", materialesDos: "Operario/a o Producción", instrumentosDos: "Laboratorio" };
const GRUPOS: GrupoPreparacion[] = ["puesto", "muestreo", "ensayo", "pesaje"];

function Estado({ aplica, faltan, total }: { aplica: AplicaGrupo; faltan: number; total: number }) {
  const [cls, txt] =
    aplica === "no_aplica"
      ? ["bg-slate-100 text-slate-600 border-slate-200", "No aplica"]
      : aplica === "en_espera"
        ? ["bg-slate-100 text-slate-600 border-slate-200", "En espera"]
        : faltan === 0
          ? ["bg-emerald-50 text-emerald-800 border-emerald-200", "Completo"]
          : aplica === "posterior"
            ? ["bg-slate-50 text-slate-600 border-slate-200", `${total - faltan} / ${total} · se exige antes del pesaje`]
            : ["bg-amber-50 text-amber-900 border-amber-200", `Pendiente ${total - faltan} / ${total}`];
  return <span className={`shrink-0 text-[11px] font-black uppercase px-2 py-0.5 rounded border ${cls}`}>{txt}</span>;
}

export function Pantalla2({ f, guardarFicha }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const [error, setError] = useState<string | null>(null);
  const faltan = faltantesPantalla2(f);
  const conFalta = ITEMS_PREPARACION.filter((i) => f.preparacion.items[i.id]?.estado === "falta");

  function marcar(id: string, estado: ItemPreparacion["estado"] | null, comentario = ""): boolean {
    try {
      const ok = guardarFicha(marcarItem(f, id, { estado, comentario }, usuarioRegistro(), new Date().toISOString()));
      if (ok) setError(null);
      return ok;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
      return false;
    }
  }

  return (
    <SectionCard title="Instrumentos, equipos y materiales" subtitle="Comprobar lo necesario para cada fase y la condición del puesto." icon={PackageSearch}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={2} />
        <p className="text-sm text-slate-600">Se muestra lo aplicable según la ruta y la fase. Cada confirmación queda con quién la hizo y cuándo; los instrumentos y materiales de laboratorio los confirma Laboratorio.</p>
        {error && <Aviso tono="error" titulo={error} />}

        {GRUPOS.map((g) => {
          const aplica = aplicaGrupo(f, g);
          const items = itemsDeGrupo(g);
          const pendientes = faltantesGrupo(f, g).length;
          const cerrado = grupoCerrado(f, g);
          return (
            <section key={g} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4" aria-label={GRUPOS_PREPARACION[g].titulo}>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-marine">{GRUPOS_PREPARACION[g].titulo}</p>
                  <p className="text-xs font-medium text-slate-500">
                    {aplica === "no_aplica" ? "La ruta decidida por Enología no incluye esta fase." : GRUPOS_PREPARACION[g].cuando}
                    {cerrado && aplica !== "no_aplica" ? ` · ${cerrado}` : ""}
                  </p>
                </div>
                <Estado aplica={aplica} faltan={pendientes} total={items.length} />
              </div>
              {aplica !== "no_aplica" && (
                <ul className="flex flex-col divide-y divide-slate-100">
                  {items.map((i) => (
                    <FilaItem key={i.id} item={i} registro={f.preparacion.items[i.id]} editable={(aplica === "si" || aplica === "posterior") && !cerrado} onMarcar={marcar} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        {conFalta.length > 0 && (
          <Aviso tono="alerta" titulo="Falta un elemento: esa actividad queda pendiente">
            {conFalta.map((i) => `${i.texto}: ${f.preparacion.items[i.id].comentario}`).join(" · ")}. Si falta un instrumento o el acceso no es seguro, suspenda esa actividad e informe a Producción y Calidad (puede usar «Registrar incidencia»).
          </Aviso>
        )}
        {faltan.length === 0 ? (
          <Aviso tono="ok" titulo="Puesto y materiales del muestreo confirmados: continúe con la toma de muestras." />
        ) : (
          <p className="text-xs font-medium text-slate-500">Para continuar al muestreo se exigen la condición del puesto y el grupo «Muestreo y análisis».</p>
        )}
      </div>
    </SectionCard>
  );
}

function FilaItem({
  item,
  registro,
  editable,
  onMarcar,
}: {
  item: (typeof ITEMS_PREPARACION)[number];
  registro: ItemPreparacion | undefined;
  editable: boolean;
  onMarcar: (id: string, estado: ItemPreparacion["estado"] | null, comentario?: string) => boolean;
}) {
  const actuando = useActuando();
  const permitido = !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES[item.confirma]);
  const [verCondicion, setVerCondicion] = useState(false);
  const [falta, setFalta] = useState(false);
  const [comentario, setComentario] = useState("");
  const estado = registro?.estado ?? null;

  return (
    <li className="py-2.5 flex flex-col gap-2">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span className="mt-0.5 shrink-0">
          {estado === "ok" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : estado === "falta" ? <XCircle className="w-5 h-5 text-amber-600" /> : <Circle className="w-5 h-5 text-slate-300" />}
        </span>
        <div className="flex-1 min-w-[12rem]">
          <p className="text-sm font-bold text-marine">{item.texto}</p>
          <p className="text-[11px] font-medium text-slate-500">Confirma: {QUIEN[item.confirma]}</p>
          {registro && (
            <p className={`text-xs font-medium ${estado === "falta" ? "text-amber-900" : "text-slate-600"}`}>
              {estado === "falta" ? `Falta: ${registro.comentario}` : "Disponible y en condición"} · {registro.por.nombre} ({registro.por.rol}) · {textoFechaHora(localDeISO(registro.fecha))}
            </p>
          )}
          {registro?.faltaAnterior && (
            <p className="text-[11px] text-slate-500">
              Antes faltaba: {registro.faltaAnterior.comentario} ({registro.faltaAnterior.por.nombre}, {textoFechaHora(localDeISO(registro.faltaAnterior.fecha))})
            </p>
          )}
          <button type="button" aria-expanded={verCondicion} onClick={() => setVerCondicion((x) => !x)} className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:underline">
            Ver condición requerida
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${verCondicion ? "rotate-180" : ""}`} />
          </button>
          {verCondicion && <p className="mt-1 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 leading-relaxed">{item.condicion}</p>}
        </div>
        {editable &&
          (permitido ? (
            <div role="radiogroup" aria-label={item.texto} className="flex gap-2 w-full sm:w-auto">
              <button
                type="button"
                role="radio"
                aria-checked={estado === "ok"}
                onClick={() => (estado === "ok" ? onMarcar(item.id, null) : (onMarcar(item.id, "ok"), setFalta(false)))}
                className={`flex-1 sm:flex-none px-3 py-2 rounded-lg border text-sm font-bold ${estado === "ok" ? "bg-emerald-100 border-emerald-300 text-emerald-800" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"}`}
              >
                Disponible
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={estado === "falta" || falta}
                onClick={() => (setFalta(true), setComentario(registro?.estado === "falta" ? registro.comentario : ""))}
                className={`flex-1 sm:flex-none px-3 py-2 rounded-lg border text-sm font-bold ${estado === "falta" || falta ? "bg-amber-100 border-amber-300 text-amber-900" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"}`}
              >
                Falta
              </button>
            </div>
          ) : (
            <p className="text-[11px] font-bold text-amber-900 w-full sm:w-auto sm:max-w-[11rem]">{motivoSinRol(ACCIONES[item.confirma])}</p>
          ))}
      </div>
      {editable && permitido && falta && (
        <div className="flex flex-col sm:flex-row gap-2 sm:pl-8">
          <input aria-label={`Elemento faltante: ${item.texto}`} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="¿Qué falta o qué no está en condición?" className={`${inputBaseClasses} py-2!`} />
          <div className="flex gap-2 shrink-0">
            <button type="button" disabled={!comentario.trim()} onClick={() => onMarcar(item.id, "falta", comentario) && setFalta(false)} className="px-4 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
              Guardar faltante
            </button>
            <button type="button" onClick={() => setFalta(false)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-600">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
