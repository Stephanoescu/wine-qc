"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { getElemento } from "@/lib/catalogos/almacen";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { getIncidencias } from "@/lib/operacion/incidencias";
import { getTrasiegos } from "@/lib/trasiego/almacen";
import { COLUMNAS_FICHAS_TRA, filasFichasTra } from "@/lib/trasiego/exportar";
import { TITULO_TRASIEGO } from "@/lib/trasiego/textos";
import { NOMBRE_ESTADO_TRASIEGO, type EstadoTrasiego, type FichaTrasiego } from "@/lib/trasiego/tipos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { BotonCSV } from "@/components/operacion/Basicos";
import { ListadoOperaciones } from "@/components/operacion/ListadoOperaciones";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { localDeISO } from "@/components/operacion/Datos";

const ESTADOS = Object.keys(NOMBRE_ESTADO_TRASIEGO) as EstadoTrasiego[];

export default function TrasiegoPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/inicio" volverTexto="Inicio" titulo="Trasiegos" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black text-marine">{TITULO_TRASIEGO}</h1>
          <p className="text-sm font-medium text-slate-500">ID, lote, origen, receptor, fecha, estado y acción «Abrir / continuar».</p>
        </div>
        {esCliente ? <Listado /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}
      </main>
    </div>
  );
}

function Listado() {
  const router = useRouter();
  const fichas = getTrasiegos();
  const csv = filasFichasTra(fichas, getIncidencias(), (id) => getElemento("tanques", id)?.codigo ?? "");
  const filas = fichas.map((f) => ({
    id: f.id,
    codigo: f.codigo,
    lotes: [f.identificacion.codigoLote],
    estado: f.estado,
    abierta: f.estado !== "cerrada" && f.estado !== "no_ejecutado",
    updatedAt: f.updatedAt,
    f,
  }));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <BotonCSV nombre="trasiegos" columnas={COLUMNAS_FICHAS_TRA} filas={csv} etiqueta="Exportar fichas (CSV)" />
        <span className="text-xs font-medium text-slate-500">Datos faltantes quedan vacíos (no cero).</span>
      </div>
      <ListadoOperaciones
        operaciones={filas}
        estados={ESTADOS}
        nombreEstado={(e) => NOMBRE_ESTADO_TRASIEGO[e as EstadoTrasiego]}
        hrefDe={(o) => `/trasiego/${encodeURIComponent(o.id)}`}
        onNuevo={() => router.push("/trasiego/nuevo")}
        etiquetaNuevo="Nuevo trasiego"
        vacio="Aún no hay trasiegos."
        detalle={(o) => <Detalle f={o.f} />}
      />
    </div>
  );
}

function Detalle({ f }: { f: FichaTrasiego }) {
  const t = (id: string) => (id ? getElemento("tanques", id)?.codigo ?? "—" : "—");
  return (
    <span className="flex flex-wrap gap-x-2">
      <span>
        {f.identificacion.codigoLote || "Sin lote"} <EtiquetaDemo de={f} />
      </span>
      <span>
        · {t(f.tanques.origenId)} → {t(f.tanques.receptorId)}
      </span>
      <span>· {f.transferencia.inicioReal ? textoFechaHora(f.transferencia.inicioReal) : textoFechaHora(localDeISO(f.creadoEn || f.updatedAt))}</span>
      <strong className="text-marine">· {NOMBRE_ESTADO_TRASIEGO[f.estado]}</strong>
    </span>
  );
}
