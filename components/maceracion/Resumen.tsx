"use client";

import React from "react";
import { getElemento } from "@/lib/catalogos/almacen";
import { getUsuarios } from "@/lib/demo/usuarios";
import { avisoPrevio } from "@/lib/maceracion/perfil";
import { capacidad, ultimaRespuesta } from "@/lib/maceracion/reglas";
import { COMPROBACIONES } from "@/lib/maceracion/textos";
import { NOMBRE_ESTADO_MACERACION, type Maceracion } from "@/lib/maceracion/tipos";
import { textoDuracion } from "@/lib/operacion/perfiles";
import { formatear } from "@/lib/recepcion/validacion";
import { fechaHora } from "@/components/lote/InformeLote";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);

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
