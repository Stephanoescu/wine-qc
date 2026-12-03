"use client";

import React from "react";
import { Timer } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { litros } from "@/lib/catalogos/reglas";
import { useActuando } from "@/lib/demo/usuarios";
import { faltantesContacto, inicioPropuesto, registrarContacto, type ResultadoAccion } from "@/lib/maceracion/flujo";
import { capacidad } from "@/lib/maceracion/reglas";
import { FUENTES_HORA, NOTA_PANTALLA_4 } from "@/lib/maceracion/textos";
import { horario, minutosEntre, textoFechaHora, textoHora, textoMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { CampoFechaHora, Caja, Grilla, contexto, entregaTrituracion, localDeISO } from "./Comunes";
import { GuiaMaceracion } from "./GuiaPantalla";
import { CorreccionesPantalla } from "./Correcciones";

type Set = (fn: (m: Maceracion) => Maceracion) => void;
export type Ejecutar = (accion: (m: Maceracion) => ResultadoAccion & { anular?: string[] }) => string | null;

const L = (t: string) => {
  const n = litros(t);
  return n === null ? "—" : `${formatear(n, 2, 0)} L`;
};

/** Prealerta / objetivo / máximo y mínimo, con fecha. */
export function TextoHorario({ inicio, valores }: { inicio: FechaHora; valores: Record<string, string> }) {
  const h = horario(inicio, valores);
  if (!h) return <>{inicio ? "Sin tiempos aprobados en el perfil" : "No calculable: inicio no acreditado"}</>;
  return (
    <>
      {textoHora(h.prealerta, inicio)} / {textoHora(h.objetivo, inicio)} / {textoHora(h.maximo, inicio)}
      <span className="block text-xs font-medium text-slate-500">
        Fin mínimo {textoHora(h.finMinimo, inicio)} · {textoFechaHora(h.objetivo).slice(0, 10)}
      </span>
    </>
  );
}

/** Tiempo desde el primer contacto: en vivo o, con el fin físico, la duración final. */
export function TextoTranscurrido({ m, reloj }: { m: Maceracion; reloj: FechaHora }) {
  const inicio = m.inicio.primerContacto;
  if (!inicio) return <>No acreditado (inicio desconocido)</>;
  if (m.separacion.registro) {
    return (
      <>
        {textoMinutos(minutosEntre(inicio, m.separacion.fin), true)} · terminó a las {textoHora(m.separacion.fin, inicio)}
      </>
    );
  }
  const d = minutosEntre(inicio, reloj);
  return <>{d === null ? "—" : `${textoMinutos(d, true)} · a las ${textoHora(reloj)}`}</>;
}

export function Pantalla4({ m, set, ejecutar }: { m: Maceracion; set: Set; ejecutar: Ejecutar }) {
  const reloj = useReloj();
  const actuando = useActuando();
  const i = m.inicio;
  const valores = m.parametros.perfil?.valores ?? {};
  const setI = (c: Partial<Maceracion["inicio"]>) => set((x) => ({ ...x, inicio: { ...x.inicio, ...c } }));
  const [error, setError] = React.useState<string | null>(null);

  if (i.registro) {
    const incs = getIncidencias().filter((x) => i.incidenciaIds.includes(x.id));
    return (
      <SectionCard title="Inicio real y carga" subtitle="Registrar el primer contacto del mosto con los hollejos." icon={Timer}>
        <div className="flex flex-col gap-5">
          <GuiaMaceracion pantalla={4} />
          <Aviso tono="ok" titulo={i.desconocido ? "Contacto registrado con inicio desconocido: duración no acreditada" : `En contacto desde ${textoFechaHora(i.primerContacto)}`} />
          <Grilla>
            <Caja etiqueta="Primer triturado (fecha y hora)" tono={i.desconocido ? "alerta" : "normal"}>
              {i.desconocido ? `Desconocido · ${i.motivoDesconocido}` : textoFechaHora(i.primerContacto)}
            </Caja>
            <Caja etiqueta="Fuente de la hora">
              {i.desconocido ? "—" : i.fuente}
              {!i.desconocido && i.detalleFuente && <span className="block text-xs font-medium text-slate-500">{i.detalleFuente}</span>}
            </Caja>
            <Caja etiqueta="Hora de digitación" auto>
              {textoFechaHora(localDeISO(i.registro.fecha))}
              <span className="block text-xs font-medium text-slate-500">
                {i.registro.por.nombre}
                {i.registro.por.rol ? ` (${i.registro.por.rol})` : ""}
              </span>
            </Caja>
            <Caja etiqueta="Inicio / fin de carga">
              {textoHora(i.inicioCarga, i.primerContacto || i.inicioCarga)} / {textoHora(i.finCarga, i.primerContacto || i.inicioCarga)}
            </Caja>
            <Caja etiqueta="Cantidad real y unidad">{L(i.cantidadRealL)}</Caja>
            <Caja etiqueta="Método de medición">{i.metodoMedicion}</Caja>
            <Caja etiqueta="Prealerta / objetivo / máximo" auto>
              <TextoHorario inicio={i.primerContacto} valores={valores} />
            </Caja>
            <Caja etiqueta="Tiempo desde primer contacto" auto>
              <TextoTranscurrido m={m} reloj={reloj} />
            </Caja>
            <Caja etiqueta="Cierre y venteos; lote separado" tono={i.cierreConfirmado ? "normal" : "alerta"}>
              {i.cierreConfirmado ? "Confirmados" : "No confirmados"}
            </Caja>
            <Caja etiqueta="Incidencias del registro" tono={incs.length ? "alerta" : "normal"}>
              {incs.length ? incs.map((x) => `${x.codigo} · ${x.hallazgo.tipo}`).join("; ") : "Ninguna"}
            </Caja>
          </Grilla>
          <p className="text-sm font-medium text-slate-500">{NOTA_PANTALLA_4}</p>
          <CorreccionesPantalla m={m} pantalla={4} ejecutar={ejecutar} />
        </div>
      </SectionCard>
    );
  }

  const propuesta = inicioPropuesto(m, entregaTrituracion(m));
  const previo = m.identificacion.contactoPrevio;
  const faltan = faltantesContacto(m, reloj);
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.registrarContactoMac);
  const c = capacidad(m);
  const real = litros(i.cantidadRealL);
  const transcurrido = i.primerContacto && !i.desconocido ? minutosEntre(i.primerContacto, reloj) : null;

  function registrar() {
    setError(ejecutar((x) => registrarContacto(x, contexto())));
  }

  return (
    <SectionCard title="Inicio real y carga" subtitle="Registrar el primer contacto del mosto con los hollejos." icon={Timer}>
      <div className="flex flex-col gap-5">
        <GuiaMaceracion pantalla={4} />
        {!m.preparacion.validacion && !previo && (
          <Aviso tono="alerta" titulo="La preparación no está validada">
            Si el contacto ya ocurrió, regístrelo igual: se guarda el hecho con la incidencia «Contacto no controlado» y se avisa a Calidad.
          </Aviso>
        )}
        {previo && <Aviso tono="info" titulo={`Inicio tomado del contacto registrado en la pantalla 01 (${textoFechaHora(`${previo.fecha}T${previo.hora}`)}).`} />}

        <label className="flex items-start gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={i.desconocido} onChange={(e) => setI({ desconocido: e.target.checked })} className="mt-1 w-4 h-4 accent-marine" disabled={!!previo} />
          No se conoce la hora del primer contacto (se registra una incidencia; la duración queda no acreditada, nunca se inventa la hora)
        </label>

        <Grilla>
          {i.desconocido ? (
            <div className="sm:col-span-2">
              <FormField label="Por qué no se conoce la hora" required>
                <StyledInput value={i.motivoDesconocido} onChange={(e) => setI({ motivoDesconocido: e.target.value })} placeholder="Ej.: el registro de trituración no indica la hora" />
              </FormField>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                {previo ? (
                  <Caja etiqueta="Primer triturado (fecha y hora)">{textoFechaHora(i.primerContacto)}</Caja>
                ) : (
                  <CampoFechaHora etiqueta="Primer triturado (fecha y hora)" requerido valor={i.primerContacto} onCambiar={(v) => setI({ primerContacto: v })} />
                )}
                {!previo && propuesta && propuesta.primerContacto !== i.primerContacto && (
                  <button type="button" onClick={() => setI(propuesta)} className="self-start text-xs font-bold text-gold-dark hover:underline text-left">
                    Usar la entrega de Trituración: {textoFechaHora(propuesta.primerContacto)}
                  </button>
                )}
              </div>
              <FormField label="Fuente de la hora" required>
                <div className="flex flex-col gap-2">
                  <select aria-label="Fuente de la hora" value={i.fuente} disabled={!!previo} onChange={(e) => setI({ fuente: e.target.value })} className={`${inputBaseClasses} py-2!`}>
                    <option value="" disabled>
                      Elija la fuente…
                    </option>
                    {FUENTES_HORA.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <StyledInput value={i.detalleFuente} disabled={!!previo} onChange={(e) => setI({ detalleFuente: e.target.value })} placeholder="Referencia del soporte (entrega, documento…)" />
                </div>
              </FormField>
            </>
          )}
          <Caja etiqueta="Hora de digitación" auto>
            Se guarda al registrar{reloj ? ` · ahora ${textoHora(reloj)}` : ""}
          </Caja>
          <div className="flex flex-col gap-3">
            <CampoFechaHora etiqueta="Inicio de carga" requerido valor={i.inicioCarga} onCambiar={(v) => setI({ inicioCarga: v })} ahora={reloj} />
            <CampoFechaHora etiqueta="Fin de carga" requerido valor={i.finCarga} onCambiar={(v) => setI({ finCarga: v })} ahora={reloj} />
          </div>
          <FormField label="Cantidad real y unidad" required ayuda={c.disponible !== null ? `Capacidad disponible (pantalla 02): ${formatear(c.disponible, 2, 0)} L` : undefined}>
            <NumeroInput unidad="L" value={i.cantidadRealL} onChange={(x) => setI({ cantidadRealL: x })} placeholder="Cantidad medida" />
          </FormField>
          <FormField label="Método de medición" required>
            <div className="flex flex-col gap-1">
              <StyledInput value={i.metodoMedicion} onChange={(e) => setI({ metodoMedicion: e.target.value })} placeholder="Ej.: regla del tanque, registro de carga" />
              {m.parametros.soporteCarga && i.metodoMedicion !== m.parametros.soporteCarga && (
                <button type="button" onClick={() => setI({ metodoMedicion: m.parametros.soporteCarga })} className="self-start text-xs font-bold text-gold-dark hover:underline text-left">
                  Usar el soporte de la pantalla 02: {m.parametros.soporteCarga}
                </button>
              )}
            </div>
          </FormField>
          <Caja etiqueta="Prealerta / objetivo / máximo" auto>
            <TextoHorario inicio={i.desconocido ? "" : i.primerContacto} valores={valores} />
          </Caja>
          <Caja etiqueta="Tiempo desde primer contacto" auto>
            {transcurrido === null ? "—" : `${textoMinutos(transcurrido, true)} · a las ${textoHora(reloj)}`}
          </Caja>
        </Grilla>
        {real !== null && c.disponible !== null && real > c.disponible && <Aviso tono="error" titulo={`La cantidad real (${L(i.cantidadRealL)}) supera la capacidad disponible: se registra con incidencia «Capacidad».`} />}

        <SiNo pregunta="¿Se confirmaron cierre y venteos, y el lote está separado?" value={i.cierreConfirmado} siEsBueno onChange={(v) => setI({ cierreConfirmado: v })} />

        {faltan.length > 0 && (
          <ul className="flex flex-col gap-1 p-3 rounded-xl bg-slate-100 border border-slate-200">
            {faltan.map((f) => (
              <li key={f} className="text-xs font-medium text-slate-600">
                • {f}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <p className="flex-1 text-sm font-medium text-slate-500">{NOTA_PANTALLA_4}</p>
          <button
            type="button"
            onClick={registrar}
            disabled={faltan.length > 0 || !permitido}
            title={!permitido ? motivoSinRol(ACCIONES.registrarContactoMac) : undefined}
            className="px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
          >
            Registrar contacto
          </button>
        </div>
        {!permitido && <p className="self-end text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.registrarContactoMac)} para registrar el contacto.</p>}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}
