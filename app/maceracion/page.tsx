"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LineChart, SlidersHorizontal, Wrench } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { getMaceraciones } from "@/lib/maceracion/almacen";
import { TITULO_MACERACION } from "@/lib/maceracion/textos";
import {
  NOMBRE_ESTADO_MACERACION,
  NOMBRE_RESULTADO,
  type EstadoMaceracion,
  type Maceracion,
} from "@/lib/maceracion/tipos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { useReloj } from "@/lib/use-reloj";
import {
  aMinutos,
  horario,
  minutosEntre,
  textoFechaHora,
  textoHora,
  textoMinutos,
} from "@/lib/maceracion/tiempo";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { ListadoOperaciones } from "@/components/operacion/ListadoOperaciones";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { BotonCSV } from "@/components/operacion/Basicos";
import { COLUMNAS_FICHAS, filasFichas } from "@/lib/maceracion/exportar";
import { getIncidencias } from "@/lib/operacion/incidencias";

const ESTADOS = Object.keys(NOMBRE_ESTADO_MACERACION) as EstadoMaceracion[];

export default function MaceracionPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina
        volverHref="/inicio"
        volverTexto="Inicio"
        titulo="Maceración"
      />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black text-marine">
            {TITULO_MACERACION}
          </h1>
          <p className="text-sm font-medium text-slate-500">
            Lote, ID, tanque, parámetros aplicados, inicio real, tiempo
            transcurrido, próxima alerta y estado.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/maceracion/parametros"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50"
          >
            <SlidersHorizontal className="w-4 h-4" /> Parámetros de maceración
          </Link>
          <Link
            href="/configuracion/equipos"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50"
          >
            <Wrench className="w-4 h-4" /> Equipos
          </Link>
          <Link
            href="/maceracion/spc"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50"
          >
            <LineChart className="w-4 h-4" /> Seguimiento SPC
          </Link>
        </div>
        {esCliente ? (
          <Listado />
        ) : (
          <p className="text-marine font-bold text-center py-20">Cargando...</p>
        )}
      </main>
    </div>
  );
}

function Listado() {
  const router = useRouter();
  const fichas = getMaceraciones();
  const filas = fichas.map((m) => ({
    id: m.id,
    codigo: m.codigo,
    lotes: [m.identificacion.codigoLote],
    estado: m.estado,
    abierta: m.estado !== "cancelada" && m.estado !== "evaluacion",
    updatedAt: m.updatedAt,
    m,
  }));
  const csv = filasFichas(
    fichas,
    getIncidencias(),
    (id) => getElemento("tanques", id)?.codigo ?? "",
    (c, id) => getElemento(c, id)?.nombre ?? "",
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <BotonCSV
          nombre="maceraciones"
          columnas={COLUMNAS_FICHAS}
          filas={csv}
          etiqueta="Exportar fichas (CSV)"
        />
        <span className="text-xs font-medium text-slate-500">
          Datos faltantes quedan vacíos (no cero). Base para el SPC.
        </span>
      </div>
      <ListadoOperaciones
        operaciones={filas}
        estados={ESTADOS}
        nombreEstado={(e) => NOMBRE_ESTADO_MACERACION[e as EstadoMaceracion]}
        hrefDe={(o) => `/maceracion/${encodeURIComponent(o.id)}`}
        onNuevo={() => router.push("/maceracion/nueva")}
        etiquetaNuevo="Nueva maceración"
        vacio="Aún no hay maceraciones."
        detalle={(o) => <Detalle m={o.m} />}
      />
    </div>
  );
}

function Detalle({ m }: { m: Maceracion }) {
  const reloj = useReloj();
  const t = m.identificacion.tanqueId
    ? getElemento("tanques", m.identificacion.tanqueId)?.codigo
    : null;
  const p = m.parametros.perfil;
  const cp = m.identificacion.contactoPrevio;
  const inicio = m.inicio.registro
    ? m.inicio.primerContacto
    : cp
      ? `${cp.fecha}T${cp.hora}`
      : "";
  const fin = m.separacion.registro ? m.separacion.fin : "";
  const d = inicio ? minutosEntre(inicio, fin || reloj) : null;
  const h =
    m.inicio.registro && !fin ? horario(inicio, p?.valores ?? {}) : null;
  const ahora = aMinutos(reloj);
  let alerta = "—";
  let urgente = false;
  if (h && ahora !== null) {
    if (ahora < aMinutos(h.prealerta)!)
      alerta = `prealerta ${textoHora(h.prealerta, reloj)}`;
    else if (ahora < aMinutos(h.maximo)!) {
      alerta = `máximo ${textoHora(h.maximo, reloj)}`;
      urgente = true;
    } else {
      alerta = `máximo superado (${textoHora(h.maximo, reloj)})`;
      urgente = true;
    }
  }
  return (
    <span className="flex flex-wrap gap-x-2">
      <span>
        {m.identificacion.codigoLote || "Sin lote"} <EtiquetaDemo de={m} />
      </span>
      <span>· {t ?? "sin tanque"}</span>
      <span>· {p ? `${p.codigo} v${p.version}` : "sin perfil"}</span>
      <span>
        · inicio{" "}
        {inicio
          ? textoFechaHora(inicio)
          : m.inicio.desconocido
            ? "desconocido"
            : "—"}
      </span>
      <span>
        · {fin ? "duración" : "transcurrido"}{" "}
        {d === null ? "—" : textoMinutos(d)}
      </span>
      <span className={urgente ? "font-bold text-red-700" : ""}>
        · próxima alerta {alerta}
      </span>
      <strong className="text-marine">
        · {NOMBRE_ESTADO_MACERACION[m.estado]}
        {m.evaluaciones.length
          ? `: ${NOMBRE_RESULTADO[m.evaluaciones[m.evaluaciones.length - 1].resultado]}`
          : ""}
      </strong>
    </span>
  );
}
