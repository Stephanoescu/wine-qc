"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { getDosificaciones } from "@/lib/dosificacion/almacen";
import { calculoOrden } from "@/lib/dosificacion/reglas";
import { TITULO_DOSIFICACION } from "@/lib/dosificacion/textos";
import { NOMBRE_ESTADO_DOSIFICACION, type EstadoDosificacion, type FichaDosificacion } from "@/lib/dosificacion/tipos";
import { formatear } from "@/lib/recepcion/validacion";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { ListadoOperaciones } from "@/components/operacion/ListadoOperaciones";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";

const ESTADOS = Object.keys(NOMBRE_ESTADO_DOSIFICACION) as EstadoDosificacion[];
const CERRADAS: EstadoDosificacion[] = ["orden_autorizada", "sin_correccion", "otro_tratamiento"];

export default function DosificacionPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/inicio" volverTexto="Inicio" titulo="Dosificación" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black text-marine">{TITULO_DOSIFICACION}</h1>
          <p className="text-sm font-medium text-slate-500">Tanque, lotes de origen, parámetros, decisión de Enología, dosis seleccionada, cantidad y estado de la orden.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dosificacion/parametros" className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50">
            <SlidersHorizontal className="w-4 h-4" /> Parámetros de Dosificación
          </Link>
        </div>
        {esCliente ? <Listado /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}
      </main>
    </div>
  );
}

function Listado() {
  const router = useRouter();
  const filas = getDosificaciones().map((f) => ({
    id: f.id,
    codigo: f.codigo,
    lotes: f.identificacion.lotes.map((l) => l.codigoLote),
    estado: f.estado,
    abierta: !CERRADAS.includes(f.estado),
    updatedAt: f.updatedAt,
    f,
  }));
  return (
    <ListadoOperaciones
      operaciones={filas}
      estados={ESTADOS}
      nombreEstado={(e) => NOMBRE_ESTADO_DOSIFICACION[e as EstadoDosificacion]}
      hrefDe={(o) => `/dosificacion/${encodeURIComponent(o.id)}`}
      onNuevo={() => router.push("/dosificacion/nueva")}
      etiquetaNuevo="Nueva operación"
      vacio="Aún no hay operaciones de Dosificación."
      detalle={(o) => <Detalle f={o.f} />}
    />
  );
}

function Detalle({ f }: { f: FichaDosificacion }) {
  const t = f.identificacion.tanqueId ? getElemento("tanques", f.identificacion.tanqueId)?.codigo : null;
  const c = calculoOrden(f);
  return (
    <span className="flex flex-wrap gap-x-2">
      <span>
        {t ?? "sin tanque"} <EtiquetaDemo de={f} />
      </span>
      <span>· {f.identificacion.lotes.map((l) => l.codigoLote).join(", ") || "sin lotes"}</span>
      <span>· {f.parametros.perfil ? `${f.parametros.perfil.codigo} v${f.parametros.perfil.version}` : "sin perfil"}</span>
      {f.seleccion && <span>· {formatear(f.seleccion.dosisGL, 2, 2)} g/L</span>}
      {c.gramos !== null && <span>· {formatear(c.gramos, 3, 0)} g</span>}
      <strong className="text-marine">· {NOMBRE_ESTADO_DOSIFICACION[f.estado]}</strong>
    </span>
  );
}
