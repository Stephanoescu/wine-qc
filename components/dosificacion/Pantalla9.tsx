"use client";

import React, { useState } from "react";
import { ArrowRight, BadgeCheck, Calculator, Send } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { PERFIL_DOSIFICACION } from "@/lib/dosificacion/perfil";
import {
  autorizacionVigente,
  autorizarOrden,
  baseOrden,
  calculoOrden,
  cambiosDeBase,
  enviarARevision,
  faltantesOrden,
  revisarCalculo,
  revisionVigente,
} from "@/lib/dosificacion/reglas";
import { NOMBRE_DISPOSICION, cierreDe } from "@/lib/dosificacion/cierre";
import { pesajeDe } from "@/lib/dosificacion/ejecucion";
import { estadoDerivado, pantallaMaxima } from "@/lib/dosificacion/flujo";
import { NOTA_CALCULO, PANTALLAS_DOSIFICACION } from "@/lib/dosificacion/textos";
import { volumenAcumuladoUl } from "@/lib/dosificacion/calculo";
import { lecturaDelEnsayo } from "@/lib/dosificacion/ensayo";
import { NOMBRE_ESTADO_DOSIFICACION, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { faltantesPerfil } from "@/lib/operacion/perfiles";
import { formatear } from "@/lib/recepcion/validacion";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { AvisoParametrosPorCompletar } from "@/components/operacion/Basicos";
import { Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { HistorialAdiciones } from "./Comunes";
import { GuiaDosificacion } from "./Guia";

const g = (x: number | null) => (x === null ? "—" : `${formatear(x, 3, 0)} g`);
const kg = (x: number | null) => (x === null ? "—" : `${formatear(x, 3, 3)} kg`);
const L = (x: number | null) => (x === null ? "—" : `${formatear(x, 2, 0)} L`);

export function Pantalla9({
  f,
  set,
  guardarFicha,
  onIr,
}: {
  f: FichaDosificacion;
  set: (fn: (x: FichaDosificacion) => FichaDosificacion) => void;
  guardarFicha: (x: FichaDosificacion) => boolean;
  onIr?: (n: number) => void;
}) {
  const actuando = useActuando();
  const c = calculoOrden(f);
  const p = f.parametros.perfil;
  const v = p?.valores ?? {};
  const [verCalculo, setVerCalculo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const faltan = faltantesOrden(f);
  const enviada = !!f.orden.envio;
  const revisada = revisionVigente(f);
  const autorizada = autorizacionVigente(f);
  const tanque = f.identificacion.tanqueId ? getElemento("tanques", f.identificacion.tanqueId) : null;
  const base = baseOrden(f);
  const cambiosRev = f.orden.revision && base ? cambiosDeBase(f.orden.revision.base, base) : [];
  const puedeEnviar = !!actuando && puede(actuando.usuario.roles, ACCIONES.enviarRevisionDos);

  function ejecutar(fn: () => FichaDosificacion) {
    try {
      guardarFicha(fn());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
    }
  }

  const elegida = f.seleccion ? f.candidatas.find((x) => x.id === f.seleccion!.candidataId) ?? null : null;
  const lectura = lecturaDelEnsayo(f, c.dosisGL);
  return (
    <SectionCard title="Calcular la cantidad y autorizar la orden" subtitle="m = d × V con la dosis seleccionada y el volumen confirmado." icon={Calculator}>
      <div className="flex flex-col gap-5">
        <GuiaDosificacion pantalla={9} />
        <Grilla>
          <Caja etiqueta="Dosis seleccionada (d)">
            {c.dosisGL === null ? "Sin selección de Enología" : `${formatear(c.dosisGL, 2, 2)} g/L`}
            {f.seleccion && <span className="block text-xs font-medium text-slate-500">Ensayo {f.seleccion.informe} · confirmó {f.seleccion.firma.nombre}</span>}
            {elegida && (
              <span className="block text-xs font-medium text-slate-500">
                Confirmación: pH {elegida.ph} · AT {elegida.at} g/L{lectura ? ` · ensayo: pH ${lectura.ph} con ${volumenAcumuladoUl(lectura.n)} µL` : ""}
              </span>
            )}
          </Caja>
          <Caja etiqueta="Volumen confirmado de mosto (V)">
            {L(c.volumenL)}
            <span className="block text-xs font-medium text-slate-500">{f.identificacion.metodoVolumen || "—"}</span>
          </Caja>
        </Grilla>

        <div className="rounded-2xl border-2 border-marine/20 bg-marine/5 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-600">Cantidad total de ácido (m)</p>
            <p className="text-4xl sm:text-5xl font-black text-marine leading-tight">{g(c.gramos)}</p>
            <p className="text-xl font-bold text-marine-light">= {kg(c.kg)}</p>
          </div>
          <div className="flex sm:flex-col gap-2">
            <button type="button" onClick={() => setVerCalculo((x) => !x)} className="px-4 py-2 rounded-lg border border-marine/30 bg-white text-sm font-bold text-marine">
              {verCalculo ? "Ocultar cálculo" : "Ver cálculo"}
            </button>
            {!enviada && (
              <button
                type="button"
                disabled={faltan.length > 0 || !puedeEnviar}
                title={!puedeEnviar ? motivoSinRol(ACCIONES.enviarRevisionDos) : faltan[0]}
                onClick={() => ejecutar(() => enviarARevision(f, usuarioRegistro(), new Date().toISOString()))}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
              >
                <Send className="w-4 h-4" /> Enviar a revisión
              </button>
            )}
          </div>
        </div>
        {verCalculo && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 flex flex-col gap-1">
            <p>
              <strong className="text-marine">m = d × V</strong> · m = gramos de producto; d = dosis en g/L; V = litros de mosto (base aprobada).
            </p>
            <p className="font-mono">
              m = {c.dosisGL === null ? "d" : formatear(c.dosisGL, 2, 2)} g/L × {c.volumenL === null ? "V" : formatear(c.volumenL, 2, 0)} L = {g(c.gramos)}
            </p>
            <p className="font-mono">kg = {g(c.gramos)} ÷ 1 000 = {kg(c.kg)}</p>
            <p className="text-xs text-slate-500">Si la dosis viniera en g/hL, se divide entre 100 para obtener g/L. {NOTA_CALCULO}</p>
          </div>
        )}

        {p && <AvisoParametrosPorCompletar faltantes={faltantesPerfil(PERFIL_DOSIFICACION, p)} accion="La autorización de la orden" />}

        <p className="text-sm font-bold text-marine-light">Orden de Dosificación</p>
        <Grilla>
          <Caja etiqueta="Tanque y contenido">
            {tanque?.codigo ?? "—"} · {f.identificacion.lotes.map((l) => l.codigoLote).join(", ") || "sin lotes"}
          </Caja>
          {enviada ? (
            <Caja etiqueta="Producto comercial y lote">
              {v.corrector || "—"}
              <span className="block text-xs font-medium text-slate-500">Lote {f.orden.loteProducto}</span>
            </Caja>
          ) : (
            <FormField label="Producto comercial y lote" required ayuda={v.corrector || "Sin corrector en el perfil"}>
              <StyledInput value={f.orden.loteProducto} onChange={(e) => { const t = e.target.value; set((x) => ({ ...x, orden: { ...x.orden, loteProducto: t } })); }} placeholder="Lote del producto que se usará" />
            </FormField>
          )}
          {f.solucion?.preparada && f.orden.loteProducto.trim() && f.orden.loteProducto.trim().toLowerCase() !== f.solucion.loteProducto.trim().toLowerCase() && (
            <div className="sm:col-span-2">
              <Aviso tono="alerta" titulo="El lote de la orden no es el lote ensayado">
                El ensayo usó el lote «{f.solucion.loteProducto}» (pantalla 6). Se considera el producto y formulación realmente ensayados: si cambia el corrector, se revisa el ensayo.
              </Aviso>
            </div>
          )}
          <Caja etiqueta="Mosto para preparación y receta">
            {c.mostoKg !== null ? `${kg(c.mostoKg)} de mosto (10 kg por kg de ácido)` : c.recetaAutorizada ? "—" : "La ficha no autoriza 10 kg/kg: según receta real"}
            <span className="block text-xs font-medium text-slate-500">{v.receta || "Receta por definir"} · en litros solo con densidad medida (pantalla 10)</span>
          </Caja>
          <Caja etiqueta="Punto, ritmo y equipo de incorporación">{v.incorporacion || "Por definir"}</Caja>
          <Caja etiqueta="Ciclo de mezcla">{v.mezcla || "Por definir"}</Caja>
          <Caja etiqueta="Control posterior">{v.controlPosterior || "Por definir"}</Caja>
        </Grilla>

        {faltan.length > 0 && !enviada && (
          <Aviso tono="alerta" titulo="Orden pendiente">
            <ul className="list-disc pl-5">
              {faltan.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Aviso>
        )}

        {enviada && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-bold text-marine-light">Revisión y autorización</p>
            <Grilla>
              <Caja etiqueta="Enviada a revisión">
                {f.orden.envio!.por.nombre} ({f.orden.envio!.por.rol})
                <span className="block text-xs font-medium text-slate-500">{textoFechaHora(localDeISO(f.orden.envio!.fecha))}</span>
              </Caja>
              <Caja etiqueta="Cálculo revisado (Calidad)" tono={revisada ? "ok" : "alerta"}>
                {revisada ? `${f.orden.revision!.firma.nombre} (${f.orden.revision!.firma.rol})` : f.orden.revision ? `Revisión anulada: cambió ${cambiosRev.join(", ")}` : "Pendiente"}
                {revisada && (
                  <span className="block text-xs font-medium opacity-80">
                    {textoFechaHora(localDeISO(f.orden.revision!.firma.fecha))}
                    {f.orden.revision!.nota ? ` · ${f.orden.revision!.nota}` : ""}
                  </span>
                )}
              </Caja>
              <Caja etiqueta="Orden autorizada (Enología)" tono={autorizada ? "ok" : "alerta"} span>
                {autorizada ? (
                  <>
                    <BadgeCheck className="inline w-5 h-5 -mt-1 mr-1" />
                    Autorizada por {f.orden.autorizacion!.firma.nombre} ({f.orden.autorizacion!.firma.rol}) · {textoFechaHora(localDeISO(f.orden.autorizacion!.firma.fecha))}
                  </>
                ) : (
                  "Pendiente de autorización"
                )}
              </Caja>
            </Grilla>
            {!revisada && <Revision f={f} onRevisar={(firma, nota) => ejecutar(() => revisarCalculo(f, { firma, nota }))} />}
            {revisada && !autorizada && <Autorizacion onAutorizar={(firma) => ejecutar(() => autorizarOrden(f, firma))} />}
            {autorizada && <AvisoEjecucion f={f} onIr={onIr} />}
          </div>
        )}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}

/** Aviso de la orden autorizada según el estado actual de la operación (no siempre «continúa con el pesaje»). */
function AvisoEjecucion({ f, onIr }: { f: FichaDosificacion; onIr?: (n: number) => void }) {
  const cierre = cierreDe(f).firma;
  const max = pantallaMaxima(f);
  const enlace = (n: number, texto: string) =>
    onIr && (
      <button type="button" onClick={() => onIr(n)} className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-marine underline underline-offset-2">
        {texto} <ArrowRight className="w-4 h-4" />
      </button>
    );
  if (cierre) {
    return (
      <Aviso tono="ok" titulo={`Orden ejecutada y operación cerrada · ${NOMBRE_DISPOSICION[cierre.disposicion]}`}>
        Cierre firmado por {cierre.firma.nombre} ({cierre.firma.rol}) · {textoFechaHora(localDeISO(cierre.firma.fecha))}. Siguiente etapa: {cierre.siguienteEtapa}.
        <span className="block">{enlace(14, "Ver el cierre (pantalla 14)")}</span>
      </Aviso>
    );
  }
  if (pesajeDe(f).pesajes.length > 0 || max > 10) {
    const est = estadoDerivado(f);
    return (
      <Aviso tono="info" titulo={`Orden en ejecución · ${est === "orden_autorizada" ? "pesaje en curso" : NOMBRE_ESTADO_DOSIFICACION[est]}`}>
        La operación sigue en la pantalla {max} · {PANTALLAS_DOSIFICACION[max - 1]}.
        <span className="block">{enlace(max, `Ir a la pantalla ${max}`)}</span>
      </Aviso>
    );
  }
  return <Aviso tono="ok" titulo="Orden autorizada: continúa con el pesaje y la preparación (pantalla 10)." />;
}

function Revision({ f, onRevisar }: { f: FichaDosificacion; onRevisar: (firma: ReturnType<typeof aFirmaRol>, nota: string) => void }) {
  const [comprobado, setComprobado] = useState(false);
  const [nota, setNota] = useState("");
  const [firma, setFirma] = useState(SIN_FIRMA);
  const c = calculoOrden(f);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Revisar el cálculo (Calidad)</p>
      <label className="flex items-start gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={comprobado} onChange={(e) => (setComprobado(e.target.checked), setFirma(SIN_FIRMA))} className="mt-1 w-4 h-4 accent-marine" />
        Comprobé dosis, unidades, volumen, masa ({formatear(c.gramos, 3, 0)} g) e historial de adiciones del tanque.
      </label>
      <HistorialAdiciones f={f} />
      <FormField label="Nota de la revisión">
        <StyledInput value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Opcional" />
      </FormField>
      <CampoFirma tipo="dosRevision" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
      <button type="button" disabled={!comprobado || !firma.nombre} onClick={() => onRevisar(aFirmaRol(firma), nota)} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Registrar revisión
      </button>
    </div>
  );
}

function Autorizacion({ onAutorizar }: { onAutorizar: (firma: ReturnType<typeof aFirmaRol>) => void }) {
  const [firma, setFirma] = useState(SIN_FIRMA);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Autorizar orden (solo Enología, después de la revisión)</p>
      <CampoFirma tipo="dosAutorizacion" valor={deFirma(aFirmaRol(firma))} onCambiar={setFirma} />
      <button type="button" disabled={!firma.nombre} onClick={() => onAutorizar(aFirmaRol(firma))} className="self-end px-6 py-3 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-200">
        Autorizar orden
      </button>
    </div>
  );
}
