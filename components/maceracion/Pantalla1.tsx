"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { ACCIONES, puede } from "@/lib/config/permisos";
import { getCatalogo, getElemento } from "@/lib/catalogos/almacen";
import { usuarioRegistro, getUsuarios } from "@/lib/demo/usuarios";
import { fichaAbiertaDelLote, ordenesUsadas } from "@/lib/maceracion/almacen";
import { entregasDelLote, erroresContactoPrevio, lotesElegibles } from "@/lib/maceracion/reglas";
import { FUENTES_HORA, MOMENTOS_MACERACION, NOTA_PANTALLA_1, TIPO_CONTACTO_NO_CONTROLADO } from "@/lib/maceracion/textos";
import type { Maceracion, VinculoEntrega } from "@/lib/maceracion/tipos";
import { crearIncidencia, getIncidencias, guardarIncidencia } from "@/lib/operacion/incidencias";
import { getLotes } from "@/lib/recepcion/almacen";
import { fechaLocalHoy, horaLocalAhora } from "@/lib/recepcion/borrador";
import { getRegistroPorLote } from "@/lib/trituracion/almacen";
import { Aviso, FormField, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { fechaHora } from "@/components/lote/InformeLote";
import { GuiaMaceracion } from "./GuiaPantalla";

type Set = (fn: (m: Maceracion) => Maceracion) => void;

const sel = `${inputBaseClasses} py-2!`;
const codigoTanque = (id: string) => getElemento("tanques", id)?.codigo ?? "tanque";

export function Pantalla1({ m, set, onGuardar }: { m: Maceracion; set: Set; onGuardar: (m: Maceracion) => boolean }) {
  const i = m.identificacion;
  const setI = (c: Partial<Maceracion["identificacion"]>) => set((x) => ({ ...x, identificacion: { ...x.identificacion, ...c } }));
  const lotes = lotesElegibles(getLotes());
  const registro = i.loteId ? getRegistroPorLote(i.loteId) : null;
  const entregas = entregasDelLote(registro, codigoTanque);
  const abierta = i.loteId ? fichaAbiertaDelLote(i.loteId, m.id) : null;
  const tanques = getCatalogo("tanques").filter((t) => t.activo && !t.fueraDeServicio && t.tipo === "maceracion");
  const productos = getCatalogo("productos").filter((p) => p.activo || p.id === i.productoId);
  const campanias = getCatalogo("campanias").filter((c) => c.activo || c.id === i.campaniaId);
  const ejecutores = getUsuarios().filter((u) => u.activo && puede(u.roles, ACCIONES.ejecutorMaceracion));
  const ordenes = ordenesUsadas();
  const listaOrdenes = `ordenes-${m.id}`;
  const valorEntrega = i.entrega === null ? "" : i.entrega.tipo === "manual" ? "manual" : i.entrega.tanqueId;

  function elegirLote(id: string) {
    const l = lotes.find((x) => x.id === id);
    if (!l) return;
    set((x) => ({
      ...x,
      identificacion: { ...x.identificacion, loteId: l.id, codigoLote: l.codigoLote, variedad: l.variedad, entrega: null, identidadCoincide: null },
      parametros: { ...x.parametros, perfil: null },
    }));
  }

  function elegirEntrega(v: string) {
    if (v === "manual") return setI({ entrega: { tipo: "manual", referencia: "" } });
    const e = entregas.find((x) => x.tanqueId === v);
    if (!e) return;
    set((x) => ({
      ...x,
      identificacion: { ...x.identificacion, entrega: e, tanqueId: x.identificacion.tanqueId || e.tanqueId, tanqueConfirmado: x.identificacion.tanqueId === e.tanqueId && x.identificacion.tanqueConfirmado },
      parametros: {
        ...x.parametros,
        cargaPrevistaL: x.parametros.cargaPrevistaL || String(e.litros).replace(".", ","),
        soporteCarga: x.parametros.soporteCarga || "Litros declarados en la entrega de Trituración",
      },
    }));
  }

  return (
    <SectionCard title="Identificación del lote" subtitle="Vincular la maceración a la uva recibida y a su orden." icon={ClipboardList}>
      <div className="flex flex-col gap-4">
        <GuiaMaceracion pantalla={1} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Código de lote" required ayuda="Lotes de Recepción liberados">
            <select aria-label="Código de lote" value={i.loteId} onChange={(e) => elegirLote(e.target.value)} className={sel}>
              <option value="" disabled>
                {lotes.length ? "Elija el lote…" : "No hay lotes liberados"}
              </option>
              {lotes.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.codigoLote} · {l.variedad}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Variedad de uva" ayuda="Automático desde Recepción">
            <StyledInput value={i.variedad} disabled readOnly placeholder="Automático" />
          </FormField>
        </div>
        {i.loteId && (
          <Link href={`/reportes/${encodeURIComponent(i.loteId)}`} className="self-start text-xs font-bold text-gold-dark hover:underline" target="_blank">
            Ver ficha del módulo Recepción
          </Link>
        )}
        {abierta && (
          <Aviso tono="alerta" titulo={`El lote ${i.codigoLote} ya tiene la ficha abierta ${abierta.codigo}`}>
            Continúe esa ficha en lugar de crear otra.{" "}
            <Link href={`/maceracion/${encodeURIComponent(abierta.id)}`} className="font-bold underline">
              Continuar {abierta.codigo}
            </Link>
          </Aviso>
        )}

        <FormField label="Entrega de trituración" required ayuda="Documento que identifica la uva entregada a maceración">
          <select aria-label="Entrega de trituración" value={valorEntrega} onChange={(e) => elegirEntrega(e.target.value)} className={sel} disabled={!i.loteId}>
            <option value="" disabled>
              {!i.loteId ? "Elija primero el lote" : entregas.length ? "Elija la entrega…" : "El lote no tiene entregas de Trituración a tanques del catálogo"}
            </option>
            {entregas.map((e) => (
              <option key={e.tanqueId} value={e.tanqueId}>
                {e.descripcion}
              </option>
            ))}
            <option value="manual">No está digitalizada: escribir referencia comprobable</option>
          </select>
        </FormField>
        {i.entrega?.tipo === "trituracion" && <p className="-mt-2 text-xs font-bold text-marine break-words">{i.entrega.descripcion}</p>}
        {i.entrega?.tipo === "manual" && (
          <FormField label="Referencia comprobable de la entrega" required>
            <StyledInput value={i.entrega.referencia} onChange={(e) => setI({ entrega: { tipo: "manual", referencia: e.target.value } as VinculoEntrega })} placeholder="Ej.: TRIT-024" />
          </FormField>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Referencia de la orden" required ayuda="Texto; puede elegir una orden ya usada">
            <StyledInput
              list={listaOrdenes}
              value={i.orden}
              onChange={(e) => {
                const orden = e.target.value;
                const usada = ordenes.find((o) => o.orden === orden.trim());
                setI(usada && !i.productoId ? { orden, productoId: usada.productoId } : { orden });
              }}
              placeholder="Ej.: OP-2026-014"
            />
            <datalist id={listaOrdenes}>
              {ordenes.map((o) => (
                <option key={o.orden} value={o.orden} />
              ))}
            </datalist>
          </FormField>
          <FormField label="Producto asociado" required ayuda="Del catálogo; se propone el de la orden si ya se usó">
            <select aria-label="Producto asociado" value={i.productoId} onChange={(e) => setI({ productoId: e.target.value })} className={sel}>
              <option value="" disabled>
                {productos.length ? "Elija el producto…" : "No hay productos en el catálogo"}
              </option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Campaña" required>
            <select aria-label="Campaña" value={i.campaniaId} onChange={(e) => setI({ campaniaId: e.target.value })} className={sel}>
              <option value="" disabled>
                {campanias.length ? "Elija la campaña…" : "No hay campañas en el catálogo"}
              </option>
              {campanias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Fecha de operación" required ayuda="Propuesta por la web (hora de la bodega)">
            <div className="flex flex-col gap-1">
              <StyledInput type="date" value={i.fecha} onChange={(e) => setI({ fecha: e.target.value, fechaConfirmada: false })} />
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input type="checkbox" checked={i.fechaConfirmada} onChange={(e) => setI({ fechaConfirmada: e.target.checked })} /> Confirmo la fecha
              </label>
            </div>
          </FormField>
          <FormField label="Tanque de maceración" required ayuda="Tanques de maceración del catálogo">
            <div className="flex flex-col gap-1">
              <select aria-label="Tanque de maceración" value={i.tanqueId} onChange={(e) => setI({ tanqueId: e.target.value, tanqueConfirmado: false })} className={sel}>
                <option value="" disabled>
                  {tanques.length ? "Elija el tanque…" : "No hay tanques de maceración en el catálogo"}
                </option>
                {tanques.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.codigo} · {t.ubicacion}
                  </option>
                ))}
              </select>
              {i.tanqueId && (
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input type="checkbox" checked={i.tanqueConfirmado} onChange={(e) => setI({ tanqueConfirmado: e.target.checked })} /> Confirmo el código físico del tanque ({codigoTanque(i.tanqueId)})
                </label>
              )}
              {i.entrega?.tipo === "trituracion" && i.tanqueId && i.tanqueId !== i.entrega.tanqueId && (
                <span className="text-xs font-bold text-amber-900">La entrega de Trituración fue a {codigoTanque(i.entrega.tanqueId)}.</span>
              )}
            </div>
          </FormField>
          <FormField label="Operario ejecutor" required ayuda="Usuarios de Producción (Operario/a o Producción/Planta)">
            <select aria-label="Operario ejecutor" value={i.ejecutorId} onChange={(e) => setI({ ejecutorId: e.target.value })} className={sel}>
              <option value="" disabled>
                Seleccionar operario…
              </option>
              {ejecutores.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="ID de maceración" ayuda={`Registra: ${i.registradoPor.nombre}`}>
            <StyledInput value={m.codigo || "Automático al guardar"} disabled readOnly />
          </FormField>
        </div>

        <SiNo pregunta="¿Coinciden la etiqueta, la orden y la entrega?" value={i.identidadCoincide} onChange={(v) => setI({ identidadCoincide: v })} siEsBueno />
        {i.identidadCoincide === false && <Aviso tono="error" titulo="La identidad no coincide: no se habilita un inicio ordinario. Registre la incidencia." />}

        <SiNo pregunta="¿Ya hubo contacto? (uva triturada ya cargada en el tanque)" value={i.contactoExistente} onChange={(v) => setI({ contactoExistente: v })} />
        {i.contactoExistente && (i.contactoPrevio ? <ContactoRegistrado m={m} /> : <FormularioContacto m={m} onGuardar={onGuardar} />)}

        <p className="text-xs font-medium text-slate-500">{NOTA_PANTALLA_1}</p>
      </div>
    </SectionCard>
  );
}

function ContactoRegistrado({ m }: { m: Maceracion }) {
  const c = m.identificacion.contactoPrevio!;
  return (
    <Aviso tono="alerta" titulo={`Contacto registrado: primer contacto ${c.fecha.split("-").reverse().join("/")} ${c.hora}`}>
      Fuente: {c.fuente}
      {c.detalleFuente ? ` (${c.detalleFuente})` : ""}. Digitado {fechaHora(c.registradoEn)} por {c.registradoPor.nombre}. Se abrió una incidencia y se avisó a Calidad. El
      reloj de la maceración se calcula desde esta hora real (sub-fase 2b).
    </Aviso>
  );
}

/** Registrar un contacto que ya ocurrió: hora real y fuente, con incidencia y aviso a Calidad. */
function FormularioContacto({ m, onGuardar }: { m: Maceracion; onGuardar: (m: Maceracion) => boolean }) {
  const horaTrit = m.identificacion.entrega?.tipo === "trituracion" ? (getRegistroPorLote(m.identificacion.loteId)?.entrega.entregas.filter((e) => m.identificacion.entrega?.tipo === "trituracion" && m.identificacion.entrega.entregaIds.includes(e.id)).map((e) => e.hora).sort()[0] ?? "") : "";
  const [fecha, setFecha] = useState(fechaLocalHoy());
  const [hora, setHora] = useState(horaTrit);
  const [fuente, setFuente] = useState<string>(horaTrit ? FUENTES_HORA[0] : "");
  const [detalle, setDetalle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errores = erroresContactoPrevio({ fecha, hora, fuente, detalleFuente: detalle }, { fecha: fechaLocalHoy(), hora: horaLocalAhora() });

  function registrar() {
    if (errores.length) return;
    if (!confirm("¿Registrar el contacto? Se guarda el hecho con su hora real, se abre una incidencia y se avisa a Calidad. No se podrá borrar.")) return;
    const ahora = new Date().toISOString();
    const por = usuarioRegistro();
    const inc = crearIncidencia(
      {
        modulo: "maceracion",
        operacionId: m.id,
        fechaHecho: ahora,
        hallazgo: {
          momento: MOMENTOS_MACERACION[0],
          tipo: TIPO_CONTACTO_NO_CONTROLADO,
          hecho: `Contacto iniciado antes de completar la preparación: primer contacto ${fecha.split("-").reverse().join("/")} ${hora} (fuente: ${fuente}${detalle ? `, ${detalle}` : ""}).`,
          cantidadConocida: "",
          cantidadIncierta: false,
          detalleIncierta: "",
          accionInmediata: "Se registra el hecho real y se avisa a Calidad; no se impide el registro.",
          contencion: "",
          fotoIds: [],
          original: `${fecha} ${hora}`,
        },
      },
      por,
      getIncidencias(),
      ahora,
    );
    if (!inc.ok) return setError(inc.error);
    const nuevo: Maceracion = {
      ...m,
      identificacion: { ...m.identificacion, contactoPrevio: { fecha, hora, fuente, detalleFuente: detalle.trim(), registradoEn: ahora, registradoPor: por, incidenciaId: inc.incidencia.id } },
    };
    // Se guarda la ficha (recibe su ID si era nueva) y luego la incidencia vinculada.
    if (!onGuardar(nuevo)) return setError("No se pudo guardar la ficha.");
    guardarIncidencia(inc.incidencia);
  }

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl border border-amber-300 bg-amber-50/50">
      <p className="text-sm font-bold text-amber-900">Registre el hecho real aunque falten requisitos. No se inventa una hora: si no se conoce, registre la incidencia.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField label="Fecha real" required>
          <StyledInput type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </FormField>
        <FormField label="Hora real del primer contacto" required>
          <StyledInput type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </FormField>
        <FormField label="Fuente de la hora" required>
          <select aria-label="Fuente de la hora" value={fuente} onChange={(e) => setFuente(e.target.value)} className={sel}>
            <option value="" disabled>
              Elija…
            </option>
            {FUENTES_HORA.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      {fuente && fuente !== FUENTES_HORA[0] && (
        <FormField label="Referencia del soporte" required>
          <StyledInput value={detalle} onChange={(e) => setDetalle(e.target.value)} />
        </FormField>
      )}
      {horaTrit && <p className="text-xs text-slate-600">Hora de la entrega en el registro de Trituración: {horaTrit}.</p>}
      {errores.length > 0 && <p className="text-xs font-medium text-slate-600">Falta: {errores.join(", ")}</p>}
      {error && <p className="text-sm font-bold text-red-700">{error}</p>}
      <button type="button" disabled={errores.length > 0} onClick={registrar} className="self-start px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar contacto
      </button>
    </div>
  );
}
