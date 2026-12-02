"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Container, ExternalLink, FileSearch, Link2, X } from "lucide-react";
import { getCatalogo, getElemento } from "@/lib/catalogos/almacen";
import { litros } from "@/lib/catalogos/reglas";
import { adicionesAnteriores, operacionAbiertaDelTanque } from "@/lib/dosificacion/almacen";
import { PERFIL_DOSIFICACION } from "@/lib/dosificacion/perfil";
import { lotesDelTanque } from "@/lib/dosificacion/reglas";
import { NOMBRE_ESTADO_DOSIFICACION, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import { faltantesPerfil, getPerfiles, perfilesAplicables, usarPerfil } from "@/lib/operacion/perfiles";
import { getLote, getLotes } from "@/lib/recepcion/almacen";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { esLegacy, type LoteV2 } from "@/lib/recepcion/tipos";
import { formatear } from "@/lib/recepcion/validacion";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { AvisoParametrosPorCompletar } from "@/components/operacion/Basicos";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { GuiaDosificacion } from "./Guia";

type Set = (fn: (f: FichaDosificacion) => FichaDosificacion) => void;
const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);

/** Carga el perfil aprobado que calza con variedad, producto y etapa (único: automático). */
export function conPerfil(x: FichaDosificacion): FichaDosificacion {
  const i = x.identificacion;
  const ap = perfilesAplicables("dosificacion", { variedad: i.variedad, productoId: i.productoId, etapa: i.etapa }, getPerfiles(), fechaLocalHoy());
  const actual = x.parametros.perfil;
  if (actual && ap.some((p) => p.id === actual.perfilId)) return x;
  return { ...x, parametros: { perfil: ap.length === 1 ? usarPerfil(ap[0], new Date().toISOString()) : null } };
}

function loteV2(id: string): LoteV2 | null {
  const l = getLote(id);
  return l && !esLegacy(l) ? l : null;
}

export function Pantalla1({ f, set }: { f: FichaDosificacion; set: Set }) {
  const i = f.identificacion;
  const setI = (c: Partial<FichaDosificacion["identificacion"]>, perfil = false) =>
    set((x) => {
      const y = { ...x, identificacion: { ...x.identificacion, ...c } };
      return perfil ? conPerfil(y) : y;
    });
  const tanques = getCatalogo("tanques").filter((t) => t.activo && !t.fueraDeServicio);
  const productos = getCatalogo("productos").filter((p) => p.activo);
  const movs = getMovimientos();
  const contenido = i.tanqueId ? contenidoTanque(i.tanqueId, movs).litros : null;
  const abierta = i.tanqueId ? operacionAbiertaDelTanque(i.tanqueId, f.id) : null;
  const perfil = f.parametros.perfil;
  const aplicables = perfilesAplicables("dosificacion", { variedad: i.variedad, productoId: i.productoId, etapa: i.etapa }, getPerfiles(), fechaLocalHoy());
  const [verAdiciones, setVerAdiciones] = useState(false);
  const [vincular, setVincular] = useState("");
  const vinculables = getLotes().filter((l): l is LoteV2 => !esLegacy(l) && !i.lotes.some((x) => x.loteId === l.id));
  const anteriores = i.tanqueId ? adicionesAnteriores(i.tanqueId, f.id) : [];

  function elegirTanque(id: string) {
    const lotes = id ? lotesDelTanque(id, getMovimientos()) : [];
    const primero = lotes.length ? loteV2(lotes[0].loteId) : null;
    setI({ tanqueId: id, tanqueConfirmado: false, lotes, variedad: primero?.variedad ?? "" }, true);
  }

  return (
    <SectionCard title="Abrir Dosificación e identificar el tanque" subtitle="Confirmar el tanque físico, sus lotes de origen y los litros de mosto." icon={Container}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={1} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <FormField label="Tanque" required>
            <div className="flex flex-col gap-2">
              <select aria-label="Tanque" value={i.tanqueId} onChange={(e) => elegirTanque(e.target.value)} className={`${inputBaseClasses} py-2!`}>
                <option value="" disabled>
                  Elija el tanque…
                </option>
                {tanques.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.codigo} · {t.ubicacion}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={i.tanqueConfirmado} disabled={!i.tanqueId} onChange={(e) => setI({ tanqueConfirmado: e.target.checked })} className="w-4 h-4 accent-marine" />
                Confirmar tanque físico (código del tanque coincide)
              </label>
            </div>
          </FormField>
          <FormField label="Contenido actual del tanque" ayuda="Según los movimientos registrados (no es el volumen de tratamiento)">
            <p className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-marine">{contenido === null ? "—" : L(contenido)}</p>
          </FormField>
          <FormField label="Variedad" ayuda={i.lotes.length ? "De la ficha de Recepción del primer lote" : undefined}>
            <StyledInput value={i.variedad} onChange={(e) => setI({ variedad: e.target.value }, true)} placeholder="Variedad" />
          </FormField>
          <FormField label="Producto" required>
            <select aria-label="Producto" value={i.productoId} onChange={(e) => setI({ productoId: e.target.value }, true)} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Elija el producto…
              </option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Etapa" required>
            <div className="flex flex-col gap-1">
              <StyledInput value={i.etapa} onChange={(e) => setI({ etapa: e.target.value }, true)} placeholder="Ej.: Maceración" />
              {!i.etapa && (
                <button type="button" onClick={() => setI({ etapa: "Maceración" }, true)} className="self-start text-xs font-bold text-gold-dark hover:underline">
                  Usar el valor inicial: Maceración
                </button>
              )}
            </div>
          </FormField>
          <FormField label="Condición de sólidos" required>
            <StyledInput value={i.condicionSolidos} onChange={(e) => setI({ condicionSolidos: e.target.value })} placeholder="Ej.: mosto con hollejos en maceración" />
          </FormField>
          <div className="sm:col-span-2">
            <SiNo pregunta="Fermentación iniciada" value={i.fermentacionIniciada} onChange={(v) => setI({ fermentacionIniciada: v })} />
          </div>
        </div>

        {abierta && (
          <Aviso tono="alerta" titulo={`El tanque ya tiene la operación abierta ${abierta.codigo} (${NOMBRE_ESTADO_DOSIFICACION[abierta.estado]})`}>
            <Link href={`/dosificacion/${encodeURIComponent(abierta.id)}`} className="font-bold underline">
              Continuar esa operación
            </Link>{" "}
            en lugar de crear otra.
          </Aviso>
        )}

        {/* Parámetros */}
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-bold text-marine-light">Parámetros de Dosificación</p>
          {perfil ? (
            <p className="text-sm text-slate-700">
              <span className="font-mono font-bold text-marine">
                {perfil.codigo} v{perfil.version}
              </span>{" "}
              · pH {perfil.valores.phMin || "—"} a {perfil.valores.phMax || "—"} · AT {perfil.valores.atMin || "—"} a {perfil.valores.atMax || "—"} g/L
              {perfil.aprobacion ? ` · aprobado por ${perfil.aprobacion.nombre}` : ""}
            </p>
          ) : aplicables.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {aplicables.map((p) => (
                <button key={p.id} type="button" onClick={() => set((x) => ({ ...x, parametros: { perfil: usarPerfil(p, new Date().toISOString()) } }))} className="px-3 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine">
                  Usar {p.codigo} v{p.version}
                </button>
              ))}
            </div>
          ) : (
            <Aviso tono="alerta" titulo="Sin parámetros aprobados para este producto y etapa">
              Se puede muestrear y analizar; la autorización de la dosis queda bloqueada.
            </Aviso>
          )}
          {perfil && <AvisoParametrosPorCompletar faltantes={faltantesPerfil(PERFIL_DOSIFICACION, perfil)} accion="La autorización de la dosis" />}
        </div>

        {/* Lotes de origen */}
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-marine-light">Lotes de origen en el tanque ({i.lotes.length})</p>
          {i.tanqueId && !i.lotes.length && <p className="text-sm text-slate-500">Los movimientos no muestran lotes en este tanque: vincule la ficha de Recepción.</p>}
          <ul className="flex flex-col gap-2">
            {i.lotes.map((l) => (
              <FilaLote key={l.loteId} lote={l} onQuitar={l.vinculo === "manual" ? () => setI({ lotes: i.lotes.filter((x) => x.loteId !== l.loteId) }) : undefined} />
            ))}
          </ul>
          {i.tanqueId && (
            <div className="flex flex-col sm:flex-row gap-2">
              <select aria-label="Vincular lote de origen" value={vincular} onChange={(e) => setVincular(e.target.value)} className={`${inputBaseClasses} py-2! sm:flex-1`}>
                <option value="">Vincular lote de origen (ficha de Recepción existente)…</option>
                {vinculables.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.codigoLote} · {l.variedad} · {l.estado}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!vincular}
                onClick={() => {
                  const l = loteV2(vincular);
                  if (l) setI({ lotes: [...i.lotes, { loteId: l.id, codigoLote: l.codigoLote, litros: null, vinculo: "manual" }] });
                  setVincular("");
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-marine/30 text-sm font-bold text-marine disabled:opacity-40"
              >
                <Link2 className="w-4 h-4" /> Vincular
              </button>
            </div>
          )}
        </div>

        {/* Volumen */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <FormField label="Volumen actual de mosto (L)" required ayuda="Se pide o se toma del confirmado; nunca desde el peso de uva ni la capacidad">
            <div className="flex flex-col gap-1">
              <NumeroInput unidad="L" value={i.volumenL} onChange={(v) => setI({ volumenL: v })} placeholder="Volumen confirmado" />
              {contenido !== null && contenido > 0 && litros(i.volumenL) !== contenido && (
                <button type="button" onClick={() => setI({ volumenL: String(contenido).replace(".", ",") })} className="self-start text-xs font-bold text-gold-dark hover:underline">
                  Según movimientos: {L(contenido)} · usar
                </button>
              )}
            </div>
          </FormField>
          <FormField label="Método o respaldo del volumen" required>
            <div className="flex flex-col gap-1">
              <StyledInput value={i.metodoVolumen} onChange={(e) => setI({ metodoVolumen: e.target.value })} placeholder="Ej.: regla del tanque" />
              {perfil?.valores.metodoVolumen && !i.metodoVolumen && (
                <button type="button" onClick={() => setI({ metodoVolumen: perfil.valores.metodoVolumen })} className="self-start text-xs font-bold text-gold-dark hover:underline text-left">
                  Usar el método del perfil: {perfil.valores.metodoVolumen}
                </button>
              )}
            </div>
          </FormField>
        </div>
        <div>
          <button type="button" onClick={() => setVerAdiciones((x) => !x)} className="text-sm font-bold text-marine hover:underline">
            {verAdiciones ? "Ocultar adiciones anteriores" : `Ver adiciones anteriores (${anteriores.length})`}
          </button>
          {verAdiciones && (
            <ul className="mt-2 text-sm text-slate-700">
              {anteriores.length ? (
                anteriores.map((a) => (
                  <li key={a.id}>
                    {a.codigo} · {a.seleccion ? `${formatear(a.seleccion.dosisGL, 2, 2)} g/L` : "—"} · orden autorizada por {a.orden.autorizacion?.firma.nombre}
                  </li>
                ))
              ) : (
                <li className="text-slate-500">Sin adiciones registradas en este tanque.</li>
              )}
            </ul>
          )}
        </div>
      </div>
    </SectionCard>
  );
}

function FilaLote({ lote, onQuitar }: { lote: FichaDosificacion["identificacion"]["lotes"][number]; onQuitar?: () => void }) {
  const [ver, setVer] = useState(false);
  const l = loteV2(lote.loteId);
  return (
    <li className="rounded-xl border border-slate-200 p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-bold text-marine">{lote.codigoLote}</span>
        <EtiquetaDemo de={l} />
        <span className="text-xs text-slate-500">{lote.vinculo === "manual" ? "Vinculado a mano" : lote.litros !== null ? `${L(lote.litros)} según movimientos` : "Según movimientos (mezclado)"}</span>
        <span className="flex-1" />
        <button type="button" onClick={() => setVer((x) => !x)} className="inline-flex items-center gap-1 text-xs font-bold text-marine hover:underline">
          <FileSearch className="w-4 h-4" /> Ver ficha del módulo Recepción
        </button>
        {onQuitar && (
          <button type="button" onClick={onQuitar} aria-label={`Quitar ${lote.codigoLote}`} className="p-1 text-slate-400 hover:text-red-600">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {ver &&
        (l ? (
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-700 flex flex-col gap-1">
            <p>
              °Brix {formatear(l.brixPromedio, 1, 1)} · pH {formatear(l.phPromedio, 2, 2)} · AT {l.acidezValor === null ? "pendiente" : `${formatear(l.acidezValor, 1, 1)} g/L`} · {l.estado}
            </p>
            <p className="text-xs text-slate-500">
              {l.variedad} · {l.proveedor} · {l.motivos.length ? `Observaciones: ${l.motivos.map((m) => `${m.parametro}: ${m.detalle}`).join("; ")}` : "Sin observaciones"}
            </p>
            <p className="text-xs text-slate-500">Antecedente de la uva: la decisión usa los análisis nuevos del contenido actual.</p>
            <Link href={`/reportes/${encodeURIComponent(l.id)}`} target="_blank" className="self-start inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:underline">
              Abrir el informe completo <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        ) : (
          <p className="text-xs text-red-700">No se encontró la ficha de Recepción de este lote.</p>
        ))}
    </li>
  );
}

export function codigoTanque(id: string): string {
  return id ? getElemento("tanques", id)?.codigo ?? "—" : "—";
}
