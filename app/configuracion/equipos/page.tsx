"use client";

import React from "react";
import { Plus, Trash2, Wrench } from "lucide-react";
import { ACCIONES } from "@/lib/config/permisos";
import { equipoVacio, referenciaVacia } from "@/lib/catalogos/nuevos";
import { referenciaVigente } from "@/lib/catalogos/reglas";
import { NOMBRE_TIPO_EQUIPO, NOMBRE_TIPO_REFERENCIA, TIPOS_EQUIPO, TIPOS_REFERENCIA, type Equipo, type ReferenciaEquipo, type TipoEquipo, type TipoReferencia } from "@/lib/catalogos/tipos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { PaginaCatalogo } from "@/components/catalogos/PaginaCatalogo";
import { EtiquetaVigencia, SelectorEtiquetado } from "@/components/catalogos/Campos";
import { AdjuntosCampo } from "@/components/operacion/AdjuntosCampo";
import { FormField, StyledInput } from "@/components/recepcion/WizardUI";

const TIPOS = Object.fromEntries(TIPOS_EQUIPO.map((t) => [t, NOMBRE_TIPO_EQUIPO[t]])) as Record<TipoEquipo, string>;
const TIPOS_REF = Object.fromEntries(TIPOS_REFERENCIA.map((t) => [t, NOMBRE_TIPO_REFERENCIA[t]])) as Record<TipoReferencia, string>;

export default function EquiposPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion" volverTexto="Configuración" titulo="Equipos" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">{esCliente ? <Contenido /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}</main>
    </div>
  );
}

function Vigencias({ e }: { e: Equipo }) {
  return (
    <span className="flex flex-wrap gap-1 mt-1">
      {TIPOS_REFERENCIA.map((t) => {
        const v = referenciaVigente(e, t);
        if (!v.ref) return null;
        return <EtiquetaVigencia key={t} vigente={v.estado.vigente} texto={`${NOMBRE_TIPO_REFERENCIA[t]} ${v.estado.vigente ? `hasta ${v.estado.hasta.split("-").reverse().join("/")}` : "vencida"}`} />;
      })}
    </span>
  );
}

function Referencias({ refs, onCambiar }: { refs: ReferenciaEquipo[]; onCambiar: (r: ReferenciaEquipo[]) => void }) {
  const set = (id: string, c: Partial<ReferenciaEquipo>) => onCambiar(refs.map((r) => (r.id === id ? { ...r, ...c } : r)));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-marine-light">Referencias de limpieza, mantenimiento, calibración y prueba de alarma</p>
      <p className="text-xs text-slate-500">Se referencian los registros vigentes; no se sustituyen con un simple check.</p>
      {refs.map((r) => (
        <div key={r.id} className="grid grid-cols-2 sm:grid-cols-[10rem_minmax(0,1fr)_9rem_9rem_minmax(0,1fr)_2rem] gap-2 items-end rounded-lg bg-white border border-slate-200 p-2">
          <FormField label="Tipo">
            <SelectorEtiquetado etiqueta="Tipo de referencia" valor={r.tipo} onCambiar={(tipo) => set(r.id, { tipo })} opciones={TIPOS_REF} />
          </FormField>
          <FormField label="Código" required>
            <StyledInput value={r.codigo} onChange={(e) => set(r.id, { codigo: e.target.value })} placeholder="LIM-024" />
          </FormField>
          <FormField label="Fecha" required>
            <StyledInput type="date" value={r.fecha} onChange={(e) => set(r.id, { fecha: e.target.value })} />
          </FormField>
          <FormField label="Vigente hasta">
            <StyledInput type="date" value={r.vigenteHasta} onChange={(e) => set(r.id, { vigenteHasta: e.target.value })} />
          </FormField>
          <FormField label="Responsable" required>
            <StyledInput value={r.responsable} onChange={(e) => set(r.id, { responsable: e.target.value })} />
          </FormField>
          <button type="button" onClick={() => onCambiar(refs.filter((x) => x.id !== r.id))} className="p-2 text-slate-400 hover:text-red-600" aria-label="Quitar referencia">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onCambiar([...refs, referenciaVacia()])} className="self-start inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-marine">
        <Plus className="w-4 h-4" /> Referencia
      </button>
    </div>
  );
}

function Contenido() {
  return (
    <PaginaCatalogo
      catalogo="equipos"
      titulo="Equipos"
      subtitulo="Anexo C de Maceración y equipos de Trasiego"
      icono={Wrench}
      roles={ACCIONES.editarEquipos}
      nuevo={equipoVacio}
      nombreDe={(e) => `${e.codigo} · ${NOMBRE_TIPO_EQUIPO[e.tipo]}`}
      resumen={(e) => (
        <>
          {[e.marca, e.modelo].filter(Boolean).join(" ") || "Sin marca"} · {e.ubicacion}
          {e.capacidad && ` · capacidad ${e.capacidad}`}
          {e.adjuntos.length > 0 && ` · ${e.adjuntos.length} adjunto(s)`}
          <Vigencias e={e} />
        </>
      )}
      formulario={(e, set) => (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="ID" required>
              <StyledInput value={e.codigo} onChange={(ev) => set({ codigo: ev.target.value })} placeholder="Ej.: EQ-SEP-01" />
            </FormField>
            <FormField label="Tipo" required>
              <SelectorEtiquetado etiqueta="Tipo de equipo" valor={e.tipo} onCambiar={(tipo) => set({ tipo })} opciones={TIPOS} />
            </FormField>
            <FormField label="Ubicación" required>
              <StyledInput value={e.ubicacion} onChange={(ev) => set({ ubicacion: ev.target.value })} />
            </FormField>
            <FormField label="Ficha">
              <StyledInput value={e.ficha} onChange={(ev) => set({ ficha: ev.target.value })} placeholder="Código o referencia de la ficha técnica" />
            </FormField>
            <FormField label="Marca">
              <StyledInput value={e.marca} onChange={(ev) => set({ marca: ev.target.value })} />
            </FormField>
            <FormField label="Modelo">
              <StyledInput value={e.modelo} onChange={(ev) => set({ modelo: ev.target.value })} />
            </FormField>
            <FormField label="Capacidad (con unidad)">
              <StyledInput value={e.capacidad} onChange={(ev) => set({ capacidad: ev.target.value })} placeholder="Ej.: 10 000 L/h" />
            </FormField>
            <FormField label="Medio de carga o separación">
              <StyledInput value={e.medio} onChange={(ev) => set({ medio: ev.target.value })} />
            </FormField>
            <FormField label="Entrada">
              <StyledInput value={e.entrada} onChange={(ev) => set({ entrada: ev.target.value })} />
            </FormField>
            <FormField label="Salida">
              <StyledInput value={e.salida} onChange={(ev) => set({ salida: ev.target.value })} />
            </FormField>
            <FormField label="Duración">
              <StyledInput value={e.duracion} onChange={(ev) => set({ duracion: ev.target.value })} />
            </FormField>
            <FormField label="Fuente">
              <StyledInput value={e.fuente} onChange={(ev) => set({ fuente: ev.target.value })} placeholder="De dónde salen los datos" />
            </FormField>
          </div>
          <Referencias refs={e.referencias} onCambiar={(referencias) => set({ referencias })} />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-bold text-marine-light">Adjuntos (soporte original)</p>
            <AdjuntosCampo adjuntos={e.adjuntos} onCambiar={(adjuntos) => set({ adjuntos })} etiqueta="Adjuntar archivo" />
          </div>
        </div>
      )}
      columnasCSV={[
        { titulo: "ID", valor: (e) => e.codigo },
        { titulo: "Tipo", valor: (e) => NOMBRE_TIPO_EQUIPO[e.tipo] },
        { titulo: "Ubicación", valor: (e) => e.ubicacion },
        { titulo: "Marca", valor: (e) => e.marca },
        { titulo: "Modelo", valor: (e) => e.modelo },
        { titulo: "Ficha", valor: (e) => e.ficha },
        { titulo: "Capacidad", valor: (e) => e.capacidad },
        ...TIPOS_REFERENCIA.map((t) => ({
          titulo: `${NOMBRE_TIPO_REFERENCIA[t]} vigente hasta`,
          valor: (e: Equipo) => {
            const v = referenciaVigente(e, t);
            return v.ref ? `${v.ref.codigo} · ${v.ref.vigenteHasta || "sin fecha"}${v.estado.vigente ? "" : " (vencida)"}` : "";
          },
        })),
        { titulo: "Activo", valor: (e) => e.activo },
      ]}
    />
  );
}
