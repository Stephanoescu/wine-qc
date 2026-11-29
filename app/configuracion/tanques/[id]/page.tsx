"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Ban, Container, Scale } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { getElemento } from "@/lib/catalogos/almacen";
import { litros, NOMBRE_ESTADO_TANQUE, estadoTanque } from "@/lib/catalogos/reglas";
import { NOMBRE_TIPO_TANQUE } from "@/lib/catalogos/tipos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { ajustarContenido, anularMovimiento, getMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque, efecto, litrosLibres, movimientosDe } from "@/lib/movimientos/contenido";
import { NOMBRE_MODULO, NOMBRE_TIPO_MOVIMIENTO, type Movimiento } from "@/lib/movimientos/tipos";
import { formatear } from "@/lib/recepcion/validacion";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { fechaHora } from "@/components/lote/InformeLote";
import { BotonCSV } from "@/components/operacion/Basicos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";

const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);

export default function TanquePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion/tanques" volverTexto="Tanques" titulo="Tanque" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {esCliente ? <Detalle id={decodeURIComponent(id)} /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}
      </main>
    </div>
  );
}

function Detalle({ id }: { id: string }) {
  const actuando = useActuando();
  const t = getElemento("tanques", id);
  const [movs, setMovs] = useState<Movimiento[]>(() => getMovimientos());
  const [nuevoL, setNuevoL] = useState("");
  const [fuente, setFuente] = useState("");
  const [motivo, setMotivo] = useState("");
  const [anulando, setAnulando] = useState<string | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  if (!t) {
    return (
      <div className="text-center py-16 flex flex-col gap-3">
        <p className="text-lg font-black text-marine">Tanque no encontrado</p>
        <Link href="/configuracion/tanques" className="text-sm font-bold text-gold-dark hover:underline">
          ← Volver a Tanques
        </Link>
      </div>
    );
  }
  const c = contenidoTanque(t.id, movs);
  const libres = litrosLibres(t, c.litros);
  const propios = movimientosDe(t.id, movs).reverse();
  const puedeAjustar = !!actuando && puede(actuando.usuario.roles, ACCIONES.ajustarContenido);

  function ajustar() {
    const v = litros(nuevoL) ?? (nuevoL.trim() === "0" ? 0 : null);
    if (v === null) return setMensaje({ tono: "error", texto: "Indique el contenido verificado en L (0 o más)." });
    const r = ajustarContenido(t!.id, v, { motivo, fuenteVolumen: fuente, lotes: c.lotes }, usuarioRegistro(), new Date().toISOString());
    if (!r.ok) return setMensaje({ tono: "error", texto: r.error });
    setMovs(getMovimientos());
    setNuevoL("");
    setMotivo("");
    setFuente("");
    setMensaje({ tono: "ok", texto: "Ajuste registrado." });
  }

  function anular(mid: string) {
    const r = anularMovimiento(mid, motivoAnulacion, usuarioRegistro(), new Date().toISOString());
    if (!r.ok) return setMensaje({ tono: "error", texto: r.error });
    setMovs(getMovimientos());
    setAnulando(null);
    setMotivoAnulacion("");
  }

  return (
    <>
      <SectionCard title={`${t.codigo} · ${NOMBRE_TIPO_TANQUE[t.tipo]}`} subtitle={t.ubicacion} icon={Container}>
        <div className="flex flex-col gap-3">
          <EtiquetaDemo de={t} />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Dato e="Estado" v={NOMBRE_ESTADO_TANQUE[estadoTanque(t, c.litros)]} />
            <Dato e="Contenido actual" v={L(c.litros)} />
            <Dato e="Límite real de trabajo" v={t.limiteRealL ? `${t.limiteRealL} L` : "Sin acreditar"} />
            <Dato e="Litros libres" v={L(libres)} />
          </div>
          <p className="text-sm font-medium text-slate-700">
            Lotes que contiene: <strong>{c.lotes.length ? c.lotes.map((l) => l.codigoLote).join(", ") : "ninguno"}</strong>
            <span className="block text-xs text-slate-500">Los que entraron desde la última vez que el tanque quedó vacío.</span>
          </p>
          {c.negativo && <Aviso tono="alerta" titulo="Los movimientos llegaron a dar un contenido negativo: revise si falta registrar una entrada." />}
          <p className="text-xs text-slate-500">
            Capacidad nominal (referencia): {t.capacidadNominalL ? `${t.capacidadNominalL} L · ${t.capacidadNominalFuente}` : "—"} · Límite real: {t.limiteRealFuente || "—"}
          </p>
        </div>
      </SectionCard>

      <SectionCard title="Ajuste manual del contenido" subtitle="Solo Producción/Planta o Calidad, con motivo; queda en los movimientos" icon={Scale}>
        {!puedeAjustar ? (
          <Aviso tono="info" titulo={`${motivoSinRol(ACCIONES.ajustarContenido)} para ajustar el contenido`} />
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Contenido verificado (L)" required ayuda={`Actual según movimientos: ${L(c.litros)}`}>
                <NumeroInput unidad="L" value={nuevoL} onChange={setNuevoL} />
              </FormField>
              <FormField label="Fuente del volumen" required>
                <StyledInput value={fuente} onChange={(e) => setFuente(e.target.value)} placeholder="Ej.: regla del tanque" />
              </FormField>
            </div>
            <FormField label="Motivo" required>
              <StyledInput value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </FormField>
            <button type="button" onClick={ajustar} disabled={!nuevoL.trim() || !fuente.trim() || !motivo.trim()} className="self-start px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
              Registrar ajuste
            </button>
          </div>
        )}
        {mensaje && (
          <div className="mt-3">
            <Aviso tono={mensaje.tono} titulo={mensaje.texto} />
          </div>
        )}
      </SectionCard>

      <SectionCard title="Movimientos" subtitle="Entradas, salidas y ajustes; un movimiento no se borra, se anula con motivo" icon={Container}>
        <div className="flex flex-col gap-3">
          <BotonCSV
            nombre={`movimientos-${t.codigo}`}
            filas={propios}
            columnas={[
              { titulo: "Fecha de registro", valor: (m) => fechaHora(m.fecha) },
              { titulo: "Hora del hecho", valor: (m) => m.horaHecho ?? "" },
              { titulo: "Tipo", valor: (m) => NOMBRE_TIPO_MOVIMIENTO[m.tipo] },
              { titulo: "Litros (efecto)", valor: (m) => (m.anulado ? 0 : efecto(m)) },
              { titulo: "Lotes", valor: (m) => m.lotes.map((l) => l.codigoLote).join(", ") },
              { titulo: "Origen", valor: (m) => `${NOMBRE_MODULO[m.origen.modulo]} · ${m.origen.detalle}` },
              { titulo: "Fuente del volumen", valor: (m) => m.fuenteVolumen ?? "" },
              { titulo: "Motivo", valor: (m) => m.motivo ?? "" },
              { titulo: "Usuario", valor: (m) => `${m.usuario.nombre} (${m.usuario.rol})` },
              { titulo: "Anulado", valor: (m) => (m.anulado ? `${m.anulado.motivo} · ${m.anulado.por}` : "") },
            ]}
          />
          {propios.length === 0 ? (
            <p className="text-sm font-medium text-slate-500">Sin movimientos.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
              {propios.map((m) => (
                <li key={m.id} className={`p-3 text-sm flex flex-col gap-1 ${m.anulado ? "bg-slate-50 text-slate-400" : ""}`}>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className={`font-mono font-black ${m.anulado ? "line-through" : efecto(m) >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {efecto({ ...m, anulado: undefined }) >= 0 ? "+" : ""}
                      {formatear(efecto({ ...m, anulado: undefined }), 2, 0)} L
                    </span>
                    <span className="font-bold text-marine">{NOMBRE_TIPO_MOVIMIENTO[m.tipo]}</span>
                    <span className="text-slate-600">{NOMBRE_MODULO[m.origen.modulo]}</span>
                    <EtiquetaDemo de={m} />
                    <span className="ml-auto text-xs text-slate-500">{fechaHora(m.fecha)}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {m.origen.detalle}
                    {m.lotes.length ? ` · lotes ${m.lotes.map((l) => l.codigoLote).join(", ")}` : ""}
                    {m.horaHecho ? ` · hora ${m.horaHecho}` : ""}
                    {m.fuenteVolumen ? ` · fuente: ${m.fuenteVolumen}` : ""}
                    {m.motivo ? ` · motivo: ${m.motivo}` : ""} · {m.usuario.nombre} ({m.usuario.rol || "sin rol"})
                  </p>
                  {m.anulado ? (
                    <p className="text-xs font-bold text-slate-500">
                      Anulado: {m.anulado.motivo} · {m.anulado.por} · {fechaHora(m.anulado.fecha)}
                    </p>
                  ) : (
                    puedeAjustar &&
                    m.origen.modulo === "manual" &&
                    (anulando === m.id ? (
                      <div className="flex flex-wrap gap-2">
                        <StyledInput value={motivoAnulacion} onChange={(e) => setMotivoAnulacion(e.target.value)} placeholder="Motivo de la anulación" />
                        <button type="button" disabled={!motivoAnulacion.trim()} onClick={() => anular(m.id)} className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold disabled:opacity-50">
                          Anular
                        </button>
                        <button type="button" onClick={() => setAnulando(null)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-600">
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setAnulando(m.id)} className="self-start inline-flex items-center gap-1 text-xs font-bold text-red-700">
                        <Ban className="w-3.5 h-3.5" /> Anular ajuste
                      </button>
                    ))
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-500">Los movimientos de los módulos (p. ej. Trituración) se ajustan desde la operación que los generó, al editar su informe.</p>
        </div>
      </SectionCard>
    </>
  );
}

function Dato({ e, v }: { e: string; v: string }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{e}</p>
      <p className="text-sm font-bold text-marine">{v}</p>
    </div>
  );
}
