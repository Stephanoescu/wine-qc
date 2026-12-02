"use client";

import React from "react";
import { Cylinder } from "lucide-react";
import { getCatalogo, getElemento } from "@/lib/catalogos/almacen";
import { getMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import { formatear } from "@/lib/recepcion/validacion";
import { bloqueosPantalla2, calculoTanques } from "@/lib/trasiego/reglas";
import type { FichaTrasiego } from "@/lib/trasiego/tipos";
import { SelectorInstrumento } from "@/components/catalogos/Selectores";
import { Caja, Grilla } from "@/components/operacion/Datos";
import { Aviso, FormField, NumeroInput, SectionCard, SiNo, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { GuiaTra, contadorVigente } from "./Comunes";

type Set = (fn: (f: FichaTrasiego) => FichaTrasiego) => void;
const L = (n: number | null) => (n === null ? "—" : `${formatear(n, 2, 0)} L`);
const texto = (n: number) => String(n).replace(".", ",");
const FUENTE = "Movimientos de tanque (inventario de la app)";

export function Pantalla2Tra({ f, set, soloLectura }: { f: FichaTrasiego; set: Set; soloLectura: boolean }) {
  const t = f.tanques;
  const setT = (c: Partial<FichaTrasiego["tanques"]>) => set((x) => ({ ...x, tanques: { ...x.tanques, ...c } }));
  const tanques = getCatalogo("tanques").filter((x) => x.activo && !x.fueraDeServicio);
  const c = calculoTanques(f);
  const bloqueos = bloqueosPantalla2(f, contadorVigente(f));

  function elegirOrigen(id: string) {
    const cont = id ? contenidoTanque(id, getMovimientos()).litros : null;
    setT({ origenId: id, disponibleOrigenL: cont === null ? "" : texto(cont), fuenteInventario: FUENTE });
  }
  function elegirReceptor(id: string) {
    const tq = id ? getElemento("tanques", id) : null;
    const cont = id ? contenidoTanque(id, getMovimientos()) : null;
    setT({
      receptorId: id,
      limiteReceptorL: tq?.limiteRealL ?? "",
      contenidoReceptorL: cont ? texto(cont.litros) : "",
      receptor: cont ? (cont.litros > 0 ? "ocupado" : "vacio") : "",
      loteReceptor: cont && cont.litros > 0 ? cont.lotes.map((l) => l.codigoLote).join(", ") : "",
      fuenteInventario: FUENTE,
    });
  }

  if (soloLectura)
    return (
      <SectionCard title="Tanques y volumen" subtitle="Comprobar que existe vino y espacio suficiente para recibirlo." icon={Cylinder}>
        <div className="flex flex-col gap-5">
          <GuiaTra pantalla={2} />
          <Grilla>
            <Caja etiqueta="Tanque de origen">{getElemento("tanques", t.origenId)?.codigo ?? "—"}</Caja>
            <Caja etiqueta="Tanque receptor">{getElemento("tanques", t.receptorId)?.codigo ?? "—"}</Caja>
            <Caja etiqueta="Volumen programado (L)">{L(c.programado)}</Caja>
            <Caja etiqueta="Disponible en origen (L)">{L(c.disponible)}</Caja>
            <Caja etiqueta="Límite autorizado receptor (L)">{L(c.limite)}</Caja>
            <Caja etiqueta="Contenido inicial receptor (L)">
              {L(c.contenido)}
              <span className="block text-xs font-medium text-slate-500">{t.receptor === "ocupado" ? `Ocupado: ${t.loteReceptor} · autorización ${t.autorizacionCalidad}` : "Receptor vacío"}</span>
            </Caja>
            <Caja etiqueta="Litros libres (L)" auto>
              {L(c.libres)}
            </Caja>
            <Caja etiqueta="Punto de control 50 % (L)" auto>
              {L(c.punto50)}
            </Caja>
            <Caja etiqueta="Contador" span>
              {getElemento("instrumentos", t.contadorId)?.codigo ?? "—"} · verificación vigente · pantalla legible
              <span className="block text-xs font-medium text-slate-500">Referencia de inventario: {t.fuenteInventario}</span>
            </Caja>
          </Grilla>
          <p className="text-sm font-medium text-slate-500">
            Capacidad suficiente: {L(c.libres)} libres para {L(c.programado)} programados. Los 5 000 L son nominales de referencia, no límite de llenado automático.
          </p>
        </div>
      </SectionCard>
    );

  return (
    <SectionCard title="Tanques y volumen" subtitle="Comprobar que existe vino y espacio suficiente para recibirlo." icon={Cylinder}>
      <div className="flex flex-col gap-5">
        <GuiaTra pantalla={2} />
        <Grilla>
          <FormField label="Tanque de origen" required>
            <select aria-label="Tanque de origen" value={t.origenId} onChange={(e) => elegirOrigen(e.target.value)} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Elija el origen…
              </option>
              {tanques.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.codigo} · {x.ubicacion}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Tanque receptor" required>
            <select aria-label="Tanque receptor" value={t.receptorId} onChange={(e) => elegirReceptor(e.target.value)} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Elija el receptor…
              </option>
              {tanques.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.codigo} · {x.ubicacion}
                </option>
              ))}
            </select>
          </FormField>
          <div className="sm:col-span-2">
            <SiNo pregunta="Origen y receptor coinciden con la orden" value={t.coincidenOrden} siEsBueno onChange={(v) => setT({ coincidenOrden: v })} />
          </div>
          <FormField label="Volumen programado (L)" required>
            <NumeroInput unidad="L" value={t.programadoL} onChange={(v) => setT({ programadoL: v })} placeholder="Mayor que cero" />
          </FormField>
          <FormField label="Disponible en origen (L)" required ayuda="Del inventario; corrija si la ficha autorizada indica otro valor">
            <NumeroInput unidad="L" value={t.disponibleOrigenL} onChange={(v) => setT({ disponibleOrigenL: v })} placeholder="—" />
          </FormField>
          <FormField label="Límite autorizado receptor (L)" required ayuda="Límite real del catálogo (no la capacidad nominal)">
            <NumeroInput unidad="L" value={t.limiteReceptorL} onChange={(v) => setT({ limiteReceptorL: v })} placeholder="—" />
          </FormField>
          <FormField label="Contenido inicial receptor (L)" required>
            <NumeroInput unidad="L" value={t.contenidoReceptorL} onChange={(v) => setT({ contenidoReceptorL: v })} placeholder="—" />
          </FormField>
          <Caja etiqueta="Litros libres (L)" auto>
            {L(c.libres)}
          </Caja>
          <Caja etiqueta="Punto de control 50 % (L)" auto>
            {L(c.punto50)}
          </Caja>
          <FormField label="Referencia de inventario" required>
            <StyledInput value={t.fuenteInventario} onChange={(e) => setT({ fuenteInventario: e.target.value })} placeholder="Inventario o ficha autorizada" />
          </FormField>
          <FormField label="Receptor" required>
            <select aria-label="Receptor vacío u ocupado" value={t.receptor} onChange={(e) => setT({ receptor: e.target.value as FichaTrasiego["tanques"]["receptor"] })} className={`${inputBaseClasses} py-2!`}>
              <option value="" disabled>
                Vacío u ocupado…
              </option>
              <option value="vacio">Vacío</option>
              <option value="ocupado">Ocupado</option>
            </select>
          </FormField>
          {t.receptor === "ocupado" && (
            <>
              <FormField label="Lote existente en el receptor" required>
                <StyledInput value={t.loteReceptor} onChange={(e) => setT({ loteReceptor: e.target.value })} placeholder="Código del lote" />
              </FormField>
              <FormField label="Autorización de Calidad" required>
                <StyledInput value={t.autorizacionCalidad} onChange={(e) => setT({ autorizacionCalidad: e.target.value })} placeholder="Referencia de la autorización" />
              </FormField>
            </>
          )}
          <FormField label="ID del contador" required>
            <SelectorInstrumento valor={t.contadorId} onCambiar={(i) => setT({ contadorId: i?.id ?? "" })} tipos={["contador_litros"]} etiqueta="Contador" />
          </FormField>
          <SiNo pregunta="Pantalla del contador legible" value={t.contadorLegible} siEsBueno onChange={(v) => setT({ contadorLegible: v })} />
        </Grilla>
        {bloqueos.length ? (
          <Aviso tono="alerta" titulo="No se habilita el inicio">
            <ul className="list-disc pl-5">
              {bloqueos.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </Aviso>
        ) : (
          <Aviso tono="ok" titulo={`Capacidad suficiente: ${L(c.libres)} libres para ${L(c.programado)} programados.`} />
        )}
        <p className="text-xs text-slate-500">La lectura inicial del contador se registra en la pantalla 05. Los 5 000 L son nominales de referencia, no límite de llenado automático.</p>
      </div>
    </SectionCard>
  );
}
