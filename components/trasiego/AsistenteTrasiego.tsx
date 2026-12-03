"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertOctagon, FileText } from "lucide-react";
import { textoFechaHora, textoHora, textoMinutos } from "@/lib/maceracion/tiempo";
import { guardarMovimientos } from "@/lib/movimientos/almacen";
import type { Movimiento } from "@/lib/movimientos/tipos";
import { guardarIncidencia, type Incidencia } from "@/lib/operacion/incidencias";
import { formatear } from "@/lib/recepcion/validacion";
import { guardarTrasiego } from "@/lib/trasiego/almacen";
import { equipoDe, estadoTarjeta, faltantesPantalla3, respuestaActual, tarjetasActivas } from "@/lib/trasiego/preparacion";
import { bloqueosPantalla2, calculoCierre, calculoTanques, controlDe, estadoDerivado, faltantesPantalla1, pantallaMaxima } from "@/lib/trasiego/reglas";
import { MOMENTOS_TRASIEGO, NOMBRE_ENTRADA, PANTALLAS_TRASIEGO, PREGUNTAS_MONTAJE, TIPOS_INCIDENCIA_TRASIEGO, TITULO_TRASIEGO } from "@/lib/trasiego/textos";
import { NOMBRE_ESTADO_AV, NOMBRE_ESTADO_TRASIEGO, NOMBRE_MOMENTO, NOMBRE_RESULTADO_TRASIEGO, type FichaTrasiego } from "@/lib/trasiego/tipos";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { PantallaOperacion } from "@/components/operacion/PantallaOperacion";
import { PanelIncidencias } from "@/components/operacion/Incidencias";
import { PanelRelevos } from "@/components/operacion/Relevos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { codigoEquipo, codigoTanque, contadorVigente, contextoValidacion } from "./Comunes";
import { Pantalla1Tra } from "./Pantalla1";
import { Pantalla2Tra } from "./Pantalla2";
import { Pantalla3Tra } from "./Pantalla3";
import { Pantalla4Tra } from "./Pantalla4";
import { Pantalla5Tra } from "./Pantalla5";
import { Pantalla6Tra } from "./Pantalla6";
import { Pantalla7Tra } from "./Pantalla7";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);

function ResumenTrasiego({ f }: { f: FichaTrasiego }) {
  const c = calculoTanques(f);
  const k = calculoCierre(f);
  const ev = f.revision.evaluaciones[f.revision.evaluaciones.length - 1];
  const av = f.revision.av[f.revision.av.length - 1];
  const filas: [string, string][] = [
    ["Estado", NOMBRE_ESTADO_TRASIEGO[f.estado]],
    ["Lote / orden", `${f.identificacion.codigoLote || "—"} · ${f.identificacion.orden || "—"}`],
    ["Origen → receptor", `${codigoTanque(f.tanques.origenId)} → ${codigoTanque(f.tanques.receptorId)}`],
    ["Programado / 50 %", `${L(c.programado)} / ${L(c.punto50)}`],
    ["Limpieza (03)", resumenLimpieza(f)],
    ["Montaje (04)", resumenMontaje(f)],
    ["Preparación", f.validacion ? `Validada por ${f.validacion.por.nombre}` : "Sin validar"],
    ["Inicio / lectura inicial", f.transferencia.inicio ? `${textoFechaHora(f.transferencia.inicioReal)} · ${f.transferencia.lecturaInicial} L` : "—"],
    ...(["inicio", "cincuenta", "final_previo"] as const).map((m): [string, string] => {
      const x = controlDe(f, m);
      return [`Control ${NOMBRE_MOMENTO[m]}`, x ? (x.tipo === "no_realizado" ? `Omitido · ${x.motivo}` : `${textoHora(x.hora)} · ${x.lectura} L`) : "—"];
    }),
    ["Pausas", f.transferencia.pausas.length ? f.transferencia.pausas.map((p) => `${textoHora(p.inicio)}–${p.reanudacion ? textoHora(p.reanudacion.hora) : "abierta"}`).join(", ") : "Ninguna"],
    ["Cierre", f.cierre.registro ? (f.cierre.noEjecutado ? `No ejecutado · ${f.cierre.motivoNoEjecutado}` : `Fin ${textoHora(f.cierre.finFlujo)} · final ${f.cierre.lecturaFinal} L · real ${L(k.real)} · ${k.duracion === null ? "—" : textoMinutos(k.duracion)}`) : "—"],
    ["Evaluación", ev ? `${NOMBRE_RESULTADO_TRASIEGO[ev.resultado]} · ${ev.disposicion} · ${ev.firma.nombre}` : "—"],
    ["Acidez volátil", av ? `${NOMBRE_ESTADO_AV[av.estado]} · ${av.muestra || "—"} · ${av.resultado || "sin valor"}` : "Pendiente"],
  ];
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-[14rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      {filas.map(([e, v]) => (
        <React.Fragment key={e}>
          <dt className="font-bold text-slate-500">{e}</dt>
          <dd className="text-marine font-medium">{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

function resumenLimpieza(f: FichaTrasiego): string {
  const t = tarjetasActivas(f);
  if (!t.length) return "Pendiente";
  const hallazgos = t.reduce((n, e) => n + e.hallazgos.length, 0);
  return `${t.map((e) => `${e.nombre} ${estadoTarjeta(e) === "conforme" ? "conforme" : "pendiente"}`).join(", ")}${hallazgos ? ` · ${hallazgos} hallazgo(s) con reinspección` : ""}`;
}

function resumenMontaje(f: FichaTrasiego): string {
  const m = f.montaje;
  const claves = PREGUNTAS_MONTAJE.flatMap((g) => g.preguntas.map((p) => p.clave));
  const si = claves.filter((c) => respuestaActual(f, c)?.valor === true).length;
  const correcciones = claves.reduce((n, c) => n + (m.respuestas[c] ?? []).filter((r) => r.correccion).length, 0);
  if (!si && !m.entrada && !m.instruccionBomba) return "Pendiente";
  return `Manguera ${codigoEquipo(equipoDe(f, "manguera"))} · bomba ${codigoEquipo(equipoDe(f, "bomba"))} (${m.instruccionBomba || "sin instrucción"}) · entrada ${m.entrada ? NOMBRE_ENTRADA[m.entrada].toLowerCase() : "—"} · ${si}/${claves.length} Sí${correcciones ? ` · ${correcciones} corrección(es)` : ""}`;
}

export function AsistenteTrasiego({ inicial }: { inicial: FichaTrasiego }) {
  const router = useRouter();
  const [f, setF] = useState(inicial);
  const [guardadoEn, setGuardadoEn] = useState<string | undefined>(inicial.codigo ? inicial.updatedAt : undefined);
  const [error, setError] = useState<string | null>(null);
  const [versionInc, setVersionInc] = useState(0);
  const set = (fn: (x: FichaTrasiego) => FichaTrasiego) => setF((x) => fn(x));

  function guardar(x: FichaTrasiego = f): boolean {
    const nueva = !x.codigo;
    const r = guardarTrasiego({ ...x, estado: estadoDerivado(x) }, new Date().toISOString());
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    setError(null);
    setF(r.ficha!);
    setGuardadoEn(r.ficha!.updatedAt);
    if (nueva) router.replace(`/trasiego/${encodeURIComponent(r.ficha!.id)}`);
    return true;
  }

  /** Acciones de 05 y 06: guarda la ficha y después sus incidencias y movimientos. */
  function ejecutar(fn: (x: FichaTrasiego) => { ficha: FichaTrasiego; incidencias?: Incidencia[]; movimientos?: Movimiento[] }): string | null {
    let r: { ficha: FichaTrasiego; incidencias?: Incidencia[]; movimientos?: Movimiento[] };
    try {
      r = fn(f);
    } catch (e) {
      return e instanceof Error ? e.message : "No se pudo registrar";
    }
    if (!guardar(r.ficha)) return "No se pudo guardar la ficha";
    for (const i of r.incidencias ?? []) {
      const g = guardarIncidencia(i);
      if (!g.ok) return g.error;
    }
    if (r.movimientos?.length) {
      const g = guardarMovimientos(r.movimientos);
      if (!g.ok) return g.error;
    }
    if (r.incidencias?.length) setVersionInc((v) => v + 1);
    return null;
  }

  const vigente = contadorVigente(f);
  const maxima = pantallaMaxima(f, vigente);
  const p = f.pantalla;
  const soloLectura = !!f.validacion;

  function irA(n: number) {
    const x = { ...f, pantalla: n };
    setF(x);
    guardar(x);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const faltantes =
    p === 1 && !soloLectura
      ? faltantesPantalla1(f)
      : p === 2 && !soloLectura
        ? bloqueosPantalla2(f, vigente)
        : p === 3 && !soloLectura
          ? faltantesPantalla3(f, contextoValidacion(f).limpiezaCatalogo)
          : p === 4 && !soloLectura
            ? ["Valide la preparación para pasar a la transferencia"]
            : p === 5 && !f.transferencia.inicio
            ? ["Registre el inicio real con vino circulando"]
            : p === 6 && !f.cierre.registro
              ? ["Envíe el cierre físico a Calidad para pasar a la revisión"]
              : [];
  const tanque = codigoTanque(f.tanques.origenId);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/trasiego" volverTexto="Trasiegos" titulo={TITULO_TRASIEGO} />
      <main className="flex-1 max-w-3xl lg:max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {f.demo && <EtiquetaDemo de={f} />}
        {error && <Aviso tono="error" titulo={error} />}
        <PantallaOperacion
          tanque={tanque === "—" ? "" : `${tanque} → ${codigoTanque(f.tanques.receptorId)}`}
          codigo={f.codigo || "Sin guardar"}
          etapa={`Trasiego · ${NOMBRE_ESTADO_TRASIEGO[f.estado]}`}
          pantallas={PANTALLAS_TRASIEGO}
          actual={p}
          resumen={<ResumenTrasiego f={f} />}
          onIr={(n) => n !== p && n <= maxima && irA(n)}
          onAnterior={p > 1 ? () => irA(p - 1) : undefined}
          onGuardar={() => guardar()}
          onSiguiente={p < PANTALLAS_TRASIEGO.length ? () => p + 1 <= maxima && irA(p + 1) : undefined}
          siguienteDeshabilitado={p + 1 > maxima}
          etiquetaSiguiente="Continuar"
          faltantes={faltantes}
          guardadoEn={guardadoEn}
        >
          <fieldset disabled={soloLectura && p === 1} className="contents">
            {p === 1 && <Pantalla1Tra f={f} set={set} />}
          </fieldset>
          {p === 2 && <Pantalla2Tra f={f} set={set} soloLectura={soloLectura} />}
          {p === 3 && <Pantalla3Tra f={f} guardarFicha={guardar} />}
          {p === 4 && <Pantalla4Tra f={f} set={set} guardarFicha={guardar} onIr={irA} />}
          {p === 5 && <Pantalla5Tra f={f} set={set} ejecutar={ejecutar} />}
          {p === 6 && <Pantalla6Tra f={f} set={set} ejecutar={ejecutar} />}
          {p === 7 && <Pantalla7Tra f={f} guardarFicha={guardar} />}
          {soloLectura && p <= 3 && <p className="text-xs font-medium text-slate-500">Con la preparación validada, las pantallas 01 a 04 quedan de solo lectura.</p>}
        </PantallaOperacion>

        {f.codigo && (
          <SectionCard title="Incidencias y relevos" subtitle="Detenga físicamente el equipo y proteja los tanques antes de registrar" icon={AlertOctagon}>
            <div className="flex flex-col gap-6">
              <PanelIncidencias
                key={versionInc}
                modulo="trasiego"
                operacionId={f.id}
                momentos={MOMENTOS_TRASIEGO}
                tipos={TIPOS_INCIDENCIA_TRASIEGO}
                momentoActual={p <= 4 ? "Preparación" : p === 5 ? "Inicio" : "Cierre"}
              />
              <PanelRelevos modulo="trasiego" operacionId={f.id} />
            </div>
          </SectionCard>
        )}

        {f.codigo && (
          <Link href={`/trasiego/${encodeURIComponent(f.id)}/informe`} className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
            <FileText className="w-4 h-4" /> Ver informe (A–G), imprimir y CSV
          </Link>
        )}
      </main>
    </div>
  );
}
