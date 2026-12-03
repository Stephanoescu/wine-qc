"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { NOMBRE_TIPO_EQUIPO } from "@/lib/catalogos/tipos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import {
  NOMBRE_ESTADO_TARJETA,
  accesorios,
  agregarAccesorio,
  elegirEquipo,
  estadoTarjeta,
  faltantesComprobacion,
  faltantesHallazgo,
  faltantesPantalla3,
  motivosNoConforme,
  puedeOperar,
  quitarAccesorio,
  registrarComprobacion,
  registrarHallazgo,
  tarjetaDe,
  type DatosComprobacion,
  type DatosHallazgo,
  type EstadoTarjeta,
} from "@/lib/trasiego/preparacion";
import { NOTA_TRA_3 } from "@/lib/trasiego/textos";
import { NOMBRE_ROL_EQUIPO, type EquipoLimpiezaTra, type FichaTrasiego, type ReferenciaConsultada, type RolEquipoTra } from "@/lib/trasiego/tipos";
import { useReloj } from "@/lib/use-reloj";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { SelectorEquipo } from "@/components/catalogos/Selectores";
import { CampoFechaHora } from "@/components/operacion/Datos";
import { Aviso, FormField, SectionCard, SiNo, StyledInput } from "@/components/recepcion/WizardUI";
import { GuiaTra, SiNoTexto, codigoTanque, quienCuando, refLimpiezaCatalogo } from "./Comunes";

type Guardar = (x: FichaTrasiego) => boolean;

const TONO_ESTADO: Record<EstadoTarjeta, string> = {
  pendiente: "bg-slate-100 text-slate-600 border-slate-200",
  conforme: "bg-emerald-50 text-emerald-800 border-emerald-200",
  no_conforme: "bg-red-50 text-red-800 border-red-200",
  en_correccion: "bg-amber-50 text-amber-900 border-amber-200",
};

export function Pantalla3Tra({ f, guardarFicha }: { f: FichaTrasiego; guardarFicha: Guardar }) {
  const actuando = useActuando();
  const permitido = !!actuando && puedeOperar({ rol: actuando.rol });
  const soloLectura = !!f.validacion;
  const [error, setError] = useState<string | null>(null);
  const [accesorio, setAccesorio] = useState("");
  const receptorId = f.tanques.receptorId;
  const manguera = tarjetaDe(f, "manguera");
  const bomba = tarjetaDe(f, "bomba");
  const actuales: Record<string, ReferenciaConsultada | null> = {};
  for (const t of [manguera, bomba]) if (t) actuales[t.equipoId] = refLimpiezaCatalogo(t.equipoId);
  const faltan = faltantesPantalla3(f, actuales);

  function ejecutar(fn: () => FichaTrasiego): boolean {
    try {
      const ok = guardarFicha(fn());
      if (ok) setError(null);
      return ok;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar");
      return false;
    }
  }

  function elegir(rol: "manguera" | "bomba", id: string) {
    const e = id ? getElemento("equipos", id) : null;
    ejecutar(() => elegirEquipo(f, rol, id, e ? `${NOMBRE_TIPO_EQUIPO[e.tipo]} ${e.codigo}` : ""));
  }

  const receptor: EquipoLimpiezaTra | null = tarjetaDe(f, "receptor");
  const receptorVirtual = receptor ?? (receptorId ? { id: "", rol: "receptor" as const, equipoId: receptorId, nombre: `Receptor ${codigoTanque(receptorId)}`, comprobaciones: [], hallazgos: [] } : null);

  return (
    <SectionCard title="Limpieza de los equipos" subtitle="Revisar cada equipo antes de conectarlo." icon={Sparkles}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={3} />
        {!soloLectura && !permitido && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.operarTrasiego)} para registrar la limpieza.</p>}

        {!soloLectura && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <FormField label="ID de manguera" required ayuda="Del catálogo de equipos; su limpieza se consulta abajo">
              <SelectorEquipo valor={manguera?.equipoId ?? ""} onCambiar={(e) => elegir("manguera", e?.id ?? "")} tipos={["manguera"]} etiqueta="Manguera" />
            </FormField>
            <FormField label="ID de bomba" required ayuda="La 04 usa esta misma manguera y bomba">
              <SelectorEquipo valor={bomba?.equipoId ?? ""} onCambiar={(e) => elegir("bomba", e?.id ?? "")} tipos={["bomba"]} etiqueta="Bomba" />
            </FormField>
          </div>
        )}

        {receptorVirtual ? (
          <TarjetaEquipo f={f} t={receptorVirtual} actual={null} soloLectura={soloLectura} permitido={permitido} ejecutar={ejecutar} />
        ) : (
          <Aviso tono="alerta" titulo="Elija el receptor en la pantalla 02" />
        )}
        {manguera && <TarjetaEquipo f={f} t={manguera} actual={actuales[manguera.equipoId]} soloLectura={soloLectura} permitido={permitido} ejecutar={ejecutar} />}
        {bomba && <TarjetaEquipo f={f} t={bomba} actual={actuales[bomba.equipoId]} soloLectura={soloLectura} permitido={permitido} ejecutar={ejecutar} />}
        {accesorios(f).map((t) => (
          <TarjetaEquipo key={t.id} f={f} t={t} actual={null} soloLectura={soloLectura} permitido={permitido} ejecutar={ejecutar} onQuitar={() => ejecutar(() => quitarAccesorio(f, t.id))} />
        ))}

        {!soloLectura && permitido && (
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <FormField label="Accesorio (opcional)">
              <StyledInput aria-label="Accesorio" value={accesorio} onChange={(e) => setAccesorio(e.target.value)} placeholder="ID y nombre, p. ej. ACC-01 acoples y juntas" />
            </FormField>
            <button type="button" disabled={!accesorio.trim()} onClick={() => ejecutar(() => agregarAccesorio(f, accesorio)) && setAccesorio("")} className="px-4 py-2.5 rounded-lg border border-marine/30 bg-white text-sm font-bold text-marine disabled:opacity-50">
              Agregar accesorio
            </button>
          </div>
        )}

        {retirados(f).length > 0 && (
          <p className="text-xs text-slate-500">Equipos reemplazados antes de validar (historial conservado): {retirados(f).map((e) => e.nombre).join(", ")}.</p>
        )}

        {error && <Aviso tono="error" titulo={error} />}
        {!soloLectura &&
          (faltan.length ? (
            <Aviso tono="alerta" titulo="No se puede validar la preparación todavía">
              <ul className="list-disc pl-5">
                {faltan.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </Aviso>
          ) : (
            <Aviso tono="ok" titulo="Todos los equipos están conformes: continúe con el montaje (pantalla 04)." />
          ))}
        <p className="text-xs text-slate-500">{NOTA_TRA_3} Los registros de limpieza se consultan o referencian; no se sustituyen con un simple check.</p>
      </div>
    </SectionCard>
  );
}

const retirados = (f: FichaTrasiego) => f.limpieza.equipos.filter((e) => e.retirado || (e.rol === "receptor" && e.equipoId !== f.tanques.receptorId));

function TarjetaEquipo({
  f,
  t,
  actual,
  soloLectura,
  permitido,
  ejecutar,
  onQuitar,
}: {
  f: FichaTrasiego;
  t: EquipoLimpiezaTra;
  actual: ReferenciaConsultada | null | undefined;
  soloLectura: boolean;
  permitido: boolean;
  ejecutar: (fn: () => FichaTrasiego) => boolean;
  onQuitar?: () => void;
}) {
  const estado = estadoTarjeta(t, actual);
  const ult = t.comprobaciones[t.comprobaciones.length - 1];
  const motivos = ult ? motivosNoConforme(t, ult, actual) : [];
  const catalogo = t.rol === "manguera" || t.rol === "bomba" ? (actual ?? null) : null;
  const eventos = [
    ...t.comprobaciones.map((c) => ({ k: c.id, orden: c.registro.fecha, nodo: <FilaComprobacion t={t} c={c} /> })),
    ...t.hallazgos.map((h) => ({
      k: h.id,
      orden: h.registro.fecha,
      nodo: (
        <li className="px-3 py-2 bg-amber-50/60">
          <p className="font-bold text-amber-900">Hallazgo · {textoFechaHora(h.hora)}</p>
          <p className="text-slate-700">
            {h.hallazgo} · Acción: {h.accion} · Responsable: {h.responsable}
          </p>
          <p className="text-[11px] text-slate-500">Registró {quienCuando(h.registro)}</p>
        </li>
      ),
    })),
  ].sort((a, b) => a.orden.localeCompare(b.orden));

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-black text-marine">{t.nombre}</p>
        <span className="text-[11px] font-bold text-slate-500">{NOMBRE_ROL_EQUIPO[t.rol]}</span>
        <span className={`ml-auto rounded-md border px-2 py-0.5 text-[11px] font-black uppercase tracking-wider ${TONO_ESTADO[estado]}`}>{NOMBRE_ESTADO_TARJETA[estado]}</span>
      </div>
      {catalogo && (
        <p className={`text-xs font-medium ${catalogo.vigente ? "text-slate-600" : "text-red-700 font-bold"}`}>
          Registro de limpieza en el catálogo: {catalogo.codigo || "sin registro"} · {catalogo.detalle}
        </p>
      )}
      {eventos.length > 0 && <ul className="flex flex-col divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs">{eventos.map((e) => <React.Fragment key={e.k}>{e.nodo}</React.Fragment>)}</ul>}

      {estado === "no_conforme" && (
        <Aviso tono="error" titulo="No conforme: solicite limpieza o corrección">
          <ul className="list-disc pl-5">
            {motivos.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Aviso>
      )}

      {!soloLectura && permitido && (estado === "pendiente" || estado === "en_correccion") && (
        <FormComprobacion f={f} t={t} catalogo={catalogo} actual={actual} ejecutar={ejecutar} />
      )}
      {!soloLectura && permitido && estado === "no_conforme" && <FormHallazgo f={f} t={t} motivos={motivos} actual={actual} ejecutar={ejecutar} />}
      {!soloLectura && permitido && onQuitar && estado === "pendiente" && (
        <button type="button" onClick={onQuitar} className="self-start text-xs font-bold text-slate-500 hover:underline">
          Quitar accesorio
        </button>
      )}
    </div>
  );
}

function FilaComprobacion({ t, c }: { t: EquipoLimpiezaTra; c: EquipoLimpiezaTra["comprobaciones"][number] }) {
  return (
    <li className="px-3 py-2">
      <p className="font-bold text-marine">
        {c.hallazgoId ? "Reinspección" : "Comprobación"} · {c.hora ? textoFechaHora(c.hora) : "hora no registrada (ficha anterior)"}
      </p>
      <p className="text-slate-700">
        Limpio y sin residuos: <SiNoTexto v={c.limpio} /> · Inspección física: <SiNoTexto v={c.inspeccion} />
        {t.rol === "receptor" && (
          <>
            {" "}
            · Tapa y juntas: <SiNoTexto v={c.tapaJuntas} /> · Venteos y alivios: <SiNoTexto v={c.venteos} />
          </>
        )}
      </p>
      <p className="text-slate-600">
        Registro de limpieza: {c.registroLimpieza || "—"} · Responsable de la limpieza: {c.responsableLimpieza || "—"}
      </p>
      <p className="text-[11px] text-slate-500">Registró {quienCuando(c.registro)}</p>
    </li>
  );
}

function FormComprobacion({
  f,
  t,
  catalogo,
  actual,
  ejecutar,
}: {
  f: FichaTrasiego;
  t: EquipoLimpiezaTra;
  catalogo: ReferenciaConsultada | null;
  actual: ReferenciaConsultada | null | undefined;
  ejecutar: (fn: () => FichaTrasiego) => boolean;
}) {
  const reloj = useReloj();
  const reinspeccion = t.hallazgos.length > 0;
  // La referencia vigente del catálogo se propone como dato consultado; las respuestas Sí/No nunca.
  const propuesta = !reinspeccion && catalogo?.vigente ? catalogo.codigo : "";
  const responsableCat = !reinspeccion && catalogo?.vigente ? (getElemento("equipos", t.equipoId)?.referencias.find((r) => r.codigo === catalogo.codigo)?.responsable ?? "") : "";
  const [d, setD] = useState<DatosComprobacion>({ hora: "", limpio: null, inspeccion: null, tapaJuntas: null, venteos: null, registroLimpieza: propuesta, responsableLimpieza: responsableCat });
  const datos = { ...d, hora: d.hora || reloj };
  const falta = faltantesComprobacion(t, datos, catalogo, actual);
  const etiqueta = t.nombre;

  function registrar() {
    const rol: RolEquipoTra = t.rol;
    ejecutar(() => registrarComprobacion(f, { tarjetaId: t.id || undefined, rol, equipoId: t.equipoId, nombre: t.nombre }, datos, catalogo, usuarioRegistro(), new Date().toISOString(), actual));
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3">
      <p className="text-sm font-bold text-marine-light">{reinspeccion ? "Reinspección después de la limpieza o corrección" : "Comprobación"}</p>
      <SiNo pregunta={`${etiqueta}: limpio y sin residuos`} value={d.limpio} siEsBueno onChange={(v) => setD((x) => ({ ...x, limpio: v }))} />
      <SiNo pregunta={`${etiqueta}: inspección física sin suciedad, residuos ni daños visibles`} value={d.inspeccion} siEsBueno onChange={(v) => setD((x) => ({ ...x, inspeccion: v }))} />
      {t.rol === "receptor" && (
        <>
          <SiNo pregunta="Tapa y juntas íntegras" value={d.tapaJuntas} siEsBueno onChange={(v) => setD((x) => ({ ...x, tapaJuntas: v }))} />
          <SiNo pregunta="Venteos y alivios operativos" value={d.venteos} siEsBueno onChange={(v) => setD((x) => ({ ...x, venteos: v }))} />
        </>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label={reinspeccion && catalogo && !catalogo.vigente ? "Código de la nueva limpieza" : "Código o fecha del registro de limpieza"} required>
          <StyledInput aria-label={`Registro de limpieza ${etiqueta}`} value={d.registroLimpieza} onChange={(e) => setD((x) => ({ ...x, registroLimpieza: e.target.value }))} placeholder="Registro vigente (p. ej. LIM-026)" />
        </FormField>
        <FormField label="Responsable de la limpieza" required>
          <StyledInput aria-label={`Responsable de la limpieza ${etiqueta}`} value={d.responsableLimpieza} onChange={(e) => setD((x) => ({ ...x, responsableLimpieza: e.target.value }))} placeholder="Quién limpió" />
        </FormField>
        <CampoFechaHora etiqueta={`Hora de la comprobación ${etiqueta}`} requerido valor={d.hora || reloj} onCambiar={(v) => setD((x) => ({ ...x, hora: v }))} ahora={reloj} />
      </div>
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button type="button" disabled={falta.length > 0} onClick={registrar} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        {reinspeccion ? "Registrar reinspección" : "Registrar comprobación"}
      </button>
    </div>
  );
}

function FormHallazgo({
  f,
  t,
  motivos,
  actual,
  ejecutar,
}: {
  f: FichaTrasiego;
  t: EquipoLimpiezaTra;
  motivos: string[];
  actual: ReferenciaConsultada | null | undefined;
  ejecutar: (fn: () => FichaTrasiego) => boolean;
}) {
  const reloj = useReloj();
  const [d, setD] = useState<DatosHallazgo>({ hallazgo: "", accion: "", hora: "", responsable: "" });
  const datos = { ...d, hora: d.hora || reloj };
  const falta = faltantesHallazgo(t, datos, actual);
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-amber-50/60 border border-amber-200 p-3">
      <p className="text-sm font-bold text-amber-900">Hallazgo y acción (el No se conserva)</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <FormField label="Hallazgo" required>
          <StyledInput aria-label={`Hallazgo ${t.nombre}`} value={d.hallazgo} onChange={(e) => setD((x) => ({ ...x, hallazgo: e.target.value }))} placeholder={motivos[0] ?? "Qué se encontró"} />
        </FormField>
        <FormField label="Acción solicitada" required>
          <StyledInput aria-label={`Acción ${t.nombre}`} value={d.accion} onChange={(e) => setD((x) => ({ ...x, accion: e.target.value }))} placeholder="Limpieza o corrección solicitada" />
        </FormField>
        <FormField label="Responsable" required>
          <StyledInput aria-label={`Responsable del hallazgo ${t.nombre}`} value={d.responsable} onChange={(e) => setD((x) => ({ ...x, responsable: e.target.value }))} placeholder="Quién atiende la acción" />
        </FormField>
        <CampoFechaHora etiqueta={`Hora del hallazgo ${t.nombre}`} requerido valor={d.hora || reloj} onCambiar={(v) => setD((x) => ({ ...x, hora: v }))} ahora={reloj} />
      </div>
      {falta.length > 0 && <p className="text-xs font-medium text-slate-500">Falta: {falta.join(" · ")}</p>}
      <button
        type="button"
        disabled={falta.length > 0}
        onClick={() => ejecutar(() => registrarHallazgo(f, t.id, datos, usuarioRegistro(), new Date().toISOString(), actual))}
        className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
      >
        Guardar hallazgo
      </button>
    </div>
  );
}
