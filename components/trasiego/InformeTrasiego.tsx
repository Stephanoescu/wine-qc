"use client";
// ============================================================
// Informe imprimible de una ficha de Trasiego: ficha única con los
// bloques A–G del Anexo A (SW-TRA-01 v1.3), con los registros
// originales y sus correcciones, las marcas DEMO y exportación CSV.
// A: 01–02 · B: 03–04 · C: 05 · D: incidencias y reanudación ·
// E: 06 · F: evaluación de Calidad · G: acidez volátil.
// ============================================================
import React from "react";
import { AlertOctagon, ClipboardList, FileText, FlaskConical, Gauge, Sparkles, Square, Users } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { getUsuarios } from "@/lib/demo/usuarios";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import type { Movimiento } from "@/lib/movimientos/tipos";
import { NOMBRE_ESTADO_INCIDENCIA, NOMBRE_SEGUIMIENTO, type Incidencia } from "@/lib/operacion/incidencias";
import type { Relevo } from "@/lib/operacion/relevos";
import { formatear } from "@/lib/recepcion/validacion";
import { COLUMNAS_AV, COLUMNAS_CONTROLES_TRA, COLUMNAS_INCIDENCIAS_TRA, COLUMNAS_PREPARACION, filasControles, filasPreparacion } from "@/lib/trasiego/exportar";
import { calculoCierre, calculoTanques, evaluacionAV, lectura } from "@/lib/trasiego/reglas";
import { NOMBRE_ENTRADA, NOTA_ALCANCE, NOTA_TRA_7, RESPUESTAS, TITULO_TRASIEGO } from "@/lib/trasiego/textos";
import { NOMBRE_ESTADO_AV, NOMBRE_ESTADO_TRASIEGO, NOMBRE_MOMENTO, NOMBRE_RESULTADO_TRASIEGO, type FichaTrasiego } from "@/lib/trasiego/tipos";
import { BotonCSV } from "@/components/operacion/Basicos";
import { localDeISO } from "@/components/operacion/Datos";
import { Bloque, Datos, Tabla } from "@/components/operacion/Informe";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { codigoTanque } from "./Comunes";

const L = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${formatear(n, 2, 0)} L`);
const Lt = (t: string) => L(lectura(t));
const iso = (x: string | null | undefined) => (x ? textoFechaHora(localDeISO(x)) : "—");
const loc = (x: string | null | undefined) => (x ? textoFechaHora(x) : "—");
const v = (x: string | null | undefined) => (x && x.trim() ? x : "—");
const sn = (x: boolean | null | undefined) => (x === null || x === undefined ? "—" : x ? "Sí" : "No");
const quien = (r: { por: { nombre: string; rol?: string }; fecha: string } | null) => (r ? `${r.por.nombre}${r.por.rol ? ` (${r.por.rol})` : ""} · ${iso(r.fecha)}` : "—");
const fecha = (d: string) => (d ? d.split("-").reverse().join("/") : "—");
const NoAplica = ({ texto }: { texto: string }) => <p className="text-sm font-bold text-slate-500">No aplica · {texto}</p>;

export function InformeTrasiego({ f, incidencias, relevos, movimientos }: { f: FichaTrasiego; incidencias: Incidencia[]; relevos: Relevo[]; movimientos: Movimiento[] }) {
  const id = f.identificacion;
  const t = f.tanques;
  const tr = f.transferencia;
  const ci = f.cierre;
  const c = calculoTanques(f);
  const k = calculoCierre(f);
  const nombre = (uid: string) => (uid ? getUsuarios().find((u) => u.id === uid)?.nombre ?? "—" : "—");
  const producto = id.productoId ? getElemento("productos", id.productoId)?.nombre ?? "—" : "—";
  const contador = t.contadorId ? getElemento("instrumentos", t.contadorId)?.codigo ?? "—" : "—";
  const prep = filasPreparacion(f);
  const limpieza = prep.filter((x) => x.pantalla === "03");
  const montaje = prep.filter((x) => x.pantalla === "04" && x.registro !== "Datos del montaje");
  const controles = filasControles(f, incidencias);
  const codigoInc = (iid: string) => incidencias.find((i) => i.id === iid)?.codigo ?? "—";
  const sinInicio = ci.noEjecutado ? "no circuló vino (No ejecutado)" : "inicio aún no registrado";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-black uppercase tracking-wider text-gold-dark">{TITULO_TRASIEGO} · Informe de la ficha (Anexo A, bloques A–G)</p>
        <h1 className="text-2xl font-black text-marine flex flex-wrap items-center gap-2">
          {f.codigo} · {codigoTanque(t.origenId)} → {codigoTanque(t.receptorId)} <EtiquetaDemo de={f} />
        </h1>
        <p className="text-sm font-medium text-slate-600">
          Estado: <strong>{NOMBRE_ESTADO_TRASIEGO[f.estado]}</strong> · Lote {v(id.codigoLote)} · actualizado {iso(f.updatedAt)}
        </p>
        {f.demo && <p className="text-xs font-bold text-fuchsia-800">DEMO — valores ficticios</p>}
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        <BotonCSV nombre={`${f.codigo}-preparacion`} columnas={COLUMNAS_PREPARACION} filas={prep} etiqueta="CSV preparación" />
        <BotonCSV nombre={`${f.codigo}-controles`} columnas={COLUMNAS_CONTROLES_TRA} filas={controles} etiqueta="CSV controles" />
        <BotonCSV nombre={`${f.codigo}-acidez-volatil`} columnas={COLUMNAS_AV} filas={f.revision.av} etiqueta="CSV acidez volátil" />
        <BotonCSV nombre={`${f.codigo}-incidencias`} columnas={COLUMNAS_INCIDENCIAS_TRA} filas={incidencias} etiqueta="CSV incidencias" />
      </div>

      <Bloque letra="A" titulo="Identificación, tanques y volumen (01–02)" icon={FileText}>
        <Datos
          filas={[
            ["Lote / producto", `${v(id.codigoLote)} · ${producto}`],
            ["Orden de trasiego", v(id.orden)],
            ["Ejecutor / registró", `${nombre(id.ejecutorId)} / ${id.registradoPor.nombre}${id.registradoPor.rol ? ` (${id.registradoPor.rol})` : ""}`],
            ["Identidad verificada / puesto listo", `${sn(id.identidadVerificada)} / ${sn(id.puestoListo)}`],
            ["Origen → receptor", `${codigoTanque(t.origenId)} → ${codigoTanque(t.receptorId)} · coinciden con la orden: ${sn(t.coincidenOrden)}`],
            ["Programado / punto del 50 %", `${L(c.programado)} / ${L(c.punto50)}`],
            ["Disponible en el origen", `${L(c.disponible)} (${v(t.fuenteInventario)})`],
            ["Límite real / contenido / libres del receptor", `${L(c.limite)} / ${L(c.contenido)} / ${L(c.libres)}`],
            ["Receptor", t.receptor === "ocupado" ? `Ocupado · lote ${v(t.loteReceptor)} · autorización de Calidad: ${v(t.autorizacionCalidad)}` : t.receptor === "vacio" ? "Vacío" : "—"],
            ["Contador / legible", `${contador} / ${sn(t.contadorLegible)}`],
            ["Observación", v(id.observacion)],
            ["Ficha creada", iso(f.creadoEn)],
          ]}
        />
      </Bloque>

      <Bloque letra="B" titulo="Preparación: limpieza y montaje (03–04)" icon={Sparkles}>
        <p className="text-xs font-black uppercase tracking-wider text-slate-500">03 · Limpieza de los equipos</p>
        <Tabla
          cabeceras={["Equipo", "Registro", "Hora real", "Detalle", "Referencia del catálogo", "Resultado / acción", "Registró"]}
          vacio="Sin comprobaciones de limpieza."
          filas={limpieza.map((x) => [
            <span key="e" className="font-bold text-marine">
              {x.equipo}
              <span className="block text-[10px] font-medium text-slate-500">{x.rol}</span>
            </span>,
            x.registro,
            x.hora ? loc(x.hora.replace(" ", "T")) : "hora no registrada (ficha anterior)",
            x.detalle,
            x.referencia || "—",
            x.registro === "Hallazgo" ? `Acción: ${x.correccion}` : <span key="r" className={x.resultado === "Conforme" ? "font-bold text-emerald-700" : "font-bold text-red-700"}>{x.resultado}</span>,
            `${x.por} · ${iso(x.fecha)}`,
          ])}
        />
        <p className="text-xs font-black uppercase tracking-wider text-slate-500">04 · Montaje y preparación</p>
        <Datos
          filas={[
            ["Tipo de entrada", f.montaje.entrada ? NOMBRE_ENTRADA[f.montaje.entrada] : "—"],
            ["Instrucción de bomba", v(f.montaje.instruccionBomba)],
          ]}
        />
        <Tabla
          cabeceras={["Grupo", "Comprobación", "Respuesta", "Corrección", "Registró"]}
          vacio="Sin respuestas de montaje."
          filas={montaje.map((x) => [x.equipo, x.registro, <span key="r" className={x.resultado === "Sí" ? "font-bold text-emerald-700" : "font-bold text-red-700"}>{x.resultado}</span>, v(x.correccion), `${x.por} · ${iso(x.fecha)}`])}
        />
        <Datos filas={[["Preparación validada", f.validacion ? quien(f.validacion) : "Sin validar"]]} />
      </Bloque>

      <Bloque letra="C" titulo="Transferencia y control del aire (05)" icon={Gauge}>
        {!tr.inicio ? (
          <NoAplica texto={sinInicio} />
        ) : (
          <>
            <Datos
              filas={[
                ["Inicio real (con vino circulando)", loc(tr.inicioReal)],
                ["Lectura inicial del contador", Lt(tr.lecturaInicial)],
                ["Inicio registrado", quien(tr.inicio)],
              ]}
            />
            <Tabla
              cabeceras={["Momento", "Tipo", "Hora real", "Lectura", "Transferido", ...RESPUESTAS.map((r) => r.texto), "Incidencia", "Registró"]}
              vacio="Sin controles."
              filas={controles.map((x) => [
                NOMBRE_MOMENTO[x.c.momento],
                x.c.tipo === "no_realizado" ? `No realizado · ${x.c.motivo}` : x.c.recontrolDe ? `Recontrol de ${x.recontrolDe.replace(/ \d{4}-\d{2}-\d{2} /, " ")}` : "Control",
                loc(x.c.hora),
                x.c.tipo === "control" ? Lt(x.c.lectura) : "—",
                x.transferido === null ? "—" : `${L(x.transferido)}${x.porcentaje === null ? "" : ` (${formatear(x.porcentaje, 1, 0)} %)`}`,
                ...RESPUESTAS.map((r) => (x.c.tipo === "control" ? <span key={r.clave} className={x.c.respuestas[r.clave] === false ? "font-bold text-red-700" : ""}>{sn(x.c.respuestas[r.clave])}</span> : "—")),
                x.incidencia || "—",
                `${x.c.registro.por.nombre} · ${iso(x.c.registro.fecha)}`,
              ])}
            />
          </>
        )}
        <p className="text-xs text-slate-500">{NOTA_ALCANCE}</p>
      </Bloque>

      <Bloque letra="D" titulo="Incidencias y reanudación" icon={AlertOctagon}>
        <Tabla
          cabeceras={["Pausa", "Incidencia", "Motivo", "Reanudación", "Autorización", "Verificación"]}
          vacio="Sin pausas."
          filas={tr.pausas.map((p) => [loc(p.inicio), codigoInc(p.incidenciaId), p.motivo, p.reanudacion ? `${loc(p.reanudacion.hora)} · ${quien(p.reanudacion.registro)}` : "Abierta", p.reanudacion ? v(p.reanudacion.autorizacion) : "—", p.reanudacion ? v(p.reanudacion.verificacion) : "—"])}
        />
        {incidencias.length ? (
          <ul className="flex flex-col gap-3">
            {incidencias.map((i) => (
              <li key={i.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                <p className="font-bold text-marine">
                  {i.codigo} · {i.hallazgo.tipo} · {NOMBRE_ESTADO_INCIDENCIA[i.estado]}
                </p>
                <p className="text-slate-700">
                  {i.hallazgo.momento} · {iso(i.fechaHecho)} · {i.hallazgo.hecho}
                </p>
                {i.hallazgo.original && <p className="text-xs text-slate-500">Registro original: {i.hallazgo.original}</p>}
                <p className="text-xs text-slate-600">Acción inmediata: {v(i.hallazgo.accionInmediata)}</p>
                {i.seguimiento.length > 0 && (
                  <ul className="mt-1 flex flex-col gap-0.5 text-xs text-slate-600">
                    {i.seguimiento.map((s) => (
                      <li key={s.id}>
                        {NOMBRE_SEGUIMIENTO[s.tipo]}
                        {s.conforme === true ? " (conforme)" : s.conforme === false ? " (no conforme)" : ""}: {s.texto} · {s.por.nombre} · {iso(s.fecha)}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-1 text-[11px] text-slate-500">Registró {i.registradoPor.nombre} · {iso(i.creadoEn)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm font-medium text-slate-500">Sin incidencias.</p>
        )}
      </Bloque>

      <Bloque letra="E" titulo="Finalización y cierre físico (06)" icon={Square}>
        {!ci.registro ? (
          <NoAplica texto="cierre físico aún no enviado a Calidad" />
        ) : ci.noEjecutado ? (
          <Datos
            filas={[
              ["No ejecutado", v(ci.motivoNoEjecutado)],
              ["Volumen real", L(0)],
              ["Enviado a Calidad", quien(ci.registro)],
            ]}
          />
        ) : (
          <>
            <Datos
              filas={[
                ["Fin del flujo / lectura final", `${loc(ci.finFlujo)} · ${Lt(ci.lecturaFinal)}`],
                ["Cese del flujo confirmado", sn(ci.ceseFlujo)],
                ["Motivo de la parada", v(ci.motivoParada)],
                ["Cierre del receptor / receptor cerrado", `${loc(ci.cierreReceptor)} · ${sn(ci.receptorCerrado)}`],
                ["Origen protegido", ci.origenProtegido === "si" ? "Sí" : ci.origenProtegido === "no" ? "No" : ci.origenProtegido === "no_aplica" ? "No aplica" : "—"],
                ["Volumen real (final − inicial)", L(k.real)],
                ["Diferencia frente al plan", k.diferencia === null ? "—" : `${k.diferencia > 0 ? "+" : k.diferencia < 0 ? "−" : ""}${L(Math.abs(k.diferencia))}${ci.motivoDiferencia ? ` · ${ci.motivoDiferencia}` : ""}`],
                ["Duración (inicio → fin, con pausas)", k.duracion === null ? "—" : `${k.duracion} min`],
                ["Fin del flujo → cierre del receptor", k.intervaloCierre === null ? "—" : `${k.intervaloCierre} min`],
                ["Observaciones", v(ci.observaciones)],
                ["Enviado a Calidad", quien(ci.registro)],
              ]}
            />
            <Tabla
              cabeceras={["Tanque", "Movimiento", "Litros", "Detalle", "Estado"]}
              vacio="Sin movimientos."
              filas={movimientos.map((x) => [codigoTanque(x.tanqueId), x.tipo === "entrada" ? "Entrada" : "Salida", L(x.litros), x.origen.detalle, x.anulado ? <span key="a" className="font-bold text-red-700">Anulado · {x.anulado.motivo}</span> : "Vigente"])}
            />
          </>
        )}
      </Bloque>

      <Bloque letra="F" titulo="Evaluación de Calidad (07)" icon={ClipboardList}>
        <Tabla
          cabeceras={["Fecha", "Resultado", "Disposición", "Fundamento", "Evidencia", "Desviaciones consideradas", "Firma"]}
          vacio={ci.registro ? "Pendiente de evaluación." : "No aplica · cierre físico aún no enviado a Calidad."}
          filas={f.revision.evaluaciones.map((e, n) => [
            `${iso(e.firma.fecha)}${n === f.revision.evaluaciones.length - 1 ? " (vigente)" : ""}`,
            NOMBRE_RESULTADO_TRASIEGO[e.resultado],
            e.disposicion === "continuar" ? `Continuar · ${v(e.destino)}` : `Retener · ${v(e.responsable)} · próxima revisión ${fecha(e.proximaRevision)}`,
            e.fundamento,
            v(e.evidencia),
            e.desviaciones.length ? e.desviaciones.join("; ") : "Ninguna",
            `${e.firma.nombre} (${e.firma.rol})`,
          ])}
        />
        <Datos filas={[["Cierre operativo", f.revision.cierre ? `${f.revision.cierre.firma.nombre} (${f.revision.cierre.firma.rol}) · ${iso(f.revision.cierre.firma.fecha)}` : "Sin cerrar"]]} />
        <p className="text-xs text-slate-500">{NOTA_TRA_7}</p>
      </Bloque>

      <Bloque letra="G" titulo="Seguimiento de acidez volátil (07)" icon={FlaskConical}>
        <Tabla
          cabeceras={["Muestra", "Estado", "Muestreo", "Responsable", "Informe", "Resultado (g/L ác. acético)", "Evaluación", "Registró"]}
          vacio={ci.registro ? "Pendiente: sin registros de acidez volátil." : "No aplica · cierre físico aún no enviado a Calidad."}
          filas={f.revision.av.map((a) => [
            a.muestra,
            NOMBRE_ESTADO_AV[a.estado],
            `${loc(a.fechaHora)} · ${codigoTanque(a.tanqueId)}`,
            a.responsable,
            a.informe ? `${a.informe} · ${v(a.metodo)} · ${v(a.laboratorio)} · ${fecha(a.fechaAnalisis)}` : "Sin informe",
            a.resultado ? a.resultado : <span key="r" className="text-slate-500">Vacío (sin informe, no cero)</span>,
            evaluacionAV(a),
            `${a.registro.por.nombre} · ${iso(a.registro.fecha)}`,
          ])}
        />
      </Bloque>

      <Bloque letra="+" titulo="Relevos" icon={Users}>
        <Tabla
          cabeceras={["Hora", "Sale → entra", "Último control", "Próxima acción", "Pendientes", "Recepción"]}
          vacio="Sin relevos."
          filas={relevos.map((r) => [iso(r.hora), `${r.saliente.nombre} → ${r.entrante.nombre}`, v(r.ultimoControl), v(r.proximaAccion), v(r.pendientes), r.recepcion ? quien(r.recepcion) : "Sin confirmar"])}
        />
      </Bloque>
    </div>
  );
}
