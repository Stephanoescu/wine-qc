"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { guardarDosificacion } from "@/lib/dosificacion/almacen";
import { autorizacionVigente, bloqueadaPorOrden, estadoDerivado, faltantesAnalisis, faltantesPantalla1, pantallaMaxima, pantallasNoAplica, ultimaDecision } from "@/lib/dosificacion/reglas";
import { MOMENTOS_DOSIFICACION, PANTALLAS_CONSTRUIDAS, PANTALLAS_DOSIFICACION, SUBFASE_PENDIENTE, TIPOS_INCIDENCIA_DOSIFICACION, TITULO_DOSIFICACION } from "@/lib/dosificacion/textos";
import { NOMBRE_ESTADO_DOSIFICACION, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { PantallaOperacion } from "@/components/operacion/PantallaOperacion";
import { PanelIncidencias } from "@/components/operacion/Incidencias";
import { PanelRelevos } from "@/components/operacion/Relevos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { faltantesSolucion } from "@/lib/dosificacion/ensayo";
import { faltantesPantalla2, faltantesPantalla3 } from "@/lib/dosificacion/muestreo";
import { Pantalla1, conPerfil } from "./Pantalla1";
import { Pantalla2 } from "./Pantalla2";
import { Pantalla3 } from "./Pantalla3";
import { Pantalla4 } from "./Pantalla4";
import { Pantalla6 } from "./Pantalla6";
import { Pantalla7 } from "./Pantalla7";
import { Pantalla5 } from "./Pantalla5";
import { Pantalla8 } from "./Pantalla8";
import { Pantalla9 } from "./Pantalla9";
import { PantallaProximamente } from "./Proximamente";
import { ResumenDosificacion } from "./Resumen";

const construida = (n: number) => (PANTALLAS_CONSTRUIDAS as readonly number[]).includes(n);

export function AsistenteDosificacion({ inicial }: { inicial: FichaDosificacion }) {
  const router = useRouter();
  const [f, setF] = useState(inicial);
  const [guardadoEn, setGuardadoEn] = useState<string | undefined>(inicial.codigo ? inicial.updatedAt : undefined);
  const [error, setError] = useState<string | null>(null);
  const set = (fn: (x: FichaDosificacion) => FichaDosificacion) => setF((x) => fn(x));
  const bloqueada = bloqueadaPorOrden(f);

  function guardar(x: FichaDosificacion = f): boolean {
    const nueva = !x.codigo;
    const r = guardarDosificacion({ ...x, estado: estadoDerivado(x) }, new Date().toISOString());
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    setError(null);
    setF(r.ficha!);
    setGuardadoEn(r.ficha!.updatedAt);
    if (nueva) router.replace(`/dosificacion/${encodeURIComponent(r.ficha!.id)}`);
    return true;
  }

  const noAplica = pantallasNoAplica(f);
  const maxima = pantallaMaxima(f);
  const p = f.pantalla;
  const siguiente = (() => {
    let n = p + 1;
    while (noAplica.includes(n)) n++;
    return n;
  })();
  const anterior = (() => {
    let n = p - 1;
    while (noAplica.includes(n)) n--;
    return n;
  })();

  function irA(n: number) {
    let x: FichaDosificacion = { ...f, pantalla: n };
    if (n > 1 && !bloqueada) x = conPerfil(x);
    setF(x);
    guardar(x);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const d = ultimaDecision(f);
  const faltantes =
    p === 1
      ? faltantesPantalla1(f)
      : !construida(p) && p === maxima
        ? [`Pantalla en construcción (sub-fase ${SUBFASE_PENDIENTE[p]}): una operación nueva continúa desde aquí cuando esté lista`]
        : p === 2
          ? faltantesPantalla2(f)
          : p === 3
            ? faltantesPantalla3(f)
            : p === 6 && !f.solucion?.preparada
              ? faltantesSolucion(f)
              : p === 7 && !f.ensayo?.finalizado
                ? ["Finalice el ensayo con el motivo de parada"]
                : p === 4
          ? faltantesAnalisis(f)
          : p === 5 && (!d || d.tipo === "pendiente" || d.tipo === "otro_tratamiento")
            ? [d ? `Decisión «${d.tipo === "pendiente" ? "Evaluación pendiente" : "Evaluar otro tratamiento"}»: no habilita el ensayo` : "Registre la decisión de Enología"]
            : p === 8 && !f.seleccion
              ? ["Falta la selección confirmada por Enología"]
              : p === 9 && !autorizacionVigente(f)
                ? ["La orden debe revisarse (Calidad) y autorizarse (Enología)"]
                : [];
  const tanque = f.identificacion.tanqueId ? getElemento("tanques", f.identificacion.tanqueId)?.codigo ?? "" : "";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/dosificacion" volverTexto="Dosificación" titulo={TITULO_DOSIFICACION} />
      <main className="flex-1 max-w-3xl lg:max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {f.demo && <EtiquetaDemo de={f} />}
        {error && <Aviso tono="error" titulo={error} />}
        <PantallaOperacion
          tanque={tanque}
          codigo={f.codigo || "Sin guardar"}
          etapa={`Dosificación · ${NOMBRE_ESTADO_DOSIFICACION[f.estado]}`}
          pantallas={PANTALLAS_DOSIFICACION}
          actual={p}
          noAplica={noAplica}
          resumen={<ResumenDosificacion f={f} />}
          onIr={(n) => n !== p && n <= maxima && !noAplica.includes(n) && irA(n)}
          onAnterior={anterior >= 1 ? () => irA(anterior) : undefined}
          onGuardar={() => guardar()}
          onSiguiente={siguiente <= PANTALLAS_DOSIFICACION.length ? () => siguiente <= maxima && irA(siguiente) : undefined}
          siguienteDeshabilitado={siguiente > maxima}
          etiquetaSiguiente="Continuar"
          faltantes={faltantes}
          guardadoEn={guardadoEn}
        >
          <fieldset disabled={bloqueada && p === 1} className="contents">
            {p === 1 && <Pantalla1 f={f} set={set} />}
          </fieldset>
          {p === 2 && <Pantalla2 f={f} guardarFicha={guardar} />}
          {p === 3 && <Pantalla3 f={f} set={set} guardarFicha={guardar} bloqueada={bloqueada} />}
          {p === 4 && <Pantalla4 f={f} guardarFicha={guardar} bloqueada={bloqueada} />}
          {p === 5 && <Pantalla5 f={f} guardarFicha={guardar} bloqueada={bloqueada} />}
          {p === 6 && !noAplica.includes(p) && <Pantalla6 f={f} set={set} guardarFicha={guardar} bloqueada={bloqueada} />}
          {p === 7 && !noAplica.includes(p) && <Pantalla7 f={f} guardarFicha={guardar} bloqueada={bloqueada} />}
          {p === 8 && !noAplica.includes(p) && <Pantalla8 f={f} guardarFicha={guardar} bloqueada={bloqueada} />}
          {p === 9 && !noAplica.includes(p) && <Pantalla9 f={f} set={set} guardarFicha={guardar} />}
          {(!construida(p) || noAplica.includes(p)) && <PantallaProximamente n={p} noAplica={noAplica.includes(p)} />}
          {bloqueada && [1, 2, 3, 4, 5, 6, 7, 8].includes(p) && <p className="text-xs font-medium text-slate-500">Con la orden enviada a revisión, las pantallas anteriores quedan de solo lectura{p === 2 ? " (salvo el grupo de pesaje y mezcla, que se exige en la 3c)" : ""}.</p>}
        </PantallaOperacion>

        {f.codigo && (
          <SectionCard title="Incidencias y relevos" subtitle="Disponibles durante todo el flujo" icon={AlertOctagon}>
            <div className="flex flex-col gap-6">
              <PanelIncidencias modulo="dosificacion" operacionId={f.id} momentos={MOMENTOS_DOSIFICACION} tipos={TIPOS_INCIDENCIA_DOSIFICACION} momentoActual={MOMENTOS_DOSIFICACION[p - 1]} />
              <PanelRelevos modulo="dosificacion" operacionId={f.id} />
            </div>
          </SectionCard>
        )}
      </main>
    </div>
  );
}
