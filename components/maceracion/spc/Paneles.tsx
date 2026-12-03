"use client";
// ============================================================
// Piezas de la vista SPC: diálogo con motivo, registro de señal,
// importación de CSV con vista previa y lista de señales.
// Los diálogos se montan en document.body (el encabezado fijo usa
// backdrop-blur y recortaría un fixed anidado).
// ============================================================
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { getMaceraciones } from "@/lib/maceracion/almacen";
import {
  MARCA_DEMO_SPC,
  cerrarSenal,
  confirmarImportacion,
  existentesSPC,
  faltantesSenal,
  getHistoricos,
  getImportaciones,
  getSenales,
  guardarImportacion,
  guardarPorId,
  previsualizarImportacion,
  reemplazarSenales,
  registrarSenal,
  textoAvisoSenales,
  type DatosSenal,
  type FilaLeida,
  type PuntoSPC,
  type RevisionSenal,
  type SenalARevisar,
  type SenalDetectada,
  type SenalSPC,
  type SerieSPC,
  type VistaPreviaImportacion,
} from "@/lib/maceracion/spc";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { formatear } from "@/lib/recepcion/validacion";
import { Aviso, FormField, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { localDeISO } from "@/components/operacion/Datos";

function Marco({ titulo, onCerrar, children, ancho = "sm:max-w-lg" }: { titulo: string; onCerrar: () => void; children: React.ReactNode; ancho?: string }) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-marine-dark/50 backdrop-blur-sm sm:p-4 print:hidden" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()} className={`w-full ${ancho} max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl`}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50">
          <h2 className="text-base font-black text-marine">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="p-1 rounded-lg text-slate-500 hover:bg-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

const BOTON_PRINCIPAL = "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500";
const BOTON_SECUNDARIO = "inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine";

/** Diálogo con un texto obligatorio (motivo, verificación…). */
export function DialogoTexto({ titulo, descripcion, etiqueta, confirmar, onConfirmar, onCancelar }: { titulo: string; descripcion: string; etiqueta: string; confirmar: string; onConfirmar: (texto: string) => void; onCancelar: () => void }) {
  const [texto, setTexto] = useState("");
  return (
    <Marco titulo={titulo} onCerrar={onCancelar}>
      <p className="text-sm text-slate-600">{descripcion}</p>
      <FormField label={etiqueta} required>
        <textarea aria-label={etiqueta} value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} className={inputBaseClasses} autoFocus />
      </FormField>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button type="button" disabled={!texto.trim()} onClick={() => onConfirmar(texto.trim())} className={BOTON_PRINCIPAL}>
          {confirmar}
        </button>
      </div>
    </Marco>
  );
}

// ─────────────────────────────────────────
// Recalcular con motivo (y decisión sobre cada señal incluida)
// ─────────────────────────────────────────
type Revision = Pick<RevisionSenal, "clave" | "decision" | "texto">;

export function DialogoRecalcular({ numero, pendientes, onConfirmar, onCancelar }: { numero: number; pendientes: SenalARevisar[]; onConfirmar: (motivo: string, revision: Revision[]) => void; onCancelar: () => void }) {
  const [motivo, setMotivo] = useState("");
  const [rev, setRev] = useState<Record<string, { decision: Revision["decision"] | null; texto: string }>>({});
  const de = (c: string) => rev[c] ?? { decision: null, texto: "" };
  const poner = (c: string, cambio: Partial<{ decision: Revision["decision"]; texto: string }>) => setRev({ ...rev, [c]: { ...de(c), ...cambio } });
  const faltan = [
    ...(motivo.trim() ? [] : ["el motivo del recálculo"]),
    ...pendientes.filter((s) => !de(s.clave).decision || !de(s.clave).texto.trim()).map((s) => `la decisión sobre ${s.codigo}`),
  ];
  return (
    <Marco titulo={`Recalcular límites (hay versión ${numero})`} onCerrar={onCancelar}>
      <p className="text-sm text-slate-600">La versión anterior se conserva. Indique por qué se recalcula; no se recalcula para ocultar señales.</p>
      <FormField label="Motivo del recálculo" required>
        <textarea aria-label="Motivo del recálculo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} className={inputBaseClasses} autoFocus />
      </FormField>
      {pendientes.length > 0 && (
        <>
          <Aviso tono="alerta" titulo={textoAvisoSenales(pendientes.length)}>
            Para cada una: exclúyala con su causa asignable o manténgala con una justificación escrita. La elección queda guardada en la versión.
          </Aviso>
          {pendientes.map((s) => {
            const r = de(s.clave);
            return (
              <fieldset key={s.clave} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3">
                <legend className="px-1 text-sm font-bold text-marine">
                  <span className="text-red-700">Señal</span> · {s.codigo}
                </legend>
                <p className="text-xs tabular-nums text-slate-600">{s.detalle}</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Decisión sobre ${s.codigo}`}>
                  {(
                    [
                      ["excluir", "Excluir (causa asignable)"],
                      ["mantener", "Mantener (justificación)"],
                    ] as const
                  ).map(([k, t]) => (
                    <button key={k} type="button" role="radio" aria-checked={r.decision === k} onClick={() => poner(s.clave, { decision: k })} className={`px-3 py-2 rounded-lg border text-sm font-bold ${r.decision === k ? "border-marine bg-marine text-white" : "border-slate-300 bg-white text-marine"}`}>
                      {t}
                    </button>
                  ))}
                </div>
                {r.decision && (
                  <FormField label={r.decision === "excluir" ? `Causa asignable de ${s.codigo}` : `Justificación para mantener ${s.codigo}`} required>
                    <textarea aria-label={r.decision === "excluir" ? `Causa asignable de ${s.codigo}` : `Justificación para mantener ${s.codigo}`} value={r.texto} onChange={(e) => poner(s.clave, { texto: e.target.value })} rows={2} className={inputBaseClasses} />
                  </FormField>
                )}
              </fieldset>
            );
          })}
        </>
      )}
      {faltan.length > 0 && <p className="text-xs font-bold text-amber-900">Falta: {faltan.join(" · ")}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={faltan.length > 0}
          onClick={() => onConfirmar(motivo.trim(), pendientes.map((s) => ({ clave: s.clave, decision: de(s.clave).decision!, texto: de(s.clave).texto.trim() })))}
          className={BOTON_PRINCIPAL}
        >
          Guardar nueva versión
        </button>
      </div>
    </Marco>
  );
}

// ─────────────────────────────────────────
// Registrar señal
// ─────────────────────────────────────────
interface Opcion {
  valor: string;
  texto: string;
  base: Pick<SenalSPC, "serie" | "clave" | "codigo" | "carta" | "valor" | "limite" | "versionId">;
  demo: boolean;
}

export function DialogoSenal({ serie, puntos, detectadas, versionId, onCancelar, onHecho }: { serie: SerieSPC; puntos: PuntoSPC[]; detectadas: SenalDetectada[]; versionId: string; onCancelar: () => void; onHecho: (texto: string) => void }) {
  const demoDe = (clave: string) => !!puntos.find((p) => p.fila.clave === clave)?.fila.demo;
  const opciones: Opcion[] = [
    ...detectadas.map((s) => ({
      valor: `d|${s.clave}|${s.carta}`,
      texto: `${s.codigo} · carta ${s.carta} · ${formatear(s.valor, 2, 0)} fuera de ${s.limite} (detectada)`,
      base: { serie, clave: s.clave, codigo: s.codigo, carta: s.carta, valor: s.valor, limite: s.limite, versionId },
      demo: demoDe(s.clave),
    })),
    ...puntos
      .filter((p) => p.incluido)
      .map((p) => ({
        valor: `p|${p.fila.clave}`,
        texto: `${p.fila.codigo} · carta I · ${formatear(p.x!, 2, 0)} (elegido por Calidad)`,
        base: { serie, clave: p.fila.clave, codigo: p.fila.codigo, carta: "I" as const, valor: p.x, limite: "" as const, versionId },
        demo: p.fila.demo,
      })),
  ];
  const [elegida, setElegida] = useState(opciones[0]?.valor ?? "");
  const [d, setD] = useState<DatosSenal>({ investigacion: "", accion: "", responsable: "", verificacion: "", estado: "abierta" });
  const [error, setError] = useState<string | null>(null);
  const op = opciones.find((o) => o.valor === elegida);
  const faltan = [...(op ? [] : ["Elija el punto"]), ...faltantesSenal(d)];
  const campo = (k: "investigacion" | "accion" | "responsable" | "verificacion", etiqueta: string, filas = 2) => (
    <FormField label={etiqueta} required={k !== "verificacion" || d.estado === "cerrada"}>
      <textarea aria-label={etiqueta} rows={filas} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} className={inputBaseClasses} />
    </FormField>
  );

  function guardar() {
    if (!op) return;
    try {
      const s = registrarSenal(op.base, d, usuarioRegistro(), new Date().toISOString(), op.demo);
      const g = guardarPorId(getSenales(), [s], reemplazarSenales);
      if (!g.ok) return setError(g.error);
      onHecho(`Señal registrada en ${s.codigo} (${s.estado === "cerrada" ? "cerrada" : "abierta"}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
    }
  }

  return (
    <Marco titulo="Registrar señal" onCerrar={onCancelar}>
      {detectadas.length === 0 && <Aviso tono="info" titulo="No hay señales detectadas con los límites mostrados; puede registrar una sobre un lote elegido." />}
      <FormField label="Punto">
        <select aria-label="Punto" value={elegida} onChange={(e) => setElegida(e.target.value)} className={`${inputBaseClasses} py-2!`}>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </FormField>
      {campo("investigacion", "Investigación (qué se revisó)", 3)}
      {campo("accion", "Acción")}
      {campo("responsable", "Responsable", 1)}
      <FormField label="Estado">
        <select aria-label="Estado" value={d.estado} onChange={(e) => setD({ ...d, estado: e.target.value as DatosSenal["estado"] })} className={`${inputBaseClasses} py-2!`}>
          <option value="abierta">Abierta (pendiente de verificación)</option>
          <option value="cerrada">Cerrada (acción verificada)</option>
        </select>
      </FormField>
      {campo("verificacion", "Verificación")}
      {error && <Aviso tono="error" titulo={error} />}
      {faltan.length > 0 && <p className="text-xs font-bold text-amber-900">Falta: {faltan.join(" · ")}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button type="button" disabled={faltan.length > 0} onClick={guardar} className={BOTON_PRINCIPAL}>
          Registrar señal
        </button>
      </div>
    </Marco>
  );
}

// ─────────────────────────────────────────
// Lista de señales (detectadas y registradas)
// ─────────────────────────────────────────
export function ListaSenales({ detectadas, registradas, calidad, onCambio, onError }: { detectadas: SenalDetectada[]; registradas: SenalSPC[]; calidad: boolean; onCambio: (texto: string) => void; onError: (texto: string) => void }) {
  const [cerrando, setCerrando] = useState<SenalSPC | null>(null);
  const orden = [...registradas].sort((a, b) => b.fecha.localeCompare(a.fecha));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-marine-light">Detectadas con los límites mostrados</p>
        {detectadas.length === 0 ? (
          <p className="text-sm text-slate-500">Ningún punto fuera de LSC o LIC. Esto no demuestra conformidad.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {detectadas.map((s) => (
              <li key={`${s.clave}|${s.carta}`} className="text-sm">
                <span className="font-bold text-red-700">Señal</span> · {s.codigo} · carta {s.carta} · {formatear(s.valor, 2, 0)} fuera de {s.limite}
                {registradas.some((r) => r.clave === s.clave && r.carta === s.carta) && <span className="ml-1 text-xs font-bold text-slate-500">(registrada)</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-marine-light">Registradas</p>
        {orden.length === 0 ? (
          <p className="text-sm text-slate-500">Sin señales registradas.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
            {orden.map((s) => (
              <li key={s.id} className="px-3 py-2 text-sm flex flex-col gap-0.5">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-bold text-marine">{s.codigo}</span>
                  <span className="text-slate-600">
                    carta {s.carta}
                    {s.valor !== null ? ` · ${formatear(s.valor, 2, 0)}` : ""}
                    {s.limite ? ` fuera de ${s.limite}` : ""}
                  </span>
                  <span className={`text-xs font-black ${s.estado === "cerrada" ? "text-emerald-700" : "text-amber-800"}`}>{s.estado === "cerrada" ? "Cerrada" : "Abierta"}</span>
                  {s.demo && <span className="text-[10px] font-black text-fuchsia-800">{MARCA_DEMO_SPC}</span>}
                </p>
                <p className="text-xs text-slate-600">
                  Investigación: {s.investigacion} · Acción: {s.accion} · Responsable: {s.responsable}
                  {s.verificacion ? ` · Verificación: ${s.verificacion}` : ""}
                </p>
                <p className="text-xs text-slate-500">
                  {s.por.nombre} · {textoFechaHora(localDeISO(s.fecha))}
                  {s.cierre ? ` · cerrada por ${s.cierre.por.nombre} el ${textoFechaHora(localDeISO(s.cierre.fecha))}` : ""}
                </p>
                {s.estado === "abierta" && calidad && (
                  <button type="button" onClick={() => setCerrando(s)} className="self-start text-xs font-bold text-marine hover:underline">
                    Cerrar con verificación
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {cerrando && (
        <DialogoTexto
          titulo={`Cerrar la señal de ${cerrando.codigo}`}
          descripcion="Registre cómo se verificó que la acción fue eficaz."
          etiqueta="Verificación"
          confirmar="Cerrar señal"
          onCancelar={() => setCerrando(null)}
          onConfirmar={(v) => {
            try {
              const g = guardarPorId(getSenales(), [cerrarSenal(cerrando, v, usuarioRegistro(), new Date().toISOString())], reemplazarSenales);
              setCerrando(null);
              if (g.ok) onCambio(`Señal de ${cerrando.codigo} cerrada.`);
              else onError(g.error);
            } catch (e) {
              setCerrando(null);
              onError(e instanceof Error ? e.message : "No se pudo cerrar");
            }
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────
// Importar CSV externo (vista previa antes de confirmar)
// ─────────────────────────────────────────
const NOMBRE_ESTADO_FILA: Record<FilaLeida["estado"], string> = {
  valida: "Entra",
  sin_duracion: "Entra sin duración",
  duplicada: "Duplicada (no entra)",
  omitida: "Omitida (no entra)",
  error: "Error (no entra)",
};

export function ImportarCSV({ onCancelar, onHecho }: { onCancelar: () => void; onHecho: (texto: string) => void }) {
  const [archivo, setArchivo] = useState("");
  const [vista, setVista] = useState<VistaPreviaImportacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setError(null);
    try {
      const texto = await f.text();
      setArchivo(f.name);
      setVista(previsualizarImportacion(texto, existentesSPC(getMaceraciones(), getHistoricos(), getImportaciones())));
    } catch {
      setError("No se pudo leer el archivo");
    }
  }

  const entran = vista ? vista.resumen.validas + vista.resumen.sinDuracion : 0;

  function confirmar() {
    if (!vista) return;
    try {
      const demo = vista.filas.filter((f) => f.estado === "valida" || f.estado === "sin_duracion").every((f) => f.datos?.demo);
      const r = confirmarImportacion(vista, archivo, usuarioRegistro(), new Date().toISOString(), demo);
      const g = guardarImportacion(r);
      if (!g.ok) return setError(g.error);
      onHecho(`Importadas ${r.historicos.length} filas de «${archivo}».`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo importar");
    }
  }

  return (
    <Marco titulo="Importar históricos (CSV)" onCerrar={onCancelar} ancho="sm:max-w-3xl">
      <p className="text-sm text-slate-600">
        Columnas mínimas: <strong>Lote</strong>, <strong>Inicio</strong> y <strong>Duración (min)</strong> o <strong>Duración (h)</strong>. Opcionales: Código, Campaña, Producto, Perfil, Versión, Evaluación desactualizada, Metanol (mg/L) y su estado (solo «Validado» entra en la serie; sin estado se importa como «No validado»), DEMO. Acepta el CSV que exporta el listado de fichas. Las celdas vacías quedan vacías (no se completan).
      </p>
      <label className="inline-flex self-start items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine cursor-pointer hover:bg-slate-50">
        Elegir archivo CSV
        <input type="file" accept=".csv,text/csv,text/plain" aria-label="Archivo CSV" className="sr-only" onChange={elegir} />
      </label>
      {archivo && <p className="text-xs font-bold text-slate-600">Archivo: {archivo}</p>}
      {error && <Aviso tono="error" titulo={error} />}
      {vista?.error && <Aviso tono="error" titulo={vista.error} />}
      {vista && !vista.error && (
        <>
          <p className="text-sm font-bold text-marine">
            {vista.resumen.leidas} filas leídas · {vista.resumen.validas} válidas · {vista.resumen.sinDuracion} sin duración · {vista.resumen.duplicadas} duplicadas · {vista.resumen.omitidas} omitidas · {vista.resumen.errores} con error
          </p>
          {vista.avisos.map((a) => (
            <Aviso key={a} tono="alerta" titulo={a} />
          ))}
          <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-72">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2">Línea</th>
                  <th className="px-3 py-2 min-w-40">Resultado</th>
                  <th className="px-3 py-2">Lote</th>
                  <th className="px-3 py-2">Inicio</th>
                  <th className="px-3 py-2 text-right">Duración (min)</th>
                  <th className="px-3 py-2 text-right">Metanol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vista.filas.map((f) => (
                  <tr key={f.linea} className={f.estado === "valida" || f.estado === "sin_duracion" ? "" : "bg-slate-50 text-slate-500"}>
                    <td className="px-3 py-1.5 tabular-nums">{f.linea}</td>
                    <td className="px-3 py-1.5">
                      <span className={f.estado === "error" ? "font-bold text-red-700" : f.estado === "valida" ? "font-bold text-emerald-700" : "font-bold"}>{NOMBRE_ESTADO_FILA[f.estado]}</span>
                      {f.detalle && <span className="block">{f.detalle}</span>}
                    </td>
                    <td className="px-3 py-1.5 font-bold whitespace-nowrap">
                      {f.datos?.lote ?? "—"}
                      {f.datos?.demo && <span className="ml-1 text-[10px] font-black text-fuchsia-800">DEMO</span>}
                    </td>
                    <td className="px-3 py-1.5 whitespace-nowrap tabular-nums">{f.datos?.inicio.replace("T", " ") ?? "—"}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{f.datos?.duracionMin != null ? formatear(f.datos.duracionMin, 1, 0) : "—"}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                      {f.datos?.metanolMgL != null ? (
                        formatear(f.datos.metanolMgL, 2, 0)
                      ) : f.datos?.metanolNoValidado ? (
                        <>
                          {formatear(f.datos.metanolNoValidado.mgL, 2, 0)}
                          <span className="block text-[10px] font-bold text-amber-800">No validado</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button type="button" disabled={!vista || !!vista.error || entran === 0} onClick={confirmar} className={BOTON_PRINCIPAL}>
          Confirmar importación ({entran})
        </button>
      </div>
    </Marco>
  );
}
