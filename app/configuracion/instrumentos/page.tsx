"use client";

import React from "react";
import { Gauge } from "lucide-react";
import { ACCIONES } from "@/lib/config/permisos";
import { instrumentoVacio } from "@/lib/catalogos/nuevos";
import { estadoInstrumento } from "@/lib/catalogos/reglas";
import { NOMBRE_TIPO_INSTRUMENTO, TIPOS_INSTRUMENTO, type TipoInstrumento } from "@/lib/catalogos/tipos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { PaginaCatalogo } from "@/components/catalogos/PaginaCatalogo";
import { EtiquetaVigencia, SelectorEtiquetado } from "@/components/catalogos/Campos";
import { AdjuntosCampo } from "@/components/operacion/AdjuntosCampo";
import { FormField, StyledInput } from "@/components/recepcion/WizardUI";

const TIPOS = Object.fromEntries(TIPOS_INSTRUMENTO.map((t) => [t, NOMBRE_TIPO_INSTRUMENTO[t]])) as Record<TipoInstrumento, string>;

export default function InstrumentosPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion" volverTexto="Configuración" titulo="Instrumentos" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">{esCliente ? <Contenido /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}</main>
    </div>
  );
}

function Contenido() {
  return (
    <PaginaCatalogo
      catalogo="instrumentos"
      titulo="Instrumentos"
      subtitulo="Un instrumento vencido o sin fecha aparece «No verificado» y no se puede elegir donde la fuente exige verificación"
      icono={Gauge}
      roles={ACCIONES.editarInstrumentos}
      nuevo={instrumentoVacio}
      nombreDe={(i) => `${i.codigo} · ${NOMBRE_TIPO_INSTRUMENTO[i.tipo]}`}
      resumen={(i) => {
        const v = estadoInstrumento(i);
        return (
          <>
            {[i.marca, i.modelo].filter(Boolean).join(" ") || "Sin marca"} · {i.ubicacion} · verificación {i.verificacionReferencia || "—"} · {i.responsable || "sin responsable"}
            <span className="block mt-1">
              <EtiquetaVigencia vigente={v.vigente} texto={v.vigente ? `Verificado hasta ${v.hasta.split("-").reverse().join("/")}` : "No verificado"} />
              {!v.vigente && <span className="ml-2 text-[11px] text-red-700">{v.motivo}</span>}
            </span>
          </>
        );
      }}
      formulario={(i, set) => (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="ID" required>
              <StyledInput value={i.codigo} onChange={(e) => set({ codigo: e.target.value })} placeholder="Ej.: TM-01" />
            </FormField>
            <FormField label="Tipo" required>
              <SelectorEtiquetado etiqueta="Tipo de instrumento" valor={i.tipo} onCambiar={(tipo) => set({ tipo })} opciones={TIPOS} />
            </FormField>
            <FormField label="Ubicación" required>
              <StyledInput value={i.ubicacion} onChange={(e) => set({ ubicacion: e.target.value })} />
            </FormField>
            <FormField label="Responsable">
              <StyledInput value={i.responsable} onChange={(e) => set({ responsable: e.target.value })} />
            </FormField>
            <FormField label="Marca">
              <StyledInput value={i.marca} onChange={(e) => set({ marca: e.target.value })} />
            </FormField>
            <FormField label="Modelo">
              <StyledInput value={i.modelo} onChange={(e) => set({ modelo: e.target.value })} />
            </FormField>
            <FormField label="Referencia de la verificación" required={!!i.verificadoHasta}>
              <StyledInput value={i.verificacionReferencia} onChange={(e) => set({ verificacionReferencia: e.target.value })} placeholder="Ej.: VER-015" />
            </FormField>
            <FormField label="Verificación vigente hasta" ayuda="Vacío = No verificado">
              <StyledInput type="date" value={i.verificadoHasta} onChange={(e) => set({ verificadoHasta: e.target.value })} />
            </FormField>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-bold text-marine-light">Adjuntos (certificado o registro)</p>
            <AdjuntosCampo adjuntos={i.adjuntos} onCambiar={(adjuntos) => set({ adjuntos })} etiqueta="Adjuntar archivo" />
          </div>
        </div>
      )}
      columnasCSV={[
        { titulo: "ID", valor: (i) => i.codigo },
        { titulo: "Tipo", valor: (i) => NOMBRE_TIPO_INSTRUMENTO[i.tipo] },
        { titulo: "Ubicación", valor: (i) => i.ubicacion },
        { titulo: "Marca", valor: (i) => i.marca },
        { titulo: "Modelo", valor: (i) => i.modelo },
        { titulo: "Referencia de verificación", valor: (i) => i.verificacionReferencia },
        { titulo: "Verificado hasta", valor: (i) => i.verificadoHasta },
        { titulo: "Estado", valor: (i) => (estadoInstrumento(i).vigente ? "Verificado" : "No verificado") },
        { titulo: "Responsable", valor: (i) => i.responsable },
        { titulo: "Activo", valor: (i) => i.activo },
      ]}
    />
  );
}
