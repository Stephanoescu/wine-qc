"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Container } from "lucide-react";
import { ACCIONES } from "@/lib/config/permisos";
import { tanqueVacio } from "@/lib/catalogos/nuevos";
import { NOMBRE_ESTADO_TANQUE, estadoTanque } from "@/lib/catalogos/reglas";
import { NOMBRE_TIPO_TANQUE, TIPOS_TANQUE, type Tanque, type TipoTanque } from "@/lib/catalogos/tipos";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque, litrosLibres } from "@/lib/movimientos/contenido";
import { formatear } from "@/lib/recepcion/validacion";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { PaginaCatalogo } from "@/components/catalogos/PaginaCatalogo";
import { SelectorEtiquetado } from "@/components/catalogos/Campos";
import { FormField, NumeroInput, StyledInput } from "@/components/recepcion/WizardUI";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 0, 0)} L`);
const TIPOS = Object.fromEntries(TIPOS_TANQUE.map((t) => [t, NOMBRE_TIPO_TANQUE[t]])) as Record<TipoTanque, string>;

export default function TanquesPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion" volverTexto="Configuración" titulo="Tanques" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">{esCliente ? <Contenido /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}</main>
    </div>
  );
}

function Contenido() {
  const movs = getMovimientos();
  const datos = (t: Tanque) => {
    const c = contenidoTanque(t.id, movs);
    return { c, estado: estadoTanque(t, c.litros), libres: litrosLibres(t, c.litros) };
  };
  return (
    <PaginaCatalogo
      catalogo="tanques"
      titulo="Tanques"
      subtitulo="El contenido se calcula a partir de los movimientos; no desde kg ni desde la capacidad"
      icono={Container}
      roles={ACCIONES.editarTanques}
      nuevo={tanqueVacio}
      nombreDe={(t) => t.codigo}
      resumen={(t) => {
        const d = datos(t);
        return (
          <>
            {NOMBRE_TIPO_TANQUE[t.tipo]} · {t.ubicacion} · <strong>{NOMBRE_ESTADO_TANQUE[d.estado]}</strong>
            <br />
            Contenido {L(d.c.litros)} · límite real {t.limiteRealL ? `${t.limiteRealL} L` : "sin acreditar"} · libres {L(d.libres)} · nominal {t.capacidadNominalL ? `${t.capacidadNominalL} L` : "—"}
            {d.c.lotes.length > 0 && (
              <>
                <br />
                Lotes: {d.c.lotes.map((l) => l.codigoLote).join(", ")}
              </>
            )}
          </>
        );
      }}
      extra={(t) => (
        <Link href={`/configuracion/tanques/${encodeURIComponent(t.id)}`} className="self-start inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:underline">
          Contenido y movimientos <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      )}
      formulario={(t, set) => (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Código" required>
            <StyledInput value={t.codigo} onChange={(e) => set({ codigo: e.target.value })} placeholder="Ej.: T-05" />
          </FormField>
          <FormField label="Tipo" required>
            <SelectorEtiquetado etiqueta="Tipo de tanque" valor={t.tipo} onCambiar={(tipo) => set({ tipo })} opciones={TIPOS} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Ubicación" required>
              <StyledInput value={t.ubicacion} onChange={(e) => set({ ubicacion: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Capacidad nominal (L)" ayuda="Referencia; no es el límite de llenado">
            <NumeroInput unidad="L" value={t.capacidadNominalL} onChange={(v) => set({ capacidadNominalL: v })} placeholder="—" />
          </FormField>
          <FormField label="Fuente de la capacidad nominal" required={t.capacidadNominalL.trim() !== ""}>
            <StyledInput value={t.capacidadNominalFuente} onChange={(e) => set({ capacidadNominalFuente: e.target.value })} placeholder="Ej.: placa del fabricante" />
          </FormField>
          <FormField label="Límite real de trabajo (L)" ayuda="Máxima carga autorizada (Anexo C). Vacío = sin acreditar">
            <NumeroInput unidad="L" value={t.limiteRealL} onChange={(v) => set({ limiteRealL: v })} placeholder="—" />
          </FormField>
          <FormField label="Fuente del límite real" required={t.limiteRealL.trim() !== ""}>
            <StyledInput value={t.limiteRealFuente} onChange={(e) => set({ limiteRealFuente: e.target.value })} placeholder="Ej.: Anexo C, confirmado por Planta" />
          </FormField>
          <label className="sm:col-span-2 flex items-center gap-2 text-sm font-bold text-slate-700">
            <input type="checkbox" checked={t.fueraDeServicio} onChange={(e) => set({ fueraDeServicio: e.target.checked })} /> Fuera de servicio
          </label>
          <div className="sm:col-span-2">
            <FormField label="Observaciones">
              <StyledInput value={t.observaciones} onChange={(e) => set({ observaciones: e.target.value })} />
            </FormField>
          </div>
        </div>
      )}
      columnasCSV={[
        { titulo: "Código", valor: (t) => t.codigo },
        { titulo: "Tipo", valor: (t) => NOMBRE_TIPO_TANQUE[t.tipo] },
        { titulo: "Ubicación", valor: (t) => t.ubicacion },
        { titulo: "Capacidad nominal (L)", valor: (t) => t.capacidadNominalL },
        { titulo: "Fuente nominal", valor: (t) => t.capacidadNominalFuente },
        { titulo: "Límite real (L)", valor: (t) => t.limiteRealL },
        { titulo: "Fuente límite real", valor: (t) => t.limiteRealFuente },
        { titulo: "Estado", valor: (t) => NOMBRE_ESTADO_TANQUE[datos(t).estado] },
        { titulo: "Contenido (L)", valor: (t) => datos(t).c.litros },
        { titulo: "Lotes", valor: (t) => datos(t).c.lotes.map((l) => l.codigoLote).join(", ") },
        { titulo: "Activo", valor: (t) => t.activo },
      ]}
    />
  );
}
