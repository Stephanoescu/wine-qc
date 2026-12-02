"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { getUsuarios } from "@/lib/demo/usuarios";
import { avisoPrevio } from "@/lib/maceracion/perfil";
import { capacidad, ultimaRespuesta } from "@/lib/maceracion/reglas";
import { COMPROBACIONES } from "@/lib/maceracion/textos";
import { NOMBRE_DISPOSICION, NOMBRE_ESTADO_MACERACION, NOMBRE_RESULTADO, type Maceracion } from "@/lib/maceracion/tipos";
import { litros } from "@/lib/catalogos/reglas";
import { ultimaEvaluacion } from "@/lib/maceracion/flujo";
import { NOMBRE_EVALUACION_TEMPORAL, evaluarTiempo, horario, textoFechaHora, textoHora, textoMinutos } from "@/lib/maceracion/tiempo";
import { codigoEquipo, codigoTanque } from "./Comunes";
import { textoDuracion } from "@/lib/operacion/perfiles";
import { formatear } from "@/lib/recepcion/validacion";
import { fechaHora } from "@/components/lote/InformeLote";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);

/** Filas de las pantallas 04 a 07. */
function filasFlujo(m: Maceracion): [string, string][] {
  const i = m.inicio;
  const s = m.separacion;
  const v = m.parametros.perfil?.valores ?? {};
  if (!i.registro) return [["Inicio real", "Sin registrar"]];
  const h = horario(i.primerContacto, v);
  const cs = m.vigilancia.controles;
  const t = evaluarTiempo(i.primerContacto, s.fin, v);
  const ev = ultimaEvaluacion(m);
  const filas: [string, string][] = [
    ["Inicio real", i.desconocido ? `Desconocido · ${i.motivoDesconocido}` : `${textoFechaHora(i.primerContacto)} · ${i.fuente}`],
    ["Carga", `${textoHora(i.inicioCarga)} a ${textoHora(i.finCarga)} · ${L(litros(i.cantidadRealL))} · ${i.metodoMedicion}`],
    ["Prealerta / objetivo / máximo", h ? `${textoHora(h.prealerta, i.primerContacto)} / ${textoHora(h.objetivo, i.primerContacto)} / ${textoHora(h.maximo, i.primerContacto)}` : "—"],
    [
      "Controles de temperatura",
      `${cs.filter((c) => c.tipo === "control").length} registrados · ${cs.filter((c) => c.fueraDeRango).length} fuera de rango · ${cs.filter((c) => c.tipo === "no_realizado").length} no realizados`,
    ],
  ];
  if (s.registro) {
    filas.push(
      ["Decisión de Enología", s.decision.firma.nombre ? `${s.decision.texto} · ${s.decision.firma.nombre}` : "Sin decisión firmada"],
      ["Separación", `${codigoEquipo(s.equipoId)} → ${codigoTanque(s.receptorId)} · ${s.metodo} · ${textoFechaHora(s.inicio)} a ${textoFechaHora(s.fin)}`],
      ["Duración real", t.minutos === null ? "No acreditada" : `${textoMinutos(t.minutos)} (${t.minutos} min) · ${NOMBRE_EVALUACION_TEMPORAL[t.evaluacion]}`],
      ["Líquido / sólidos", `${L(litros(s.liquidoL))} → ${codigoTanque(s.receptorId)} / ${L(s.solidosL)}${s.solidosL ? ` → ${s.destinoSolidos}` : ""}`],
    );
  } else filas.push(["Fin físico", "Sin registrar"]);
  filas.push(["Evaluación", ev ? `${NOMBRE_RESULTADO[ev.resultado]} · ${NOMBRE_DISPOSICION[ev.disposicion]} · ${ev.firma.nombre}` : "Sin evaluar"]);
  return filas;
}

/** «Ver resumen»: lo guardado de la ficha. */
export function ResumenMaceracion({ m }: { m: Maceracion }) {
  const i = m.identificacion;
  const nombre = (id: string) => getUsuarios().find((u) => u.id === id)?.nombre ?? "—";
  const cod = (c: "tanques" | "equipos" | "productos" | "campanias", id: string) => {
    if (!id) return "—";
    const e = getElemento(c, id) as { codigo?: string; nombre?: string } | null;
    return e?.codigo ?? e?.nombre ?? "—";
  };
  const c = capacidad(m);
  const v = m.parametros.perfil?.valores ?? {};
  const filas: [string, string][] = [
    ["Estado", NOMBRE_ESTADO_MACERACION[m.estado]],
    ["Lote / variedad", `${i.codigoLote || "—"} · ${i.variedad || "—"}`],
    ["Entrega de trituración", i.entrega ? (i.entrega.tipo === "manual" ? i.entrega.referencia : i.entrega.descripcion) : "—"],
    ["Orden / producto", `${i.orden || "—"} · ${cod("productos", i.productoId)}`],
    ["Campaña / fecha", `${cod("campanias", i.campaniaId)} · ${i.fecha ? i.fecha.split("-").reverse().join("/") : "—"}${i.fechaConfirmada ? "" : " (sin confirmar)"}`],
    ["Tanque", `${cod("tanques", i.tanqueId)}${i.tanqueConfirmado ? " (confirmado)" : ""}`],
    ["Operario ejecutor / registra", `${nombre(i.ejecutorId)} · ${i.registradoPor.nombre}`],
    ["Identidad", i.identidadCoincide === null ? "—" : i.identidadCoincide ? "Coincide" : "No coincide"],
    ["Contacto previo", i.contactoPrevio ? `${i.contactoPrevio.fecha.split("-").reverse().join("/")} ${i.contactoPrevio.hora} · ${i.contactoPrevio.fuente}` : i.contactoExistente === false ? "No" : "—"],
    ["Perfil", m.parametros.perfil ? `${m.parametros.perfil.codigo} v${m.parametros.perfil.version}` : "Sin perfil aprobado"],
    ["Mín / obj / máx", m.parametros.perfil ? `${textoDuracion(v.tiempoMinimo ?? "", false)} / ${textoDuracion(v.tiempoObjetivo ?? "", false)} / ${textoDuracion(v.tiempoMaximo ?? "", false)}` : "—"],
    ["Aviso previo", m.parametros.perfil ? `${avisoPrevio(v) ?? "—"} min` : "—"],
    ["Límite real / contenido / carga", `${L(c.limite)} / ${L(c.contenido)} / ${L(c.carga)}`],
    ["Capacidad disponible", L(c.disponible)],
    ["Reserva", `${cod("equipos", m.parametros.reserva.equipoId)} → ${cod("tanques", m.parametros.reserva.receptorId)} · ${m.parametros.reserva.personal || "—"}${m.parametros.reserva.confirmacion.nombre ? ` · confirmó ${m.parametros.reserva.confirmacion.nombre}` : " · sin confirmar"}`],
    ...COMPROBACIONES.map((x): [string, string] => {
      const u = ultimaRespuesta(m, x.clave);
      return [x.texto, u ? `${u.respuesta ? "Sí" : "No"} · ${u.respuesta ? u.referencia : u.hallazgo}` : "Sin responder"];
    }),
    ["Preparación", m.preparacion.validacion ? `Validada por ${m.preparacion.validacion.por.nombre} · ${fechaHora(m.preparacion.validacion.fecha)}` : "Sin validar"],
    ...filasFlujo(m),
  ];
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-[14rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      {filas.map(([e, val]) => (
        <React.Fragment key={e}>
          <dt className="font-bold text-slate-500">{e}</dt>
          <dd className="text-marine font-medium">{val}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
