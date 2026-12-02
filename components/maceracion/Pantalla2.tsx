"use client";

import React from "react";
import { Gauge } from "lucide-react";
import { getCatalogo, getElemento } from "@/lib/catalogos/almacen";
import { avisoPrevio, minutosDe } from "@/lib/maceracion/perfil";
import { bloqueosInicioOrdinario, capacidad, contenidoOtrosLotes, perfilVigente } from "@/lib/maceracion/reglas";
import { MENSAJE_SIN_PERFIL } from "@/lib/maceracion/textos";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { getPerfiles, perfilesAplicables, textoDuracion, usarPerfil } from "@/lib/operacion/perfiles";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { formatear } from "@/lib/recepcion/validacion";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { SelectorEquipo } from "@/components/catalogos/Selectores";
import { GuiaMaceracion } from "./GuiaPantalla";

type Set = (fn: (m: Maceracion) => Maceracion) => void;
const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);

export function Pantalla2({ m, set }: { m: Maceracion; set: Set }) {
  const hoy = fechaLocalHoy();
  const p = m.parametros;
  const setP = (c: Partial<Maceracion["parametros"]>) => set((x) => ({ ...x, parametros: { ...x.parametros, ...c } }));
  const setReserva = (c: Partial<Maceracion["parametros"]["reserva"]>) =>
    set((x) => ({ ...x, parametros: { ...x.parametros, reserva: { ...x.parametros.reserva, ...c, ...("confirmacion" in c ? {} : { confirmacion: aFirmaRol(SIN_FIRMA) }) } } }));
  const perfiles = getPerfiles();
  const aplicables = perfilesAplicables("maceracion", { variedad: m.identificacion.variedad, productoId: m.identificacion.productoId }, perfiles, hoy);
  const vigente = perfilVigente(m, perfiles, hoy);
  const tanque = m.identificacion.tanqueId ? getElemento("tanques", m.identificacion.tanqueId) : null;
  const propuestaContenido = tanque ? contenidoOtrosLotes(tanque.id, m.identificacion.loteId, getMovimientos()) : null;
  const c = capacidad(m);
  const bloqueos = bloqueosInicioOrdinario(m, perfiles, hoy);
  const receptores = getCatalogo("tanques").filter((t) => t.activo && !t.fueraDeServicio && t.id !== m.identificacion.tanqueId);
  const v = p.perfil?.valores ?? {};

  return (
    <SectionCard title="Parámetros y capacidad del tanque" subtitle="Cargar las condiciones aprobadas según la variedad y reservar equipos." icon={Gauge}>
      <div className="flex flex-col gap-4">
        <GuiaMaceracion pantalla={2} />

        {/* Perfil */}
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-bold text-marine-light">Parámetros de maceración</p>
          {aplicables.length === 0 && !p.perfil && <Aviso tono="error" titulo={MENSAJE_SIN_PERFIL}>Se bloquea el inicio ordinario. El primer contacto ya ocurrido siempre se puede registrar con incidencia (pantalla 01).</Aviso>}
          {aplicables.length > 0 && (!p.perfil || !vigente) && (
            <div className="flex flex-col gap-2">
              {p.perfil && !vigente && <Aviso tono="alerta" titulo={`${p.perfil.codigo} v${p.perfil.version} ya no está aprobado y vigente: elija el autorizado.`} />}
              <p className="text-xs text-slate-600">{aplicables.length === 1 ? "Hay un perfil aprobado para esta uva y producto." : "Hay varios perfiles compatibles: elija el que Enología autoriza."}</p>
              {aplicables.map((x) => (
                <button key={x.id} type="button" onClick={() => setP({ perfil: usarPerfil(x, new Date().toISOString()) })} className="self-start px-3 py-2 rounded-lg border border-marine/30 bg-white text-sm font-bold text-marine hover:bg-slate-50">
                  Usar {x.codigo} v{x.version} · {x.alcance.variedad || "cualquier variedad"}
                </button>
              ))}
            </div>
          )}
          {p.perfil && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
              <p className="sm:col-span-2 font-mono font-bold text-marine">
                {m.identificacion.variedad} · {p.perfil.codigo} v{p.perfil.version}
                {p.perfil.aprobacion ? ` · aprobado por ${p.perfil.aprobacion.nombre}` : ""}
              </p>
              <Linea e="Tiempo mínimo / objetivo / máximo" v={`${textoDuracion(v.tiempoMinimo ?? "", false)} / ${textoDuracion(v.tiempoObjetivo ?? "", false)} / ${textoDuracion(v.tiempoMaximo ?? "", false)}`} />
              <Linea e="Rango de temperatura" v={`${v.temperaturaMin ?? "—"} a ${v.temperaturaMax ?? "—"} °C`} />
              <Linea e="Frecuencia / punto" v={`cada ${v.frecuenciaControl ?? "—"} min · ${v.puntoMedicion ?? "—"}`} />
              <Linea e="Método e instrumento" v={v.metodoMedicion ?? "—"} />
              <Linea e="Tiempo previsto para separar" v={`${minutosDe(v, "separacionPrevista") ?? "—"} min`} />
              <Linea e="Preparación / aviso previo" v={`${minutosDe(v, "margenPreparacion") ?? "—"} / ${avisoPrevio(v) ?? "—"} min`} />
              <Linea e="Criterio" v={v.criterio ?? "—"} span />
              <p className="sm:col-span-2 text-xs text-slate-500">La web muestra los valores del perfil sin editarlos. La ficha conserva esta versión.</p>
            </div>
          )}
        </div>

        {/* Capacidad */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Límite real de trabajo (L)" ayuda="Del catálogo (Anexo C); no es la capacidad nominal">
            <p className={`px-4 py-3 rounded-xl border text-sm font-bold break-words ${p.limiteRealL ? "border-slate-200 bg-slate-50 text-marine" : "border-red-200 bg-red-50 text-red-700"}`}>
              {p.limiteRealL ? `${p.limiteRealL} L` : "Sin acreditar en el catálogo"}
              {p.limiteRealL && <span className="block text-xs font-medium text-slate-500">{p.limiteRealFuente}</span>}
            </p>
          </FormField>
          <FormField label="Contenido existente (L)" required ayuda="El operario verifica inventario y tanque">
            <div className="flex flex-col gap-1">
              <NumeroInput unidad="L" value={p.contenidoExistenteL} onChange={(x) => setP({ contenidoExistenteL: x })} placeholder="—" />
              {propuestaContenido !== null && (
                <button type="button" onClick={() => setP({ contenidoExistenteL: String(propuestaContenido).replace(".", ",") })} className="self-start text-xs font-bold text-gold-dark hover:underline">
                  Según movimientos, otros lotes: {L(propuestaContenido)} · usar
                </button>
              )}
            </div>
          </FormField>
          <FormField label="Carga prevista (L)" required ayuda="Se propone con los litros de la entrega; corrija con soporte">
            <NumeroInput unidad="L" value={p.cargaPrevistaL} onChange={(x) => setP({ cargaPrevistaL: x })} placeholder="—" />
          </FormField>
          <FormField label="Soporte de medición de la carga" required>
            <StyledInput value={p.soporteCarga} onChange={(e) => setP({ soporteCarga: e.target.value })} placeholder="Ej.: regla del tanque, registro de carga" />
          </FormField>
          <FormField label="Capacidad disponible (L)" ayuda="Automático: límite real − contenido existente">
            <StyledInput value={L(c.disponible)} disabled readOnly />
          </FormField>
        </div>
        {c.contenido !== null && c.contenido > 0 && <Aviso tono="alerta" titulo={`El tanque tiene ${L(c.contenido)} de otro contenido: para el flujo habitual debe estar vacío.`} />}
        {c.carga !== null && c.disponible !== null && !c.suficiente && <Aviso tono="error" titulo={`Capacidad insuficiente: la carga (${L(c.carga)}) supera lo disponible (${L(c.disponible)}).`} />}
        {tanque && tanque.capacidadNominalL && <p className="text-xs text-slate-500">{tanque.capacidadNominalL} L nominales: estimación de diseño, no límite real del equipo.</p>}

        {/* Reserva */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-bold text-marine-light">Reserva de equipo, receptor y personal (Planta)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Equipo de separación" required ayuda="Con limpieza vigente en el catálogo">
              <SelectorEquipo valor={p.reserva.equipoId} onCambiar={(e) => setReserva({ equipoId: e?.id ?? "" })} tipos={["separacion_prensa"]} exige={["limpieza"]} etiqueta="Equipo de separación" />
            </FormField>
            <FormField label="Tanque receptor" required>
              <select aria-label="Tanque receptor" value={p.reserva.receptorId} onChange={(e) => setReserva({ receptorId: e.target.value })} className={`${inputBaseClasses} py-2!`}>
                <option value="" disabled>
                  Elija el receptor…
                </option>
                {receptores.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.codigo} · {t.ubicacion}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Personal asignado" required>
                <StyledInput value={p.reserva.personal} onChange={(e) => setReserva({ personal: e.target.value })} placeholder="Quién separará y quién recibirá" />
              </FormField>
            </div>
          </div>
          <CampoFirma tipo="macReserva" valor={deFirma(p.reserva.confirmacion)} onCambiar={(f) => setReserva({ confirmacion: aFirmaRol(f) })} />
          <p className="text-xs text-slate-500">Cambiar el equipo, el receptor o el personal anula la confirmación.</p>
        </div>

        {bloqueos.length > 0 ? (
          <Aviso tono="alerta" titulo="Inicio ordinario bloqueado">
            <ul className="list-disc pl-5">
              {bloqueos.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </Aviso>
        ) : (
          <Aviso tono="ok" titulo="Perfil, límite real, capacidad y reserva acreditados." />
        )}
      </div>
    </SectionCard>
  );
}

function Linea({ e, v, span }: { e: string; v: string; span?: boolean }) {
  return (
    <p className={span ? "sm:col-span-2" : ""}>
      <span className="text-slate-500">{e}: </span>
      <strong className="text-marine">{v}</strong>
    </p>
  );
}
