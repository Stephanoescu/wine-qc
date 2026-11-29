"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, CloudOff, Download, HardDrive, Loader2, RefreshCw } from "lucide-react";
import { ACCIONES, puede } from "@/lib/config/permisos";
import { fechaHoraLima } from "@/lib/fecha";
import { descargarRespaldo, type FuenteRespaldo } from "@/lib/recepcion/respaldo";
import { useSesion } from "@/lib/sesion/estado";
import { getConflictos, getPendientes, type Conflicto } from "@/lib/sync/cola";
import { NOMBRE_COLECCION } from "@/lib/sync/colecciones";
import { camposEnConflicto, claveRuta, reaplicar } from "@/lib/sync/diferencias";
import { etiquetaRuta, textoValor } from "@/lib/sync/etiquetas-ruta";
import { datosPrevios, descartarDatosPrevios, registroLocal, resolverConflicto, sincronizarAhora, useSync } from "@/lib/sync/motor";
import { normalizarFusion } from "@/lib/sync/normalizar";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";

function descargarJSON(nombre: string, datos: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function codigoDe(c: Conflicto): string {
  for (const v of [c.actual, c.mio, c.base]) {
    const x = v as { codigoLote?: string; version?: number } | null;
    if (x?.codigoLote) return x.codigoLote;
    if (typeof x?.version === "number") return `versión ${x.version}`;
  }
  return c.registroId.slice(0, 8);
}

export default function SincronizacionPage() {
  const sync = useSync();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/inicio" volverTexto="Inicio" titulo="Sincronización" />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        <Contenido key={sync.version} />
      </main>
    </div>
  );
}

function Contenido() {
  const sync = useSync();
  const sesion = useSesion();
  const [conflictos, setConflictos] = useState(() => getConflictos());
  const [pendientes] = useState(() => getPendientes().filter((p) => p.usuarioId === sesion.usuario?.id));
  const [ocupado, setOcupado] = useState(false);

  const sincronizar = async () => {
    setOcupado(true);
    await sincronizarAhora();
    setConflictos(getConflictos());
    setOcupado(false);
  };

  return (
    <>
      <SectionCard title="Estado" subtitle="Los cambios se guardan en el dispositivo y se envían a la base compartida" icon={RefreshCw}>
        <div className="flex flex-col gap-3">
          {sync.modoLocal ? (
            <Aviso tono="alerta" titulo="Modo local: Supabase no está configurado">
              La app usa solo los datos de este dispositivo. Configure las variables de entorno de Supabase.
            </Aviso>
          ) : sync.enLinea ? (
            <p className="flex items-center gap-2 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" /> Con conexión
              {sync.ultimaSincronizacion && <span className="font-medium text-slate-500">· última sincronización {fechaHoraLima(sync.ultimaSincronizacion)}</span>}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <CloudOff className="w-4 h-4" /> Sin conexión · los cambios pendientes se enviarán al recuperar la conexión
            </p>
          )}
          <p className="text-sm font-medium text-slate-700">
            Cambios pendientes de sincronizar: <strong>{sync.pendientes}</strong>
            {pendientes.length > 0 && (
              <span className="text-slate-500">
                {" "}
                ({[...new Set(pendientes.map((p) => (p.tipo === "guardar" || p.tipo === "eliminar" ? NOMBRE_COLECCION[p.coleccion] : p.tipo === "borrador" ? "Borrador" : "Fotos")))].join(", ")})
              </span>
            )}
          </p>
          {sync.ultimoError && <p className="text-xs font-bold text-red-700">Último error: {sync.ultimoError}</p>}
          {!sync.modoLocal && (
            <button
              type="button"
              onClick={() => void sincronizar()}
              disabled={ocupado}
              className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${ocupado ? "animate-spin" : ""}`} /> Sincronizar ahora
            </button>
          )}
        </div>
      </SectionCard>

      {conflictos.length === 0 ? (
        <Aviso tono="ok" titulo="No hay conflictos por resolver" />
      ) : (
        conflictos.map((c) => <TarjetaConflicto key={c.id} c={c} onResuelto={() => setConflictos(getConflictos())} />)
      )}

      {sync.datosPrevios > 0 && <DatosPrevios esAdmin={!!sesion.usuario && puede(sesion.usuario.roles, ACCIONES.importarRespaldo)} />}
    </>
  );
}

function TarjetaConflicto({ c: original, onResuelto }: { c: Conflicto; onResuelto: () => void }) {
  // La versión actual es la que tiene ahora el dispositivo (incluye lo guardado después del conflicto).
  const [c] = useState<Conflicto>(() => (original.tipo === "conflicto" && original.actual ? { ...original, actual: registroLocal(original.coleccion, original.registroId) ?? original.actual } : original));
  const campos = c.mio && c.actual ? camposEnConflicto(c.base, c.mio, c.actual) : [];
  const [elegidos, setElegidos] = useState<Set<string>>(() => new Set(campos.filter((x) => !x.choque).map((x) => claveRuta(x.ruta))));
  const titulo = `${NOMBRE_COLECCION[c.coleccion]} ${codigoDe(c)}`;
  const alternar = (k: string) =>
    setElegidos((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const descargar = () => descargarJSON(`mis-cambios-${c.coleccion}-${codigoDe(c)}.json`, { coleccion: c.coleccion, registro: c.registroId, mio: c.mio, base: c.base, actual: c.actual, error: c.error });

  function reaplicarElegidos() {
    const rutas = campos.filter((x) => elegidos.has(claveRuta(x.ruta))).map((x) => x.ruta);
    if (rutas.length === 0) return;
    if (!confirm(`¿Reaplicar ${rutas.length} campo(s) suyos sobre la versión actual de ${titulo}? Los demás campos quedan como están en la versión actual.`)) return;
    const final = normalizarFusion(c.coleccion, reaplicar(c.actual, c.mio, rutas), new Date().toISOString());
    resolverConflicto(c.id, final);
    onResuelto();
  }

  function descartar() {
    if (!confirm("¿Descartar sus cambios y quedarse con la versión actual? Puede descargarlos antes como respaldo.")) return;
    resolverConflicto(c.id, null);
    onResuelto();
  }

  function recrear() {
    if (!confirm(`¿Volver a crear ${titulo} con sus datos?`)) return;
    resolverConflicto(c.id, c.mio);
    onResuelto();
  }

  const botonSec = "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50";
  return (
    <SectionCard
      title={c.tipo === "rechazo" ? `Cambio rechazado: ${titulo}` : `Conflicto: ${titulo}`}
      subtitle={
        c.tipo === "rechazo"
          ? (c.error ?? "El servidor no aceptó el cambio")
          : c.actual
            ? `Cambió en otro dispositivo${c.actualizadoPor ? ` (${c.actualizadoPor})` : ""}${c.actualizadoEn ? ` el ${fechaHoraLima(c.actualizadoEn)}` : ""}`
            : "Se eliminó en otro dispositivo"
      }
      icon={AlertTriangle}
    >
      <div className="flex flex-col gap-4">
        {c.tipo === "rechazo" ? (
          <p className="text-sm font-medium text-slate-700">
            Sus datos no se guardaron en la base. El registro volvió a la última versión aceptada. Descárguelos si los necesita y corrija lo indicado.
          </p>
        ) : c.eliminacion ? (
          <p className="text-sm font-medium text-slate-700">
            Usted eliminó este registro, pero otra persona lo cambió antes. Quedó la versión actual; si aún quiere eliminarlo, hágalo desde su informe.
          </p>
        ) : !c.actual ? (
          <p className="text-sm font-medium text-slate-700">Mientras usted lo editaba, otra persona lo eliminó.</p>
        ) : campos.length === 0 ? (
          <p className="text-sm font-medium text-slate-700">Sus cambios ya coinciden con la versión actual.</p>
        ) : (
          <>
            <p className="text-sm font-medium text-slate-700">
              Elija los campos suyos que quiere reaplicar sobre la versión actual. Los marcados «También cambió» tienen otro valor en la versión actual.
            </p>
            <div className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
                    <th className="px-3 py-2 w-10">Reaplicar</th>
                    <th className="px-3 py-2">Campo</th>
                    <th className="px-3 py-2">Mi valor</th>
                    <th className="px-3 py-2">Valor actual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {campos.map((x) => {
                    const k = claveRuta(x.ruta);
                    return (
                      <tr key={k} className={x.choque ? "bg-amber-50/60" : ""}>
                        <td className="px-3 py-2">
                          <input type="checkbox" checked={elegidos.has(k)} onChange={() => alternar(k)} aria-label={`Reaplicar ${etiquetaRuta(x.ruta, c.mio, c.actual)}`} className="w-4 h-4" />
                        </td>
                        <td className="px-3 py-2 font-bold text-marine">
                          {etiquetaRuta(x.ruta, c.mio, c.actual)}
                          {x.choque && <span className="ml-2 text-[10px] font-black uppercase text-amber-800">También cambió</span>}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">{textoValor(x.mio)}</td>
                        <td className="px-3 py-2 text-slate-600">{textoValor(x.actual)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {c.tipo === "conflicto" && !!c.actual && campos.length > 0 && (
            <button
              type="button"
              disabled={elegidos.size === 0}
              onClick={reaplicarElegidos}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-400"
            >
              Reaplicar {elegidos.size} campo(s)
            </button>
          )}
          {c.tipo === "conflicto" && !c.actual && !c.eliminacion && c.mio !== null && (
            <button type="button" onClick={recrear} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold">
              Volver a crear con mis datos
            </button>
          )}
          {c.mio !== null && (
            <button type="button" onClick={descargar} className={botonSec}>
              <Download className="w-4 h-4" /> Descargar mis cambios (JSON)
            </button>
          )}
          <button type="button" onClick={descartar} className={`${botonSec} text-red-700!`}>
            {c.tipo === "rechazo" || c.eliminacion || campos.length === 0 ? "Cerrar aviso" : "Descartar mis cambios"}
          </button>
        </div>
      </div>
    </SectionCard>
  );
}

function DatosPrevios({ esAdmin }: { esAdmin: boolean }) {
  const [ocupado, setOcupado] = useState(false);
  const [descargado, setDescargado] = useState(false);
  const [quitado, setQuitado] = useState(false);
  const d = datosPrevios();

  async function descargar() {
    setOcupado(true);
    try {
      await descargarRespaldo(undefined, d as unknown as FuenteRespaldo, "viticontrol-datos-previos");
      setDescargado(true);
    } finally {
      setOcupado(false);
    }
  }

  if (quitado) return <Aviso tono="ok" titulo="Se quitaron los datos anteriores de este dispositivo" />;
  return (
    <SectionCard title="Datos guardados antes de la base compartida" subtitle="Solo están en este dispositivo" icon={HardDrive}>
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-slate-700">
          Este dispositivo tiene {d.lotes.length} lote(s), {d.trituraciones.length} registro(s) de trituración, {d.gapsVersiones.length} versión(es) de la tabla de gaps
          y {d.comprobaciones.length} comprobación(es) registrados antes de pasar a la base compartida. No se mezclaron con los datos compartidos.
          Descárguelos como respaldo y {esAdmin ? "impórtelos desde Administración" : "entréguelos al Administrador para importarlos"}.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void descargar()}
            disabled={ocupado}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:opacity-50"
          >
            {ocupado ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Descargar respaldo
          </button>
          <button
            type="button"
            disabled={!descargado}
            onClick={() => {
              if (!confirm("¿Quitar estos datos de este dispositivo? Hágalo solo si ya descargó el respaldo.")) return;
              descartarDatosPrevios();
              setQuitado(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-600 disabled:opacity-50"
            title={descargado ? "" : "Descargue primero el respaldo"}
          >
            Ya lo descargué: quitar de este dispositivo
          </button>
        </div>
      </div>
    </SectionCard>
  );
}
