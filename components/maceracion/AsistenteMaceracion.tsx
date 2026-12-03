"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon, Ban, FileText } from "lucide-react";
import Link from "next/link";
import { getElemento } from "@/lib/catalogos/almacen";
import { guardarMaceracion } from "@/lib/maceracion/almacen";
import { controlesOrdenados, estadoDerivado, inicioPropuesto, pantallaMaxima, type ResultadoAccion } from "@/lib/maceracion/flujo";
import { faltantesPantalla1, faltantesPantalla2 } from "@/lib/maceracion/reglas";
import { MOMENTOS_MACERACION, PANTALLAS_MACERACION, TIPOS_INCIDENCIA_MACERACION, TITULO_MACERACION } from "@/lib/maceracion/textos";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { NOMBRE_ESTADO_MACERACION, type Maceracion } from "@/lib/maceracion/tipos";
import { anularMovimiento, guardarMovimientos } from "@/lib/movimientos/almacen";
import { getAlertas, textoPendientesRelevo, alertasDe } from "@/lib/maceracion/alertas";
import { sincronizarYAvisar } from "@/lib/maceracion/use-alertas";
import { getIncidencias as leerIncidencias } from "@/lib/operacion/incidencias";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { guardarIncidencia } from "@/lib/operacion/incidencias";
import { getPerfiles, perfilesAplicables, usarPerfil } from "@/lib/operacion/perfiles";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { DialogoMotivo } from "@/components/comun/DialogoMotivo";
import { PantallaOperacion } from "@/components/operacion/PantallaOperacion";
import { PanelIncidencias } from "@/components/operacion/Incidencias";
import { PanelRelevos } from "@/components/operacion/Relevos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { entregaTrituracion } from "./Comunes";
import { Pantalla1 } from "./Pantalla1";
import { Pantalla2 } from "./Pantalla2";
import { Pantalla3 } from "./Pantalla3";
import { Pantalla4 } from "./Pantalla4";
import { Pantalla5 } from "./Pantalla5";
import { Pantalla6 } from "./Pantalla6";
import { Pantalla7 } from "./Pantalla7";
import { ResumenMaceracion } from "./Resumen";

/** Al entrar a la pantalla 02: límite real del catálogo y, si hay un único perfil aprobado, carga automática. */
function prepararPantalla2(m: Maceracion): Maceracion {
  if (m.preparacion.validacion || m.inicio.registro) return m;
  const t = m.identificacion.tanqueId ? getElemento("tanques", m.identificacion.tanqueId) : null;
  let x: Maceracion = { ...m, parametros: { ...m.parametros, limiteRealL: t?.limiteRealL ?? "", limiteRealFuente: t?.limiteRealFuente ?? "" } };
  if (!x.parametros.perfil) {
    const ap = perfilesAplicables("maceracion", { variedad: x.identificacion.variedad, productoId: x.identificacion.productoId }, getPerfiles(), fechaLocalHoy());
    if (ap.length === 1) x = { ...x, parametros: { ...x.parametros, perfil: usarPerfil(ap[0], new Date().toISOString()) } };
  }
  return x;
}

/** Al entrar a la 04: el inicio del contacto previo (pantalla 01) o, si está vacío, la entrega de Trituración. */
function prepararPantalla4(m: Maceracion): Maceracion {
  if (m.inicio.registro) return m;
  const prop = inicioPropuesto(m, entregaTrituracion(m));
  if (!prop) return m;
  if (m.identificacion.contactoPrevio) return { ...m, inicio: { ...m.inicio, ...prop, desconocido: false } };
  if (m.inicio.primerContacto || m.inicio.desconocido) return m;
  return { ...m, inicio: { ...m.inicio, ...prop } };
}

/** Al entrar a la 06: equipo y receptor de la reserva (pantalla 02). */
function prepararPantalla6(m: Maceracion): Maceracion {
  if (m.separacion.registro) return m;
  const r = m.parametros.reserva;
  return { ...m, separacion: { ...m.separacion, equipoId: m.separacion.equipoId || r.equipoId, receptorId: m.separacion.receptorId || r.receptorId } };
}

export function AsistenteMaceracion({ inicial }: { inicial: Maceracion }) {
  const router = useRouter();
  const [m, setM] = useState(inicial);
  const [guardadoEn, setGuardadoEn] = useState<string | undefined>(inicial.codigo ? inicial.updatedAt : undefined);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [versionIncidencias, setVersionIncidencias] = useState(0);
  const set = (fn: (x: Maceracion) => Maceracion) => setM((x) => fn(x));
  const cerrada = m.estado === "cancelada";
  const bloqueada = !!m.preparacion.validacion || !!m.inicio.registro || cerrada;

  function guardar(x: Maceracion = m): boolean {
    const nueva = !x.codigo;
    const r = guardarMaceracion({ ...x, estado: estadoDerivado(x) }, new Date().toISOString());
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    setError(null);
    setM(r.maceracion!);
    setGuardadoEn(r.maceracion!.updatedAt);
    sincronizarYAvisar();
    if (nueva) router.replace(`/maceracion/${encodeURIComponent(r.maceracion!.id)}`);
    return true;
  }

  /** Acciones de las pantallas 04 a 06: guarda la ficha y, después, sus incidencias y movimientos. */
  function ejecutar(accion: (x: Maceracion) => ResultadoAccion & { anular?: string[] }): string | null {
    let r: ResultadoAccion & { anular?: string[] };
    try {
      r = accion(m);
    } catch (e) {
      return e instanceof Error ? e.message : "No se pudo registrar";
    }
    if (!guardar(r.maceracion)) return "No se pudo guardar la ficha";
    for (const i of r.incidencias) {
      const g = guardarIncidencia(i);
      if (!g.ok) return g.error;
    }
    if (r.movimientos.length) {
      const g = guardarMovimientos(r.movimientos);
      if (!g.ok) return g.error;
    }
    // Corrección: el movimiento anterior se anula (nunca se borra).
    for (const id of r.anular ?? []) {
      const g = anularMovimiento(id, `Corregido en ${r.maceracion.codigo}: ${r.maceracion.enmiendas?.at(-1)?.motivo ?? "corrección"}`, usuarioRegistro(), new Date().toISOString());
      if (!g.ok && !/ya está anulado/.test(g.error)) return g.error;
    }
    if (r.incidencias.length) setVersionIncidencias((v) => v + 1);
    return null;
  }

  function irA(n: number) {
    let x: Maceracion = { ...m, pantalla: n };
    if (n === 2) x = prepararPantalla2(x);
    if (n === 4) x = prepararPantalla4(x);
    if (n === 6) x = prepararPantalla6(x);
    setM(x);
    guardar(x);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const p = m.pantalla;
  const f1 = faltantesPantalla1(m);
  const f2 = faltantesPantalla2(m);
  const maxima = pantallaMaxima(m, f1.length === 0, f2.length === 0);
  const faltantes =
    p === 1
      ? f1
      : p === 2
        ? f2
        : p === 3 && maxima < 4
          ? ["Valide la preparación para continuar (si el contacto ya ocurrió, regístrelo en la pantalla 01)"]
          : p === 4 && !m.inicio.registro
            ? ["Registre el contacto para continuar"]
            : p === 6 && !m.separacion.registro
              ? ["Registre el fin físico para continuar a la revisión"]
              : [];
  const tanque = m.identificacion.tanqueId ? getElemento("tanques", m.identificacion.tanqueId)?.codigo ?? "" : "";
  const ultimo = controlesOrdenados(m)
    .filter((c) => c.tipo === "control")
    .pop();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/maceracion" volverTexto="Maceración" titulo={TITULO_MACERACION} />
      <main className="flex-1 max-w-3xl lg:max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {m.demo && <EtiquetaDemo de={m} />}
        {cerrada && (
          <Aviso tono="alerta" titulo={`Maceración cancelada · ${m.cancelacion?.motivo ?? ""}`}>
            Cancelada por {m.cancelacion?.por.nombre}. No hubo contacto; la ficha queda solo para consulta.
          </Aviso>
        )}
        {error && <Aviso tono="error" titulo={error} />}
        <PantallaOperacion
          tanque={tanque}
          codigo={m.codigo || "Sin guardar"}
          etapa={`Maceración · ${NOMBRE_ESTADO_MACERACION[m.estado]}`}
          pantallas={PANTALLAS_MACERACION}
          actual={p}
          resumen={<ResumenMaceracion m={m} />}
          onIr={(n) => n !== p && n <= maxima && irA(n)}
          onAnterior={p > 1 ? () => irA(p - 1) : undefined}
          onGuardar={() => guardar()}
          onSiguiente={p < PANTALLAS_MACERACION.length ? () => p + 1 <= maxima && irA(p + 1) : undefined}
          siguienteDeshabilitado={p + 1 > maxima}
          etiquetaSiguiente="Continuar"
          faltantes={faltantes}
          guardadoEn={guardadoEn}
        >
          <fieldset disabled={cerrada || (bloqueada && p < 3)} className="contents">
            {p === 1 && <Pantalla1 m={m} set={set} onGuardar={guardar} />}
            {p === 2 && <Pantalla2 m={m} set={set} />}
          </fieldset>
          {p === 3 && <Pantalla3 m={m} set={set} />}
          {!cerrada && p === 4 && <Pantalla4 m={m} set={set} ejecutar={ejecutar} />}
          {!cerrada && p === 5 && <Pantalla5 m={m} ejecutar={ejecutar} onIncidencia={() => setVersionIncidencias((v) => v + 1)} />}
          {!cerrada && p === 6 && <Pantalla6 m={m} set={set} ejecutar={ejecutar} />}
          {!cerrada && p === 7 && <Pantalla7 m={m} guardarFicha={guardar} />}
          {bloqueada && !cerrada && p < 3 && <p className="text-xs font-medium text-slate-500">Con la preparación validada o el contacto registrado, las pantallas 01 y 02 quedan de solo lectura.</p>}
          {p === 3 && m.preparacion.validacion && !m.inicio.registro && <Aviso tono="info" titulo="Preparación validada: continúe con el inicio real y la carga (pantalla 04)." />}
        </PantallaOperacion>

        {m.codigo && !cerrada && (
          <SectionCard title="Incidencias y relevos" subtitle="Disponibles durante todo el flujo; no detienen el reloj" icon={AlertOctagon}>
            <div className="flex flex-col gap-6">
              <PanelIncidencias
                key={versionIncidencias}
                modulo="maceracion"
                operacionId={m.id}
                momentos={MOMENTOS_MACERACION}
                tipos={TIPOS_INCIDENCIA_MACERACION}
                momentoActual={MOMENTOS_MACERACION[p - 1]}
              />
              <PanelRelevos
                modulo="maceracion"
                operacionId={m.id}
                sugerirPendientes={() => textoPendientesRelevo(alertasDe(m.id, getAlertas()), leerIncidencias().filter((i) => i.modulo === "maceracion" && i.operacionId === m.id))}
                ultimoControl={ultimo ? `${textoFechaHora(ultimo.real)} · ${ultimo.temperaturaC} °C` : ""} />
            </div>
          </SectionCard>
        )}

        {m.codigo && (
          <Link href={`/maceracion/${encodeURIComponent(m.id)}/informe`} className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
            <FileText className="w-4 h-4" /> Ver informe (A–H), imprimir y CSV
          </Link>
        )}

        {m.codigo && !cerrada && !m.identificacion.contactoPrevio && !m.inicio.registro && (m.estado === "borrador" || m.estado === "preparacion_validada") && (
          <button type="button" onClick={() => setCancelando(true)} className="self-start inline-flex items-center gap-2 text-sm font-bold text-red-700 hover:underline">
            <Ban className="w-4 h-4" /> Cancelar maceración (no hubo contacto)
          </button>
        )}
        {cancelando && (
          <DialogoMotivo
            titulo={`Cancelar ${m.codigo}`}
            descripcion="Solo si no hubo contacto. La ficha no se borra: queda cancelada, con el motivo, para consulta."
            etiquetaConfirmar="Cancelar maceración"
            peligro
            onCancelar={() => setCancelando(false)}
            onConfirmar={(f) => {
              const x: Maceracion = { ...m, estado: "cancelada", cancelacion: { motivo: f.motivo, por: { nombre: f.por, rol: f.rol }, fecha: new Date().toISOString() } };
              if (guardar(x)) setCancelando(false);
            }}
          />
        )}
      </main>
    </div>
  );
}
