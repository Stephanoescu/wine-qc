"use client";
// ============================================================
// Informe imprimible de una ficha de maceración (bloques A–H de la
// guía), con la copia del perfil usado, el historial de correcciones,
// las marcas DEMO / «No aplica» y exportación CSV de sus registros.
// ============================================================
import React from "react";
import { AlertOctagon, Bell, ClipboardList, FileText, FlaskConical, PencilLine, Settings2, Split, Thermometer, Timer } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { getUsuarios } from "@/lib/demo/usuarios";
import { NOMBRE_ALERTA, textoEstadoAlerta, type AlertaMaceracion } from "@/lib/maceracion/alertas";
import { evaluacionDesactualizada } from "@/lib/maceracion/enmiendas";
import { COLUMNAS_ALERTAS, COLUMNAS_CONTROLES, COLUMNAS_INCIDENCIAS } from "@/lib/maceracion/exportar";
import { controlesOrdenados } from "@/lib/maceracion/flujo";
import { evaluarMetanol, ultimoMetanol, REFERENCIA_METANOL } from "@/lib/maceracion/metanol";
import { PERFIL_MACERACION } from "@/lib/maceracion/perfil";
import { COMPROBACIONES, TITULO_MACERACION } from "@/lib/maceracion/textos";
import { NOMBRE_EVALUACION_TEMPORAL, evaluarTiempo, horario, textoFechaHora, textoHora, textoMinutos } from "@/lib/maceracion/tiempo";
import { ETAPA_MUESTREO_METANOL, NOMBRE_DISPOSICION, NOMBRE_ESTADO_MACERACION, NOMBRE_ESTADO_METANOL, NOMBRE_RESULTADO, type Maceracion } from "@/lib/maceracion/tipos";
import type { Movimiento } from "@/lib/movimientos/tipos";
import { NOMBRE_ESTADO_INCIDENCIA, type Incidencia } from "@/lib/operacion/incidencias";
import type { Relevo } from "@/lib/operacion/relevos";
import { litros } from "@/lib/catalogos/reglas";
import { formatear } from "@/lib/recepcion/validacion";
import { BotonCSV } from "@/components/operacion/Basicos";
import { HistorialEnmiendas } from "@/components/operacion/Enmiendas";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { codigoEquipo, codigoTanque, localDeISO } from "./Comunes";
import { textoResultadoMetanol } from "./Metanol";

const L = (t: string | number | null | undefined) => {
  const n = typeof t === "number" ? t : litros(t ?? "");
  return n === null ? "—" : `${formatear(n, 2, 0)} L`;
};
const iso = (x: string | undefined) => (x ? textoFechaHora(localDeISO(x)) : "—");
const v = (x: string | null | undefined) => (x && x.trim() ? x : "—");

function Bloque({ letra, titulo, icon: Icon, children }: { letra: string; titulo: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm print:shadow-none print:break-inside-avoid-page">
      <div className="flex items-center gap-2 px-4 sm:px-5 py-3 border-b border-slate-100 bg-slate-50">
        <span className="w-6 h-6 rounded-md bg-marine text-white text-xs font-black flex items-center justify-center">{letra}</span>
        <Icon className="w-4 h-4 text-gold-dark" />
        <h3 className="text-sm font-bold text-marine">{titulo}</h3>
      </div>
      <div className="p-4 sm:p-5 flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Datos({ filas }: { filas: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
      {filas.map(([k, x]) => (
        <div key={k} className="flex flex-col min-w-0">
          <dt className="text-[11px] font-black uppercase tracking-wider text-slate-500">{k}</dt>
          <dd className="font-medium text-marine break-words">{x}</dd>
        </div>
      ))}
    </dl>
  );
}

function Tabla({ cabeceras, filas, vacio }: { cabeceras: string[]; filas: React.ReactNode[][]; vacio: string }) {
  if (!filas.length) return <p className="text-sm font-medium text-slate-500">{vacio}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
            {cabeceras.map((c) => (
              <th key={c} className="px-3 py-2">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {filas.map((f, i) => (
            <tr key={i} className="align-top">
              {f.map((c, j) => (
                <td key={j} className="px-3 py-2">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const NoAplica = ({ texto }: { texto: string }) => <p className="text-sm font-bold text-slate-500">No aplica · {texto}</p>;

export function InformeMaceracion({ m, incidencias, relevos, alertas, movimientos }: { m: Maceracion; incidencias: Incidencia[]; relevos: Relevo[]; alertas: AlertaMaceracion[]; movimientos: Movimiento[] }) {
  const id = m.identificacion;
  const p = m.parametros;
  const i = m.inicio;
  const s = m.separacion;
  const cancelada = m.estado === "cancelada";
  const nombre = (uid: string) => getUsuarios().find((u) => u.id === uid)?.nombre ?? "—";
  const valores = p.perfil?.valores ?? {};
  const h = i.registro ? horario(i.primerContacto, valores) : null;
  const t = s.registro ? evaluarTiempo(i.primerContacto, s.fin, valores) : null;
  const controles = controlesOrdenados(m);
  const met = ultimoMetanol(m);
  const ev = evaluarMetanol(met);
  const producto = id.productoId ? getElemento("productos", id.productoId)?.nombre : "";
  const campania = id.campaniaId ? getElemento("campanias", id.campaniaId)?.nombre : "";
  const sinContacto = cancelada ? "ficha cancelada sin contacto" : "aún no registrado";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-black uppercase tracking-wider text-gold-dark">{TITULO_MACERACION} · Informe de la ficha</p>
        <h1 className="text-2xl font-black text-marine flex flex-wrap items-center gap-2">
          {m.codigo} · {id.codigoLote} <EtiquetaDemo de={m} />
        </h1>
        <p className="text-sm font-medium text-slate-600">
          Estado: <strong>{NOMBRE_ESTADO_MACERACION[m.estado]}</strong> · Tanque {codigoTanque(id.tanqueId)} · actualizado {iso(m.updatedAt)}
        </p>
        {m.demo && <p className="text-xs font-bold text-fuchsia-800">DEMO — valores ficticios</p>}
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        <BotonCSV nombre={`${m.codigo}-controles`} columnas={COLUMNAS_CONTROLES} filas={controles} etiqueta="CSV controles" />
        <BotonCSV nombre={`${m.codigo}-alertas`} columnas={COLUMNAS_ALERTAS} filas={alertas} etiqueta="CSV alertas" />
        <BotonCSV nombre={`${m.codigo}-incidencias`} columnas={COLUMNAS_INCIDENCIAS} filas={incidencias} etiqueta="CSV incidencias" />
      </div>

      <Bloque letra="A" titulo="Identificación" icon={FileText}>
        <Datos
          filas={[
            ["Lote", `${id.codigoLote} · ${v(id.variedad)}`],
            ["Orden", v(id.orden)],
            ["Producto / campaña", `${v(producto)} / ${v(campania)}`],
            ["Fecha", v(id.fecha)],
            ["Tanque de maceración", codigoTanque(id.tanqueId)],
            ["Ejecutor", nombre(id.ejecutorId)],
            ["Entrega vinculada", id.entrega ? (id.entrega.tipo === "trituracion" ? id.entrega.descripcion : `Manual · ${id.entrega.referencia}`) : "—"],
            ["Registrado por", `${id.registradoPor.nombre}${id.registradoPor.rol ? ` (${id.registradoPor.rol})` : ""} · ${iso(m.creadoEn)}`],
            ["Contacto previo a la preparación", id.contactoPrevio ? `${id.contactoPrevio.fecha} ${id.contactoPrevio.hora} · ${id.contactoPrevio.fuente}` : "No"],
          ]}
        />
        {cancelada && m.cancelacion && <p className="text-sm font-bold text-red-700">Cancelada: {m.cancelacion.motivo} · {m.cancelacion.por.nombre} · {iso(m.cancelacion.fecha)}</p>}
      </Bloque>

      <Bloque letra="B" titulo="Parámetros, capacidad y preparación" icon={Settings2}>
        <Datos
          filas={[
            ["Perfil usado", p.perfil ? `${p.perfil.codigo} v${p.perfil.version}${p.perfil.aprobacion ? ` · aprobado por ${p.perfil.aprobacion.nombre}` : ""}` : "Sin perfil"],
            ["Límite real del tanque", `${L(p.limiteRealL)}${p.limiteRealFuente ? ` (${p.limiteRealFuente})` : ""}`],
            ["Contenido existente / carga prevista", `${L(p.contenidoExistenteL)} / ${L(p.cargaPrevistaL)}`],
            ["Reserva (equipo / receptor)", `${codigoEquipo(p.reserva.equipoId)} / ${codigoTanque(p.reserva.receptorId)}`],
            ["Personal", v(p.reserva.personal)],
            ["Confirmó la reserva", p.reserva.confirmacion.nombre ? `${p.reserva.confirmacion.nombre} (${p.reserva.confirmacion.rol})` : "—"],
            ["Preparación validada", m.preparacion.validacion ? `${m.preparacion.validacion.por.nombre} · ${iso(m.preparacion.validacion.fecha)}` : "No"],
            ["Pruebas de alarma", m.preparacion.pruebasAlarma.length ? m.preparacion.pruebasAlarma.map((x) => `${iso(x.fecha)} ${x.recibido ? "recibida" : "no recibida"}`).join("; ") : "—"],
          ]}
        />
        <Tabla
          cabeceras={["Comprobación", "Respuestas (se conservan todas)"]}
          vacio="Sin comprobaciones."
          filas={COMPROBACIONES.map((c) => {
            const rs = m.preparacion.respuestas[c.clave] ?? [];
            return [
              c.texto,
              rs.length ? (
                <ul className="flex flex-col gap-0.5">
                  {rs.map((r) => (
                    <li key={r.id} className={r.respuesta ? "" : "font-bold text-red-700"}>
                      {r.respuesta ? "Sí" : "No"}
                      {r.referencia ? ` · ${r.referencia}` : ""}
                      {r.hallazgo ? ` · ${r.hallazgo}` : ""} · {r.por.nombre} · {iso(r.fecha)}
                    </li>
                  ))}
                </ul>
              ) : (
                "—"
              ),
            ];
          })}
        />
      </Bloque>

      <Bloque letra="C" titulo="Inicio real y carga" icon={Timer}>
        {!i.registro ? (
          <NoAplica texto={sinContacto} />
        ) : (
          <Datos
            filas={[
              ["Primer contacto", i.desconocido ? `Desconocido · ${i.motivoDesconocido}` : textoFechaHora(i.primerContacto)],
              ["Fuente de la hora", i.desconocido ? "—" : `${v(i.fuente)}${i.detalleFuente ? ` · ${i.detalleFuente}` : ""}`],
              ["Inicio / fin de carga", `${textoFechaHora(i.inicioCarga)} / ${textoFechaHora(i.finCarga)}`],
              ["Cantidad real", `${L(i.cantidadRealL)} · ${v(i.metodoMedicion)}`],
              ["Cierre y venteos; lote separado", i.cierreConfirmado ? "Confirmados" : "No confirmados"],
              ["Digitado", `${i.registro.por.nombre} · ${iso(i.registro.fecha)}`],
              ["Prealerta / objetivo / máximo", h ? `${textoHora(h.prealerta, i.primerContacto)} / ${textoHora(h.objetivo, i.primerContacto)} / ${textoHora(h.maximo, i.primerContacto)}` : "—"],
            ]}
          />
        )}
      </Bloque>

      <Bloque letra="D" titulo="Incidencias y relevos" icon={AlertOctagon}>
        <Tabla
          cabeceras={["Código", "Tipo", "Hecho", "Acción inmediata", "Estado"]}
          vacio="Sin incidencias."
          filas={incidencias.map((x) => [<strong key="c">{x.codigo}</strong>, x.hallazgo.tipo, `${x.hallazgo.hecho} (${iso(x.fechaHecho)})`, v(x.hallazgo.accionInmediata), NOMBRE_ESTADO_INCIDENCIA[x.estado]])}
        />
        <Tabla
          cabeceras={["Hora", "Entrega → recibe", "Último control", "Próxima acción / pendientes", "Recepción"]}
          vacio="Sin relevos."
          filas={relevos.map((r) => [iso(r.hora), `${r.saliente.nombre} → ${r.entrante.nombre}`, v(r.ultimoControl), `${r.proximaAccion}${r.pendientes ? ` · ${r.pendientes}` : ""}`, r.recepcion ? `Confirmada ${iso(r.recepcion.fecha)}` : "Sin confirmar"])}
        />
      </Bloque>

      <Bloque letra="E" titulo="Vigilancia: controles y alertas" icon={Thermometer}>
        {!i.registro ? (
          <NoAplica texto={sinContacto} />
        ) : (
          <>
            <Tabla
              cabeceras={["Previsto", "Real", "Temperatura", "Punto / instrumento", "Condición", "Registró"]}
              vacio="Sin controles registrados."
              filas={controles.map((c) => [
                textoHora(c.previsto, i.primerContacto) || "—",
                textoHora(c.real, i.primerContacto),
                c.tipo === "no_realizado" ? <span className="font-bold text-red-700">No realizado · {c.motivo}</span> : <span className={c.fueraDeRango ? "font-bold text-red-700" : ""}>{c.temperaturaC} °C{c.fueraDeRango ? " · fuera de rango" : ""}{c.recontrolDe ? " · recontrol" : ""}</span>,
                `${v(c.punto)} / ${v(c.instrumentoCodigo)}`,
                `${v(c.condicion)}${c.detalleCondicion ? `: ${c.detalleCondicion}` : ""}`,
                `${c.registro.por.nombre} · ${iso(c.registro.fecha)}`,
              ])}
            />
            <Tabla
              cabeceras={["Alerta", "Prevista", "Emitida", "Estado", "Atención"]}
              vacio="Sin alertas emitidas."
              filas={alertas.map((a) => [
                <span key="n" className="inline-flex items-center gap-1 font-bold">
                  <Bell className="w-3 h-3" />
                  {NOMBRE_ALERTA[a.tipo]}
                </span>,
                textoFechaHora(a.previsto),
                `${textoHora(a.emitida.fecha)}${a.emitida.tardeMin >= 2 ? ` (tardío +${a.emitida.tardeMin} min)` : ""}`,
                `${textoEstadoAlerta(a)}${a.vista ? ` · vista ${a.vista.por.nombre}` : ""}${a.cerrada ? ` · ${a.cerrada.motivo}` : ""}`,
                a.atendida
                  ? `${a.atendida.responsable} · ${iso(a.atendida.fecha)}${a.atendida.equipo !== null ? ` · equipo ${a.atendida.equipo ? "Sí" : "No"}, receptor ${a.atendida.receptor ? "Sí" : "No"}, personal ${a.atendida.personal ? "Sí" : "No"}` : ""}${a.atendida.nota ? ` · ${a.atendida.nota}` : ""}`
                  : "—",
              ])}
            />
          </>
        )}
      </Bloque>

      <Bloque letra="F" titulo="Separación, fin físico y movimientos" icon={Split}>
        {!s.registro ? (
          <NoAplica texto={cancelada ? sinContacto : "fin físico aún no registrado"} />
        ) : (
          <>
            <Datos
              filas={[
                ["Decisión de Enología", s.decision.firma.nombre ? `${s.decision.texto} · ${s.decision.firma.nombre} (${s.decision.firma.rol}) · ${textoFechaHora(s.decision.hora)}` : "Sin decisión registrada"],
                ["Equipo / receptor", `${codigoEquipo(s.equipoId)} / ${codigoTanque(s.receptorId)}`],
                ["Inicio de separación / método", `${textoFechaHora(s.inicio)} · ${v(s.metodo)}`],
                ["Fin físico", `${textoFechaHora(s.fin)} · verificó ${nombre(s.verificadorId)}`],
                ["Separación completa", s.completa ? "Sí" : "No"],
                ["Duración real", t?.minutos == null ? "No acreditada" : `${textoMinutos(t.minutos)} (${t.minutos} min)`],
                ["Evaluación temporal", t ? `${NOMBRE_EVALUACION_TEMPORAL[t.evaluacion]} · ${t.motivo}` : "—"],
                ["Líquido → receptor", `${L(s.liquidoL)} → ${codigoTanque(s.receptorId)} (${v(s.fuenteLiquido)})`],
                ["Sólidos", `${L(s.solidosL)}${s.solidosL ? ` → ${s.destinoSolidos} (${s.responsableSolidos})` : ""}`],
                ["Limpieza posterior", v(s.limpieza)],
              ]}
            />
            <Tabla
              cabeceras={["Tanque", "Movimiento", "Litros", "Detalle", "Estado"]}
              vacio="Sin movimientos."
              filas={movimientos.map((x) => [codigoTanque(x.tanqueId), x.tipo === "entrada" ? "Entrada" : "Salida", L(x.litros), x.origen.detalle, x.anulado ? <span className="font-bold text-red-700">Anulado · {x.anulado.motivo}</span> : "Vigente"])}
            />
          </>
        )}
      </Bloque>

      <Bloque letra="G" titulo="Evaluación de Calidad" icon={ClipboardList}>
        {evaluacionDesactualizada(m) && <p className="text-sm font-bold text-amber-800">Hay correcciones posteriores a la evaluación vigente: falta una nueva evaluación de Calidad.</p>}
        <Tabla
          cabeceras={["Fecha", "Resultado", "Disposición", "Fundamento", "Seguimiento", "Firma"]}
          vacio={s.registro ? "Pendiente de evaluación." : "No aplica · fin físico aún no registrado."}
          filas={m.evaluaciones.map((e, k) => [
            `${iso(e.fecha)}${k === m.evaluaciones.length - 1 ? " (vigente)" : ""}`,
            NOMBRE_RESULTADO[e.resultado],
            NOMBRE_DISPOSICION[e.disposicion],
            e.fundamento,
            `${v(e.responsableSeguimiento)}${e.seguimiento ? ` · ${e.seguimiento}` : ""}`,
            `${e.firma.nombre} (${e.firma.rol})`,
          ])}
        />
      </Bloque>

      <Bloque letra="H" titulo="Seguimiento del metanol" icon={FlaskConical}>
        <Datos
          filas={[
            ["Estado", met ? NOMBRE_ESTADO_METANOL[met.estado] : "Pendiente"],
            ["Resultado vigente", textoResultadoMetanol(met)],
            ["Especificación y evaluación", `${met?.especificacion ? `Máx. ${met.especificacion} mg/L` : "Sin definir"} · ${ev.texto}`],
            ["Muestra", ETAPA_MUESTREO_METANOL],
          ]}
        />
        <Tabla
          cabeceras={["Muestra", "Estado", "Resultado", "Muestreo", "Informe", "Registró"]}
          vacio="Sin muestras registradas."
          filas={m.metanol.map((r) => [
            `${r.idMuestra} · ${r.volumenMl} mL`,
            `${NOMBRE_ESTADO_METANOL[r.estado]}${r.observacion ? ` · ${r.observacion}` : ""}`,
            textoResultadoMetanol(r),
            `${r.muestreo.punto} · ${textoFechaHora(r.muestreo.fecha)} · ${r.muestreo.muestreador}`,
            r.informe ? `${r.informe} · ${r.metodo} · ${r.laboratorio} · ${r.fechaAnalisis}` : "—",
            `${r.registro.por.nombre} · ${iso(r.registro.fecha)}`,
          ])}
        />
        <p className="text-xs text-slate-500">{REFERENCIA_METANOL}</p>
      </Bloque>

      <Bloque letra="+" titulo="Copia del perfil usado" icon={Settings2}>
        {!p.perfil ? (
          <NoAplica texto="sin perfil cargado" />
        ) : (
          <Tabla
            cabeceras={["Parámetro", "Valor"]}
            vacio=""
            filas={PERFIL_MACERACION.campos.map((c) => [c.etiqueta, valores[c.clave]?.trim() ? `${valores[c.clave]}${c.unidad ? ` ${c.unidad}` : c.tipo === "minutos" || c.tipo === "duracion" ? " min" : ""}` : "Por definir"])}
          />
        )}
      </Bloque>

      <Bloque letra="+" titulo="Historial de correcciones" icon={PencilLine}>
        <HistorialEnmiendas enmiendas={m.enmiendas ?? []} />
      </Bloque>
    </div>
  );
}
