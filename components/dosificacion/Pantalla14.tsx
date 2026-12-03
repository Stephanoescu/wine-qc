"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FileDown, History, Lock, Pencil } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { getDosificaciones } from "@/lib/dosificacion/almacen";
import {
  CAMPOS_DOS,
  NOMBRE_DISPOSICION,
  camposCorregibles,
  cerrarOperacion,
  cierreDe,
  confirmarChecksCierre,
  disposicionCierre,
  enmendarDosificacion,
  faltantesChecksCierre,
  faltantesCierre,
  lineaDeTiempo,
  posteriorDe,
  resumenFinal,
  rutaSinCorreccion,
  validarCorreccionDos,
  valorCampo,
  type CampoDos,
} from "@/lib/dosificacion/cierre";
import { rolPermite } from "@/lib/dosificacion/muestreo";
import { CHECKS_CIERRE, NOTA_CIERRE } from "@/lib/dosificacion/textos";
import type { FichaDosificacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { NOMBRE_ESTADO_INCIDENCIA, incidenciasDe } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { DialogoEnmienda, HistorialEnmiendas } from "@/components/operacion/Enmiendas";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { Casilla, ChecksHechos, HistorialAdiciones, quien, useEjecutar } from "./Comunes";
import { GuiaDosificacion } from "./Guia";

type Set = (fn: (x: FichaDosificacion) => FichaDosificacion) => void;

/** Informes de laboratorio citados en la operación (iniciales, ensayo y posteriores). */
export function informesDe(f: FichaDosificacion): string[] {
  const l = [...f.analisis.map((a) => a.informe), f.seleccion?.informe ?? "", ...posteriorDe(f).analisis.map((a) => a.informe)].filter(Boolean);
  return [...new Set(l)];
}

export function Pantalla14({ f, set, guardarFicha }: { f: FichaDosificacion; set: Set; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const actuando = useActuando();
  const puedeChecks = !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.cierreDos);
  const puedeEditar = !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.enmendarDos);
  const c = cierreDe(f);
  const incidencias = incidenciasDe("dosificacion", f.id);
  const falta = faltantesCierre(f, incidencias);
  const disp = disposicionCierre(f);
  const sin = rutaSinCorreccion(f);
  const { error, ejecutar } = useEjecutar(guardarFicha);
  const [verHistorial, setVerHistorial] = useState(false);
  const [editar, setEditar] = useState(false);
  const vinculadas = getDosificaciones().filter((x) => x.vinculadaA?.id === f.id);

  return (
    <SectionCard title="Cerrar equipos, materiales y registro" subtitle="Cantidades conciliadas y siguiente operación firmada." icon={Lock}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={14} />
        {sin && (
          <Aviso tono="info" titulo="Ruta «Sin corrección de acidez»">
            Ensayo, preparación e incorporación: No aplica. El resultado de la operación es «Sin corrección de acidez».
          </Aviso>
        )}

        <ResumenCierre f={f} />
        <HistorialAdiciones f={f} modo="tanque" />

        <div className="flex flex-wrap gap-2">
          <Link href={`/dosificacion/${encodeURIComponent(f.id)}/informe`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
            <FileDown className="w-4 h-4" /> Descargar informe
          </Link>
          <button type="button" onClick={() => setEditar((x) => !x)} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
            <Pencil className="w-4 h-4" /> {editar ? "Ocultar edición" : "Editar información"}
          </button>
          <button type="button" onClick={() => setVerHistorial((x) => !x)} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
            <History className="w-4 h-4" /> {verHistorial ? "Ocultar historial" : "Ver historial"}
          </button>
        </div>
        {editar && <Edicion f={f} puede={puedeEditar} guardarFicha={guardarFicha} />}
        {verHistorial && <LineaTiempo f={f} />}

        {c.anulados.length > 0 && !c.firma && (
          <Aviso tono="alerta" titulo="Cierre anulado por una corrección: Enología firma de nuevo">
            {c.anulados.map((a) => `${a.anuladoPor} (${textoFechaHora(localDeISO(a.fechaAnulacion))})`).join(" · ")}
          </Aviso>
        )}

        {/* Checks de Producción */}
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-marine-light">Condición final (Producción)</p>
          {c.confirmacion ? (
            <>
              <ChecksHechos lista={CHECKS_CIERRE} checks={c.checks} />
              <p className="text-xs text-slate-600">Confirmó {quien(c.confirmacion.por, c.confirmacion.fecha)}</p>
            </>
          ) : (
            <fieldset disabled={!puedeChecks || !disp} className="flex flex-col gap-2 disabled:opacity-80">
              {CHECKS_CIERRE.map((x) => (
                <Casilla key={x.id} texto={x.texto} marcado={!!c.checks[x.id]} onCambiar={() => set((y) => ({ ...y, cierre: { ...cierreDe(y), checks: { ...cierreDe(y).checks, [x.id]: !cierreDe(y).checks[x.id] } } }))} />
              ))}
              {!puedeChecks && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.cierreDos)} para confirmar la condición final.</p>}
              {!disp && <p className="text-xs font-bold text-amber-900">Falta la decisión de Enología (pantalla 13).</p>}
              {faltantesChecksCierre(f).length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {faltantesChecksCierre(f).join(" · ")}</p>}
              <button type="button" disabled={faltantesChecksCierre(f).length > 0} onClick={() => ejecutar(() => confirmarChecksCierre(f, usuarioRegistro(), new Date().toISOString()))} className="self-end px-5 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
                Confirmar condición final
              </button>
            </fieldset>
          )}
        </div>

        {c.firma ? (
          <Aviso tono={c.firma.disposicion === "retenida" ? "alerta" : "ok"} titulo={`Operación cerrada · ${NOMBRE_DISPOSICION[c.firma.disposicion]}`}>
            Siguiente etapa: {c.firma.siguienteEtapa}
            {c.firma.motivo ? ` · ${c.firma.motivo}` : ""} · {c.firma.firma.nombre} ({c.firma.firma.rol}) · {textoFechaHora(localDeISO(c.firma.firma.fecha))}
          </Aviso>
        ) : (
          <>
            {falta.length > 0 && (
              <Aviso tono="alerta" titulo="Antes de cerrar">
                <ul className="list-disc pl-5">
                  {falta.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </Aviso>
            )}
            <Cerrar f={f} bloqueado={falta.length > 0} sugerido={posteriorDe(f).decision?.siguienteControl ?? (sin ? f.decisiones[f.decisiones.length - 1]?.siguienteAccion ?? "" : "")} onCerrar={(d) => ejecutar(() => cerrarOperacion(f, d, incidenciasDe("dosificacion", f.id)))} />
          </>
        )}

        {c.firma?.disposicion === "retenida" && (
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:p-4">
            <p className="text-sm font-bold text-marine-light">Nueva intervención</p>
            {vinculadas.length ? (
              <p className="text-sm text-slate-700">
                Operación vinculada:{" "}
                {vinculadas.map((x) => (
                  <Link key={x.id} href={`/dosificacion/${encodeURIComponent(x.id)}`} className="font-bold text-marine hover:underline">
                    {x.codigo}
                  </Link>
                ))}
              </p>
            ) : (
              <>
                <p className="text-sm text-slate-700">Requiere otra orden vinculada a esta; la app no calcula otra adición automáticamente.</p>
                <Link href={`/dosificacion/nueva?vinculada=${encodeURIComponent(f.id)}`} className="self-end px-5 py-2.5 rounded-xl bg-marine text-white text-sm font-bold">
                  Nueva operación vinculada
                </Link>
              </>
            )}
          </div>
        )}
        <p className="text-xs font-medium text-slate-500">{NOTA_CIERRE}</p>
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

/** Resumen de la operación: «No aplica» o «Pendiente» en lugar de ceros. */
export function ResumenCierre({ f }: { f: FichaDosificacion }) {
  const r = resumenFinal(f);
  const v = f.parametros.perfil?.valores ?? {};
  const t = f.identificacion.tanqueId ? getElemento("tanques", f.identificacion.tanqueId)?.codigo ?? "—" : "—";
  const incidencias = incidenciasDe("dosificacion", f.id);
  const disp = disposicionCierre(f);
  const sin = rutaSinCorreccion(f);
  const informes = informesDe(f);
  return (
    <Grilla>
      <Caja etiqueta="Tanque y lotes (fichas de Recepción)">
        {t} ·{" "}
        {f.identificacion.lotes.length
          ? f.identificacion.lotes.map((l, k) => (
              <React.Fragment key={l.loteId}>
                {k > 0 && ", "}
                <Link href={`/reportes/${encodeURIComponent(l.loteId)}`} className="underline decoration-dotted hover:text-gold-dark">
                  {l.codigoLote}
                </Link>
              </React.Fragment>
            ))
          : "sin lotes"}
      </Caja>
      <Caja etiqueta="Objetivos (perfil)">
        pH {v.phMin || "—"}–{v.phMax || "—"} (objetivo {v.phObjetivo || "—"}) · AT {v.atMin || "—"}–{v.atMax || "—"} g/L
      </Caja>
      <Caja etiqueta="pH y AT antes">{r.antes ? `pH ${r.antes.ph} · AT ${r.antes.at} g/L` : "Pendiente"}</Caja>
      <Caja etiqueta="pH y AT después (por punto)">{sin ? "No aplica" : r.despues ? `pH ${r.despues.ph} · AT ${r.despues.at} g/L` : "Pendiente"}</Caja>
      <Caja etiqueta="Dosis">{sin ? "No aplica" : r.dosisGL !== null ? `${formatear(r.dosisGL, 2, 2)} g/L` : "Pendiente"}</Caja>
      <Caja etiqueta="Cantidad autorizada · registrada · conciliada">
        {r.autorizadoG} · {r.registradoG} · {r.conciliadoG}
      </Caja>
      <Caja etiqueta="Producto y lote">
        {r.producto}
        {!sin && <span className="block text-xs font-medium text-slate-500">Lote {r.lote}</span>}
      </Caja>
      <Caja etiqueta="Incidencias">
        {incidencias.length ? incidencias.map((i) => `${i.codigo} (${i.hallazgo.tipo}, ${NOMBRE_ESTADO_INCIDENCIA[i.estado].toLowerCase()})`).join(" · ") : "Sin incidencias"}
      </Caja>
      <Caja etiqueta="Decisión final" tono={disp === "retenida" ? "alerta" : disp ? "ok" : "normal"}>
        {disp ? NOMBRE_DISPOSICION[disp] : "Pendiente"}
      </Caja>
      <Caja etiqueta="Informes de laboratorio">{informes.length ? informes.join(" · ") : "Pendiente"}</Caja>
      {f.vinculadaA && (
        <Caja etiqueta="Operación anterior vinculada" span>
          <Link href={`/dosificacion/${encodeURIComponent(f.vinculadaA.id)}`} className="underline decoration-dotted">
            {f.vinculadaA.codigo}
          </Link>
        </Caja>
      )}
    </Grilla>
  );
}

function Cerrar({ f, bloqueado, sugerido, onCerrar }: { f: FichaDosificacion; bloqueado: boolean; sugerido: string; onCerrar: (d: { siguienteEtapa: string; motivo: string; firma: ReturnType<typeof aFirmaRol> }) => boolean }) {
  const [siguiente, setSiguiente] = useState(sugerido);
  const [motivo, setMotivo] = useState("");
  const [firma, setFirma] = useState(SIN_FIRMA);
  const disp = disposicionCierre(f);
  return (
    <fieldset disabled={bloqueado} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4 disabled:opacity-70">
      <p className="text-sm font-bold text-marine-light">Cerrar operación (Enología)</p>
      <Grilla>
        <Caja etiqueta="Disposición">{disp ? NOMBRE_DISPOSICION[disp] : "Pendiente"}</Caja>
      </Grilla>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Siguiente etapa" required>
          <StyledInput aria-label="Siguiente etapa" value={siguiente} onChange={(e) => (setSiguiente(e.target.value), setFirma(SIN_FIRMA))} placeholder="Etapa y control siguientes" />
        </FormField>
        <FormField label="Observación del cierre">
          <StyledInput aria-label="Observación del cierre" value={motivo} onChange={(e) => (setMotivo(e.target.value), setFirma(SIN_FIRMA))} placeholder="Opcional" />
        </FormField>
      </div>
      <CampoFirma tipo="dosCierre" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} deshabilitado={bloqueado} />
      <button type="button" disabled={bloqueado || !siguiente.trim() || !firma.nombre} onClick={() => onCerrar({ siguienteEtapa: siguiente, motivo, firma: aFirmaRol(firma) })} className="self-end px-6 py-3 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-200">
        Cerrar operación
      </button>
    </fieldset>
  );
}

function Edicion({ f, puede, guardarFicha }: { f: FichaDosificacion; puede: boolean; guardarFicha: (x: FichaDosificacion) => boolean }) {
  const reloj = useReloj();
  const campos = camposCorregibles(f);
  const [campo, setCampo] = useState<CampoDos | "">("");
  const [valor, setValor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const def = campo ? CAMPOS_DOS[campo] : null;
  const errValor = campo && valor ? validarCorreccionDos(f, campo, valor) : null;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Editar información (con motivo; el valor anterior se conserva)</p>
      <p className="text-xs text-slate-600">Al guardar se recalcula lo que depende del dato. Si la operación estaba cerrada, el cierre se anula y Enología firma de nuevo.</p>
      {!puede ? (
        <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.enmendarDos)} para corregir datos.</p>
      ) : campos.length === 0 ? (
        <p className="text-sm text-slate-500">Aún no hay datos de pesaje, incorporación o mezcla para corregir.</p>
      ) : (
        <FormField label="Dato a corregir">
          <select aria-label="Dato a corregir" value={campo} onChange={(e) => (setCampo(e.target.value as CampoDos), setValor(""), setError(null))} className={`${inputBaseClasses} py-2!`}>
            <option value="">Elija…</option>
            {campos.map((c) => (
              <option key={c} value={c}>
                {CAMPOS_DOS[c].etiqueta}
              </option>
            ))}
          </select>
        </FormField>
      )}
      <HistorialEnmiendas enmiendas={f.enmiendas ?? []} />
      {campo && def && (
        <DialogoEnmienda
          campo={def.etiqueta}
          valorAnterior={def.tipo === "fechaHora" ? textoFechaHora(valorCampo(f, campo)) : `${valorCampo(f, campo)} ${def.unidad ?? ""}`}
          editor={
            <>
              {def.tipo === "numero" ? (
                <FormField label="Valor nuevo" required>
                  <NumeroInput aria-label="Valor nuevo" unidad={def.unidad} value={valor} onChange={setValor} />
                </FormField>
              ) : (
                <CampoFechaHora etiqueta="Valor nuevo" requerido valor={valor || valorCampo(f, campo)} onCambiar={setValor} ahora={reloj} />
              )}
              {errValor && <p className="text-xs font-bold text-red-700">{errValor}</p>}
              {error && <p className="text-xs font-bold text-red-700">{error}</p>}
            </>
          }
          puedeConfirmar={!!valor && !errValor}
          onCancelar={() => (setCampo(""), setValor(""), setError(null))}
          onConfirmar={(d) => {
            try {
              if (guardarFicha(enmendarDosificacion(f, campo, valor, d, usuarioRegistro(), new Date().toISOString()))) {
                setCampo("");
                setValor("");
                setError(null);
              }
            } catch (e) {
              setError(e instanceof Error ? e.message : "No se pudo corregir");
            }
          }}
        />
      )}
    </div>
  );
}

export function LineaTiempo({ f }: { f: FichaDosificacion }) {
  const ev = lineaDeTiempo(f, incidenciasDe("dosificacion", f.id));
  return (
    <ol className="flex flex-col gap-1 rounded-xl border border-slate-200 p-3 text-sm">
      {ev.map((e, k) => (
        <li key={k} className="flex flex-wrap gap-x-2">
          <span className="font-mono text-xs text-slate-500 w-32 shrink-0">{textoFechaHora(e.fecha)}</span>
          <span className="text-marine font-medium">{e.texto}</span>
          {e.por && <span className="text-xs text-slate-500">· {e.por}</span>}
        </li>
      ))}
    </ol>
  );
}
