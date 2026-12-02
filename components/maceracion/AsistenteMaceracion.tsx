"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon, Ban } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { guardarMaceracion } from "@/lib/maceracion/almacen";
import { faltantesPantalla1, faltantesPantalla2 } from "@/lib/maceracion/reglas";
import { MOMENTOS_MACERACION, PANTALLAS_DISPONIBLES, PANTALLAS_MACERACION, TIPOS_INCIDENCIA_MACERACION, TITULO_MACERACION } from "@/lib/maceracion/textos";
import { NOMBRE_ESTADO_MACERACION, type Maceracion } from "@/lib/maceracion/tipos";
import { getPerfiles, perfilesAplicables, usarPerfil } from "@/lib/operacion/perfiles";
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { DialogoMotivo } from "@/components/comun/DialogoMotivo";
import { PantallaOperacion } from "@/components/operacion/PantallaOperacion";
import { PanelIncidencias } from "@/components/operacion/Incidencias";
import { PanelRelevos } from "@/components/operacion/Relevos";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { Pantalla1 } from "./Pantalla1";
import { Pantalla2 } from "./Pantalla2";
import { Pantalla3 } from "./Pantalla3";
import { ResumenMaceracion } from "./Resumen";

/** Al entrar a la pantalla 02: límite real del catálogo y, si hay un único perfil aprobado, carga automática. */
function prepararPantalla2(m: Maceracion): Maceracion {
  if (m.preparacion.validacion) return m;
  const t = m.identificacion.tanqueId ? getElemento("tanques", m.identificacion.tanqueId) : null;
  let x: Maceracion = { ...m, parametros: { ...m.parametros, limiteRealL: t?.limiteRealL ?? "", limiteRealFuente: t?.limiteRealFuente ?? "" } };
  if (!x.parametros.perfil) {
    const ap = perfilesAplicables("maceracion", { variedad: x.identificacion.variedad, productoId: x.identificacion.productoId }, getPerfiles(), fechaLocalHoy());
    if (ap.length === 1) x = { ...x, parametros: { ...x.parametros, perfil: usarPerfil(ap[0], new Date().toISOString()) } };
  }
  return x;
}

export function AsistenteMaceracion({ inicial }: { inicial: Maceracion }) {
  const router = useRouter();
  const [m, setM] = useState(inicial);
  const [guardadoEn, setGuardadoEn] = useState<string | undefined>(inicial.codigo ? inicial.updatedAt : undefined);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const set = (fn: (x: Maceracion) => Maceracion) => setM((x) => fn(x));
  const cerrada = m.estado === "cancelada";
  const bloqueada = !!m.preparacion.validacion || cerrada;

  function guardar(x: Maceracion = m): boolean {
    const nueva = !x.codigo;
    const r = guardarMaceracion(x, new Date().toISOString());
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    setError(null);
    setM(r.maceracion!);
    setGuardadoEn(r.maceracion!.updatedAt);
    if (nueva) router.replace(`/maceracion/${encodeURIComponent(r.maceracion!.id)}`);
    return true;
  }

  function irA(n: number) {
    let x: Maceracion = { ...m, pantalla: n };
    if (n === 2) x = prepararPantalla2(x);
    setM(x);
    guardar(x);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const p = m.pantalla;
  const faltantes = p === 1 ? faltantesPantalla1(m) : p === 2 ? faltantesPantalla2(m) : [];
  const tanque = m.identificacion.tanqueId ? getElemento("tanques", m.identificacion.tanqueId)?.codigo ?? "" : "";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/maceracion" volverTexto="Maceración" titulo={TITULO_MACERACION} />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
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
          onIr={(n) => n <= PANTALLAS_DISPONIBLES && n !== p && (n < p || (n === 2 && faltantesPantalla1(m).length === 0) || (n === 3 && faltantesPantalla1(m).length === 0 && faltantesPantalla2(m).length === 0)) && irA(n)}
          onAnterior={p > 1 ? () => irA(p - 1) : undefined}
          onGuardar={() => guardar()}
          onSiguiente={() => p < PANTALLAS_DISPONIBLES && irA(p + 1)}
          siguienteDeshabilitado={p >= PANTALLAS_DISPONIBLES || faltantes.length > 0}
          etiquetaSiguiente={p >= PANTALLAS_DISPONIBLES ? "Inicio y carga · sub-fase 2b" : "Continuar"}
          faltantes={faltantes}
          guardadoEn={guardadoEn}
        >
          <fieldset disabled={cerrada || (bloqueada && p < 3)} className="contents">
            {p === 1 && <Pantalla1 m={m} set={set} onGuardar={guardar} />}
            {p === 2 && <Pantalla2 m={m} set={set} />}
          </fieldset>
          {p === 3 && <Pantalla3 m={m} set={set} />}
          {bloqueada && !cerrada && p < 3 && <p className="text-xs font-medium text-slate-500">Con la preparación validada, las pantallas 01 y 02 quedan de solo lectura.</p>}
          {p === 3 && m.preparacion.validacion && (
            <Aviso tono="info" titulo="Preparación validada: listo para el inicio y la carga">
              Las pantallas 04 a 07 (inicio real, vigilancia con reloj y alertas, separación y revisión) llegan en las sub-fases 2b y 2c.
            </Aviso>
          )}
        </PantallaOperacion>

        {m.codigo && !cerrada && (
          <SectionCard title="Incidencias y relevos" subtitle="Disponibles durante todo el flujo; no detienen el reloj" icon={AlertOctagon}>
            <div className="flex flex-col gap-6">
              <PanelIncidencias modulo="maceracion" operacionId={m.id} momentos={MOMENTOS_MACERACION} tipos={TIPOS_INCIDENCIA_MACERACION} momentoActual={MOMENTOS_MACERACION[p - 1]} />
              <PanelRelevos modulo="maceracion" operacionId={m.id} />
            </div>
          </SectionCard>
        )}

        {m.codigo && !cerrada && !m.identificacion.contactoPrevio && (m.estado === "borrador" || m.estado === "preparacion_validada") && (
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
