"use client";

import React, { useState } from "react";
import { Pipette } from "lucide-react";
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { ENSAYO, dosisEquivalente, volumenAcumuladoUl } from "@/lib/dosificacion/calculo";
import { NOMBRE_FIN_ENSAYO, estadoEnsayo, finalizarEnsayo, finesPermitidos, guardarLectura, registrarAdicion, textoFin } from "@/lib/dosificacion/ensayo";
import { rolPermite } from "@/lib/dosificacion/muestreo";
import { muestraTrabajo } from "@/lib/dosificacion/reglas";
import type { FichaDosificacion, FilaEnsayo, TipoFinEnsayo } from "@/lib/dosificacion/tipos";
import { textoFechaHora, textoHora } from "@/lib/maceracion/tiempo";
import { formatear, validarNumero } from "@/lib/recepcion/validacion";
import { useReloj } from "@/lib/use-reloj";
import { VerComoHacerlo } from "@/components/operacion/Basicos";
import { CampoFechaHora, Caja, Grilla, localDeISO } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { GuiaDosificacion } from "./Guia";
import { EtiquetaLaboratorio } from "./Pantalla6";

const g2 = (x: number) => formatear(x, 2, 2);
const equivalencia = (n: number) => (n === 0 ? "Sin adición (0 µL)" : `${volumenAcumuladoUl(n)} µL → ${g2(dosisEquivalente(n))} g/L`);

export function Pantalla7({ f, guardarFicha, bloqueada }: { f: FichaDosificacion; guardarFicha: (x: FichaDosificacion) => boolean; bloqueada: boolean }) {
  const actuando = useActuando();
  const permitido = !bloqueada && !!actuando && rolPermite({ rol: actuando.rol }, ACCIONES.ensayoDos);
  const v = f.parametros.perfil?.valores ?? {};
  const e = estadoEnsayo(f);
  const m = muestraTrabajo(f);
  const [error, setError] = useState<string | null>(null);
  const preparada = !!f.solucion?.preparada;
  // Fila «Sin adición» antes del pH inicial, o la fila con la lectura pendiente.
  const pendiente: FilaEnsayo | null = e.finalizado ? null : e.filas.length === 0 ? (preparada ? { n: 0, ph: "", hora: "", por: "" } : null) : e.pendiente;

  function ejecutar(fn: () => FichaDosificacion): boolean {
    try {
      const ok = guardarFicha(fn());
      if (ok) setError(null);
      return ok;
    } catch (x) {
      setError(x instanceof Error ? x.message : "No se pudo registrar");
      return false;
    }
  }

  return (
    <SectionCard title="Registrar el ensayo por incrementos" subtitle="50 mL de la muestra de trabajo; adiciones de 25 µL de la solución al 50 % m/v." icon={Pipette}>
      <div className="flex flex-col gap-5">
        <EtiquetaLaboratorio />
        <GuiaDosificacion pantalla={7} />
        <Grilla>
          <Caja etiqueta="Muestra de trabajo">
            {m ? `${m.muestra} · pH ${m.ph} · AT ${m.at} g/L` : "—"}
            <span className="block text-xs font-medium text-slate-500">{ENSAYO.muestraMl} mL iniciales · control sin ácido reservado aparte</span>
          </Caja>
          <Caja etiqueta="Solución">
            {ENSAYO.concentracion} (masa/volumen)
            <span className="block text-xs font-medium text-slate-500">{f.solucion?.preparada ? `${f.solucion.identificacion} · lote ${f.solucion.loteProducto}` : "Sin solución preparada (pantalla 6)"}</span>
          </Caja>
          <Caja etiqueta="Objetivo de pH">{v.phObjetivo || "Sin objetivo en el perfil"}</Caja>
          <Caja etiqueta="Tope autorizado del ensayo" tono={e.tope === null ? "error" : "normal"}>
            {e.tope === null ? "Sin tope aprobado" : `${g2(e.tope)} g/L = ${volumenAcumuladoUl(e.nMax)} µL (${e.nMax} adiciones)`}
            <span className="block text-xs font-medium opacity-80">La serie hasta 2,00 g/L del procedimiento no es un límite legal universal.</span>
          </Caja>
        </Grilla>
        {e.tope === null && <Aviso tono="error" titulo="Sin tope aprobado en Parámetros de Dosificación: el registro de adiciones queda deshabilitado." />}
        <p className="text-sm font-medium text-slate-700">
          Cada incremento: <strong className="text-marine">25 µL = 0,025 mL = 0,25 g/L</strong> respecto de 50 mL. µL acumulados = 25 × n; dosis equivalente en g/L = 0,25 × n. Son equivalencias del ensayo; no son dosis autorizadas para el tanque.
        </p>

        <ol className="flex flex-col gap-2" aria-label="Filas del ensayo">
          {e.filas
            .filter((r) => r !== pendiente)
            .map((r) => (
              <li key={r.n} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-xl border border-slate-200 px-3 py-2.5">
                <span className="text-sm font-black text-marine min-w-[10.5rem]">{equivalencia(r.n)}</span>
                <span className="text-sm text-slate-700">
                  pH <strong className="text-marine text-base">{r.ph}</strong>
                </span>
                <span className="text-xs text-slate-500">
                  {r.adicion ? `adición ${textoHora(r.adicion.hora)} · ` : ""}lectura {textoHora(r.hora)} · {r.por}
                </span>
                {r.observacion && <span className="basis-full text-xs text-slate-600">Observación: {r.observacion}</span>}
              </li>
            ))}
          {pendiente && <FilaPendiente fila={pendiente} permitido={permitido} onGuardar={(d) => ejecutar(() => guardarLectura(f, d, usuarioRegistro()))} />}
        </ol>

        {!e.finalizado && e.filas.length > 0 && <Adicion f={f} permitido={permitido} onAdicion={(hora) => ejecutar(() => registrarAdicion(f, { hora }, usuarioRegistro()))} />}
        {!permitido && !bloqueada && !e.finalizado && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.ensayoDos)} para registrar el ensayo.</p>}
        {error && <Aviso tono="error" titulo={error} />}

        {e.finalizado ? (
          <Aviso tono="ok" titulo={`Ensayo finalizado · ${f.ensayo!.finalizado!.por.nombre} · ${textoFechaHora(localDeISO(f.ensayo!.finalizado!.fecha))}`}>
            {f.ensayo!.motivoFin}. Continúe con la confirmación de las dosis candidatas (pantalla 8).
          </Aviso>
        ) : (
          e.ultimaLectura && !e.pendiente && permitido && <Finalizar f={f} onFinalizar={(tipo, detalle) => ejecutar(() => finalizarEnsayo(f, { tipo, detalle }, usuarioRegistro(), new Date().toISOString()))} />
        )}

        <VerComoHacerlo titulo="Ver equivalencias (tabla 5.2)">
          <table className="w-full max-w-sm text-sm">
            <thead className="text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-1">Solución acumulada</th>
                <th className="py-1">Dosis equivalente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Array.from({ length: 9 }, (_, n) => (
                <tr key={n} className={e.tope !== null && n > e.nMax ? "text-slate-400" : ""}>
                  <td className="py-1">{volumenAcumuladoUl(n)} µL</td>
                  <td className="py-1">{n === 0 ? "0 g/L" : `${g2(dosisEquivalente(n))} g/L`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs">No medir contando gotas. En gris, lo que supera el tope del perfil.</p>
        </VerComoHacerlo>
      </div>
    </SectionCard>
  );
}

function FilaPendiente({ fila, permitido, onGuardar }: { fila: FilaEnsayo; permitido: boolean; onGuardar: (d: { ph: string; hora: string; observacion: string }) => boolean }) {
  const reloj = useReloj();
  const [ph, setPh] = useState("");
  const [hora, setHora] = useState("");
  const [obs, setObs] = useState("");
  const phOk = validarNumero(ph, { min: 0, max: 14 }).valor !== null;
  return (
    <li className="flex flex-col gap-3 rounded-xl border-2 border-marine/30 bg-marine/5 px-3 py-3">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <span className="text-sm font-black text-marine">{equivalencia(fila.n)}</span>
        <span className="text-xs font-bold text-amber-900">{fila.n === 0 ? "Registre el pH inicial" : `Adición registrada ${fila.adicion ? textoHora(fila.adicion.hora) : ""}: lectura pendiente`}</span>
      </div>
      {permitido ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-[10rem_minmax(0,1fr)] gap-x-4 gap-y-3 items-start">
            <FormField label="pH (lectura estable)" required>
              <NumeroInput aria-label={fila.n === 0 ? "pH inicial" : `pH con ${volumenAcumuladoUl(fila.n)} µL`} value={ph} onChange={setPh} placeholder="pH" />
            </FormField>
            <CampoFechaHora etiqueta="Hora de la lectura" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
            <div className="sm:col-span-2">
              <FormField label="Observación">
                <StyledInput aria-label="Observación de la lectura" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Opcional" />
              </FormField>
            </div>
          </div>
          <button type="button" disabled={!phOk} onClick={() => onGuardar({ ph, hora: hora || reloj, observacion: obs }) && (setPh(""), setObs(""), setHora(""))} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
            Guardar lectura
          </button>
        </>
      ) : (
        <p className="text-xs text-slate-500">Lectura pendiente.</p>
      )}
    </li>
  );
}

function Adicion({ f, permitido, onAdicion }: { f: FichaDosificacion; permitido: boolean; onAdicion: (hora: string) => boolean }) {
  const reloj = useReloj();
  const e = estadoEnsayo(f);
  const [confirmando, setConfirmando] = useState(false);
  const [hora, setHora] = useState("");
  const siguiente = (e.filas[e.filas.length - 1]?.n ?? 0) + 1;
  if (e.motivoSinAdicion) return <Aviso tono={e.objetivoAlcanzado || e.topeAlcanzado ? "info" : "alerta"} titulo={e.motivoSinAdicion} />;
  if (!permitido) return null;
  return confirmando ? (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">¿Añadió 25 µL con micropipeta a la misma porción? Quedará {equivalencia(siguiente)}.</p>
      <CampoFechaHora etiqueta="Hora de la adición" requerido valor={hora || reloj} onCambiar={setHora} ahora={reloj} />
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={() => setConfirmando(false)} className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
          Cancelar
        </button>
        <button type="button" onClick={() => onAdicion(hora || reloj) && (setConfirmando(false), setHora(""))} className="px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold">
          Confirmar adición realizada
        </button>
      </div>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirmando(true)} className="self-start px-6 py-3 rounded-xl border-2 border-marine text-marine text-sm font-bold hover:bg-marine/5">
      Registrar adición de 25 µL
    </button>
  );
}

function Finalizar({ f, onFinalizar }: { f: FichaDosificacion; onFinalizar: (tipo: TipoFinEnsayo, detalle: string) => boolean }) {
  const fines = finesPermitidos(f);
  const [tipo, setTipo] = useState<TipoFinEnsayo | "">("");
  const [detalle, setDetalle] = useState("");
  const elegido = tipo && fines.includes(tipo) ? tipo : "";
  const listo = !!elegido && (elegido !== "revision" || !!detalle.trim());
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <p className="text-sm font-bold text-marine-light">Finalizar ensayo</p>
      <div role="radiogroup" aria-label="Motivo de parada" className="flex flex-wrap gap-2">
        {fines.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={elegido === t} onClick={() => setTipo(t)} className={`px-3 py-2 rounded-lg border-2 text-sm font-bold ${elegido === t ? "border-marine bg-marine/5 text-marine" : "border-slate-200 text-slate-600"}`}>
            {NOMBRE_FIN_ENSAYO[t]}
          </button>
        ))}
      </div>
      <FormField label={elegido === "revision" ? "Condición de revisión" : "Detalle"} required={elegido === "revision"}>
        <StyledInput aria-label="Detalle del motivo de parada" value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder={elegido === "revision" ? "Qué se observó y quién debe evaluarlo" : "Opcional"} />
      </FormField>
      {elegido && <p className="text-xs font-medium text-slate-600">Se guardará: «{textoFin(f, elegido, detalle)}»</p>}
      <button type="button" disabled={!listo} onClick={() => onFinalizar(elegido as TipoFinEnsayo, detalle)} className="self-end px-6 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
        Finalizar ensayo
      </button>
    </div>
  );
}
