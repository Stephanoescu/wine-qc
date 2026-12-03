"use client";

import React, { useState } from "react";
import { Split } from "lucide-react";
import { getCatalogo, getElemento } from "@/lib/catalogos/almacen";
import { litros, referenciaVigente } from "@/lib/catalogos/reglas";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { getUsuarios, useActuando } from "@/lib/demo/usuarios";
import { faltantesFin, registrarFinFisico, solidosRestantes } from "@/lib/maceracion/flujo";
import { DECISION_POR_DEFECTO, METODOS_SEPARACION, NOTA_PANTALLA_6 } from "@/lib/maceracion/textos";
import { NOMBRE_EVALUACION_TEMPORAL, evaluarTiempo, textoFechaHora, textoHora, textoMinutos, type EvaluacionTemporal } from "@/lib/maceracion/tiempo";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { litrosLibres } from "@/lib/movimientos/contenido";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { formatear } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { SelectorEquipo } from "@/components/catalogos/Selectores";
import { CampoFirma, SIN_FIRMA, aFirmaRol, deFirma } from "@/components/lote/CampoFirma";
import { fechaHora } from "@/components/lote/InformeLote";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { CampoFechaHora, Caja, Grilla, codigoEquipo, codigoTanque, contenidoActual, contexto, localDeISO } from "./Comunes";
import { GuiaMaceracion } from "./GuiaPantalla";
import { CorreccionesPantalla } from "./Correcciones";
import type { Ejecutar } from "./Pantalla4";

type Set = (fn: (m: Maceracion) => Maceracion) => void;
const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);
const signo = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)} min`);
const TONO: Record<EvaluacionTemporal, "ok" | "alerta" | "error"> = { dentro: "ok", antes: "alerta", despues: "error", no_acreditada: "alerta" };

export function Pantalla6({ m, set, ejecutar }: { m: Maceracion; set: Set; ejecutar: Ejecutar }) {
  const reloj = useReloj();
  const actuando = useActuando();
  const [error, setError] = useState<string | null>(null);
  const s = m.separacion;
  const valores = m.parametros.perfil?.valores ?? {};
  const inicio = m.inicio.primerContacto;
  const nombre = (id: string) => getUsuarios().find((u) => u.id === id)?.nombre ?? "—";

  if (s.registro) {
    const t = evaluarTiempo(inicio, s.fin, valores);
    const incs = getIncidencias().filter((x) => s.incidenciaIds.includes(x.id));
    // Incluye los anulados por una corrección (historial; nunca se borran).
    const movs = getMovimientos().filter((x) => s.movimientoIds.includes(x.id) || x.id.startsWith(`mac-${m.id}-`));
    const d = s.decision;
    return (
      <SectionCard title="Separación y fin físico" subtitle="Registrar la separación completa y calcular el tiempo real." icon={Split}>
        <div className="flex flex-col gap-5">
          <GuiaMaceracion pantalla={6} />
          <Grilla>
            <Caja etiqueta="Decisión de Enología" tono={d.firma.nombre ? "normal" : "alerta"}>
              {d.texto || "Sin decisión registrada"}
              {d.firma.nombre && (
                <span className="block text-xs font-medium text-slate-500">
                  {textoHora(d.hora, inicio)} · {d.firma.nombre} ({d.firma.rol}){d.motivo ? ` · ${d.motivo}` : ""}
                </span>
              )}
            </Caja>
            <Caja etiqueta="Equipo / receptor">
              {codigoEquipo(s.equipoId)} / {codigoTanque(s.receptorId)}
            </Caja>
            <Caja etiqueta="Inicio físico de separación">
              {textoFechaHora(s.inicio)}
              <span className="block text-xs font-medium text-slate-500">{s.metodo}</span>
            </Caja>
            <Caja etiqueta="Fin físico del contacto">
              {textoFechaHora(s.fin)}
              <span className="block text-xs font-medium text-slate-500">
                Verificó {nombre(s.verificadorId)} · digitado {textoFechaHora(localDeISO(s.registro.fecha))}
              </span>
            </Caja>
            <Caja etiqueta="Separación completa">{s.completa ? "Sí" : "No"}</Caja>
            <Caja etiqueta="Duración real" auto>
              {t.minutos === null ? "No acreditada" : `${textoMinutos(t.minutos)} (${t.minutos} min)`}
              {t.minutos !== null && <span className="block text-xs font-medium text-slate-500">{textoHora(s.fin, inicio)} − {textoHora(inicio)}</span>}
            </Caja>
            <Caja etiqueta="Diferencia frente al objetivo" auto>
              {signo(t.diferencia)}
            </Caja>
            <Caja etiqueta="Evaluación temporal" tono={TONO[t.evaluacion]}>
              {NOMBRE_EVALUACION_TEMPORAL[t.evaluacion]}
              <span className="block text-xs font-medium opacity-80">{t.motivo}</span>
            </Caja>
            <Caja etiqueta="Entrega y limpieza" span>
              Líquido {L(litros(s.liquidoL))} → {codigoTanque(s.receptorId)} ({s.fuenteLiquido})
              <span className="block">
                Sólidos {L(s.solidosL)}
                {s.solidosL ? ` → ${s.destinoSolidos} (responsable: ${s.responsableSolidos})` : ""}
              </span>
              {s.limpieza && <span className="block">Limpieza posterior: {s.limpieza}</span>}
            </Caja>
          </Grilla>
          {movs.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-bold text-marine-light">Movimientos de tanque generados</p>
              <ul className="text-sm text-slate-700">
                {movs.map((x) => (
                  <li key={x.id}>
                    {codigoTanque(x.tanqueId)} · {x.tipo === "entrada" ? "Entrada" : "Salida"} {L(x.litros)} · {x.origen.detalle}
                    {x.anulado ? " (anulado)" : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {incs.length > 0 && <Aviso tono="alerta" titulo={`Incidencias del fin físico: ${incs.map((x) => `${x.codigo} · ${x.hallazgo.tipo}`).join("; ")}`}>La evaluación de Calidad (pantalla 07) es obligatoria.</Aviso>}
          <p className="text-sm font-medium text-slate-500">{NOTA_PANTALLA_6}</p>
          <CorreccionesPantalla m={m} pantalla={6} ejecutar={ejecutar} />
        </div>
      </SectionCard>
    );
  }

  const setS = (c: Partial<Maceracion["separacion"]>) => set((x) => ({ ...x, separacion: { ...x.separacion, ...c } }));
  const setDecision = (c: Partial<Maceracion["separacion"]["decision"]>) =>
    set((x) => ({ ...x, separacion: { ...x.separacion, decision: { ...x.separacion.decision, ...c, ...("firma" in c ? {} : { firma: aFirmaRol(SIN_FIRMA) }) } } }));
  const contenido = contenidoActual(m.identificacion.tanqueId);
  const liq = litros(s.liquidoL);
  const sol = solidosRestantes(contenido, liq);
  const t = evaluarTiempo(inicio, s.fin, valores);
  const faltan = faltantesFin(m, reloj, contenido);
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.registrarFinMac);
  const equipo = s.equipoId ? getElemento("equipos", s.equipoId) : null;
  const limpieza = equipo ? referenciaVigente(equipo, "limpieza", fechaLocalHoy()) : null;
  const receptor = s.receptorId ? getElemento("tanques", s.receptorId) : null;
  const libres = receptor ? litrosLibres(receptor, contenidoActual(receptor.id)) : null;
  const receptores = getCatalogo("tanques").filter((x) => x.activo && !x.fueraDeServicio && x.id !== m.identificacion.tanqueId);
  const usuarios = getUsuarios().filter((u) => u.activo);

  function registrar() {
    const u = actuando?.usuario;
    setError(
      ejecutar((x) =>
        registrarFinFisico(x, {
          ...contexto(),
          contenidoTanqueL: contenidoActual(x.identificacion.tanqueId),
          codigoTanque: codigoTanque(x.identificacion.tanqueId),
          codigoReceptor: codigoTanque(x.separacion.receptorId),
          usuario: { ...(u ? { id: u.id } : {}), nombre: u?.nombre ?? "", rol: actuando?.rol ?? "" },
        }),
      ),
    );
  }

  return (
    <SectionCard title="Separación y fin físico" subtitle="Registrar la separación completa y calcular el tiempo real." icon={Split}>
      <div className="flex flex-col gap-5">
        <GuiaMaceracion pantalla={6} />

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
          <p className="text-sm font-bold text-marine-light">Decisión de Enología</p>
          <Grilla>
            <FormField label="Decisión" required>
              <div className="flex flex-col gap-1">
                <StyledInput value={s.decision.texto} onChange={(e) => setDecision({ texto: e.target.value })} placeholder={DECISION_POR_DEFECTO} />
                {!s.decision.texto && (
                  <button type="button" onClick={() => setDecision({ texto: DECISION_POR_DEFECTO })} className="self-start text-xs font-bold text-gold-dark hover:underline">
                    Usar: {DECISION_POR_DEFECTO}
                  </button>
                )}
              </div>
            </FormField>
            <CampoFechaHora etiqueta="Hora de la decisión" requerido valor={s.decision.hora} onCambiar={(v) => setDecision({ hora: v })} ahora={reloj} />
            <div className="sm:col-span-2">
              <FormField label="Motivo (controles y disponibilidad revisados)">
                <StyledInput value={s.decision.motivo} onChange={(e) => setDecision({ motivo: e.target.value })} placeholder="Ej.: controles conformes; equipo y receptor disponibles" />
              </FormField>
            </div>
          </Grilla>
          <CampoFirma tipo="macDecision" valor={deFirma(s.decision.firma)} onCambiar={(f) => setDecision({ firma: aFirmaRol(f) })} />
          {!s.decision.firma.nombre && <p className="text-xs text-slate-500">Sin la decisión firmada, el fin físico se registra igual, con una incidencia «Omisión».</p>}
        </div>

        <Grilla>
          <FormField label="Equipo de separación" required ayuda={limpieza ? (limpieza.estado.vigente ? `Limpieza vigente: ${limpieza.ref?.codigo}` : "Limpieza no vigente en el catálogo") : "De la reserva (pantalla 02)"}>
            <SelectorEquipo valor={s.equipoId} onCambiar={(e) => setS({ equipoId: e?.id ?? "" })} tipos={["separacion_prensa"]} etiqueta="Equipo de separación" />
          </FormField>
          <FormField label="Tanque receptor" required ayuda={libres !== null ? `Espacio libre según movimientos: ${L(libres)}` : undefined}>
            <select aria-label="Tanque receptor" value={s.receptorId} onChange={(e) => setS({ receptorId: e.target.value })} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Elija el receptor…
              </option>
              {receptores.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.codigo} · {x.ubicacion}
                </option>
              ))}
            </select>
          </FormField>
          <div className="flex flex-col gap-3">
            <CampoFechaHora etiqueta="Inicio físico de separación" requerido valor={s.inicio} onCambiar={(v) => setS({ inicio: v })} ahora={reloj} />
            <select aria-label="Método de separación" value={s.metodo} onChange={(e) => setS({ metodo: e.target.value })} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Método…
              </option>
              {METODOS_SEPARACION.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-3">
            <CampoFechaHora etiqueta="Fin físico del contacto" requerido valor={s.fin} onCambiar={(v) => setS({ fin: v })} ahora={reloj} />
            <select aria-label="Verificador del fin físico" value={s.verificadorId} onChange={(e) => setS({ verificadorId: e.target.value })} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Verificado por…
              </option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre} — {u.roles.join(", ")}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <SiNo pregunta="Separación completa (no queda material en contacto en este ID)" value={s.completa} siEsBueno onChange={(v) => setS({ completa: v })} />
          </div>
          <Caja etiqueta="Duración real" auto>
            {t.minutos === null ? "—" : `${textoMinutos(t.minutos)} (${t.minutos} min)`}
          </Caja>
          <Caja etiqueta="Diferencia frente al objetivo" auto>
            {signo(t.diferencia)}
          </Caja>
          <Caja etiqueta="Evaluación temporal" tono={s.fin ? TONO[t.evaluacion] : "normal"} span>
            {s.fin ? `${NOMBRE_EVALUACION_TEMPORAL[t.evaluacion]} · ${t.motivo}` : "Se calcula con el fin físico"}
          </Caja>
        </Grilla>
        {s.completa === false && <Aviso tono="alerta" titulo="Separación incompleta: el conteo sigue abierto">No se cierra el reloj hasta que el líquido y los sólidos queden separados.</Aviso>}

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
          <p className="text-sm font-bold text-marine-light">Entrega y limpieza</p>
          <p className="text-xs text-slate-500">
            Contenido de {codigoTanque(m.identificacion.tanqueId)} según movimientos: <strong>{L(contenido)}</strong>. El líquido declarado sale hacia el receptor; con la separación completa, el resto sale como sólidos.
          </p>
          <Grilla>
            <FormField label="Líquido entregado al receptor (L)" required>
              <NumeroInput unidad="L" value={s.liquidoL} onChange={(x) => setS({ liquidoL: x })} placeholder="Cantidad medida" />
            </FormField>
            <FormField label="Fuente del volumen" required>
              <StyledInput value={s.fuenteLiquido} onChange={(e) => setS({ fuenteLiquido: e.target.value })} placeholder="Ej.: regla del receptor, contador" />
            </FormField>
            <Caja etiqueta="Sólidos (resto del tanque)" auto>
              {liq === null ? "—" : sol === null ? "El líquido supera el contenido" : L(sol)}
            </Caja>
            <FormField label="Destino de los sólidos" required={!!sol}>
              <StyledInput value={s.destinoSolidos} onChange={(e) => setS({ destinoSolidos: e.target.value })} placeholder="Ej.: prensa, compostaje" />
            </FormField>
            <FormField label="Responsable de los sólidos" required={!!sol}>
              <StyledInput value={s.responsableSolidos} onChange={(e) => setS({ responsableSolidos: e.target.value })} placeholder="Nombre" />
            </FormField>
            <FormField label="Limpieza posterior (registro Anexo C)">
              <StyledInput value={s.limpieza} onChange={(e) => setS({ limpieza: e.target.value })} placeholder="Ej.: código del registro de limpieza" />
            </FormField>
          </Grilla>
          {libres !== null && liq !== null && liq > libres && <Aviso tono="alerta" titulo={`El líquido (${L(liq)}) supera el espacio libre del receptor (${L(libres)}).`} />}
        </div>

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
          <p className="flex-1 text-sm font-medium text-slate-500">{NOTA_PANTALLA_6}</p>
          <button
            type="button"
            onClick={registrar}
            disabled={faltan.length > 0 || !permitido}
            title={!permitido ? motivoSinRol(ACCIONES.registrarFinMac) : undefined}
            className="px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
          >
            Registrar fin físico
          </button>
        </div>
        {!permitido && <p className="self-end text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.registrarFinMac)} para registrar el fin físico.</p>}
        {error && <Aviso tono="error" titulo={error} />}
        {s.decision.firma.fecha && <p className="text-[11px] text-slate-400">Decisión firmada {fechaHora(s.decision.firma.fecha)}</p>}
      </div>
    </SectionCard>
  );
}
