"use client";
// ============================================================
// Correcciones (enmiendas) de las pantallas 04 y 06. Corrige y firma
// Calidad o Enología; el operario que detecta un error lo informa con
// una incidencia. Se conserva el valor anterior en el historial.
// ============================================================
import React, { useState } from "react";
import { PencilLine } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando } from "@/lib/demo/usuarios";
import { CAMPOS_CORREGIBLES, enmendarMaceracion, enmiendasDePantalla, textoValor, validarCorreccion, valorActual, type CampoCorregible } from "@/lib/maceracion/enmiendas";
import type { Maceracion } from "@/lib/maceracion/tipos";
import { useReloj } from "@/lib/use-reloj";
import { DialogoEnmienda, HistorialEnmiendas } from "@/components/operacion/Enmiendas";
import { Aviso, FormField, NumeroInput, StyledInput, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { CampoFechaHora, codigoTanque, contexto } from "./Comunes";
import type { Ejecutar } from "./Pantalla4";

export function CorreccionesPantalla({ m, pantalla, ejecutar }: { m: Maceracion; pantalla: 4 | 6; ejecutar: Ejecutar }) {
  const actuando = useActuando();
  const reloj = useReloj();
  const permitido = !!actuando && puede(actuando.usuario.roles, ACCIONES.enmendarMac);
  const campos = (Object.keys(CAMPOS_CORREGIBLES) as CampoCorregible[]).filter((c) => CAMPOS_CORREGIBLES[c].pantalla === pantalla);
  const [campo, setCampo] = useState<CampoCorregible | "">("");
  const [abierto, setAbierto] = useState(false);
  const [valor, setValor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const historial = enmiendasDePantalla(m, pantalla);

  function abrir() {
    if (!campo) return;
    setValor(valorActual(m, campo));
    setError(null);
    setOk(null);
    setAbierto(true);
  }

  const def = campo ? CAMPOS_CORREGIBLES[campo] : null;
  const invalido = campo && abierto ? validarCorreccion(m, campo, valor, reloj) : null;

  function editor() {
    if (!def) return null;
    if (def.tipo === "fechahora") return <CampoFechaHora etiqueta="Valor correcto" requerido valor={valor} onCambiar={setValor} ahora={reloj} />;
    if (def.tipo === "litros")
      return (
        <FormField label="Valor correcto (L)" required>
          <NumeroInput aria-label="Valor correcto" unidad="L" value={valor} onChange={setValor} />
        </FormField>
      );
    if (def.tipo === "opcion")
      return (
        <FormField label="Valor correcto" required>
          <select aria-label="Valor correcto" value={valor} onChange={(e) => setValor(e.target.value)} className={`${inputBaseClasses} py-2!`}>
            <option value="" disabled>
              Elija…
            </option>
            {(def.opciones ?? []).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </FormField>
      );
    return (
      <FormField label="Valor correcto" required>
        <StyledInput aria-label="Valor correcto" value={valor} onChange={(e) => setValor(e.target.value)} />
      </FormField>
    );
  }

  function confirmar(d: { motivo: string; evidencia: string[] }) {
    if (!campo) return;
    const u = actuando?.usuario;
    const e = ejecutar((x) =>
      enmendarMaceracion(x, campo, valor, d, {
        ...contexto(),
        codigoTanque: codigoTanque(x.identificacion.tanqueId),
        codigoReceptor: codigoTanque(x.separacion.receptorId),
        usuario: { ...(u ? { id: u.id } : {}), nombre: u?.nombre ?? "", rol: actuando?.rol ?? "" },
      }),
    );
    if (e) return setError(e);
    setAbierto(false);
    setOk(`«${CAMPOS_CORREGIBLES[campo].etiqueta}» corregido. ${pantalla === 6 || campo === "primerContacto" ? "La duración y la evaluación temporal se recalcularon; Calidad debe revisar la evaluación." : ""}`);
    setCampo("");
  }

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
      <p className="text-sm font-bold text-marine-light inline-flex items-center gap-2">
        <PencilLine className="w-4 h-4" /> Correcciones de datos registrados
      </p>
      {permitido ? (
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <FormField label="Campo a corregir">
            <select aria-label="Campo a corregir" value={campo} onChange={(e) => setCampo(e.target.value as CampoCorregible)} className={`${inputBaseClasses} py-2!`}>
              <option value="">Elija el campo…</option>
              {campos.map((c) => (
                <option key={c} value={c}>
                  {CAMPOS_CORREGIBLES[c].etiqueta}
                </option>
              ))}
            </select>
          </FormField>
          <button type="button" disabled={!campo} onClick={abrir} className="px-4 py-3 rounded-xl border border-marine/30 bg-white text-sm font-bold text-marine disabled:opacity-40">
            Corregir
          </button>
        </div>
      ) : (
        <p className="text-xs font-medium text-slate-600">
          {motivoSinRol(ACCIONES.enmendarMac)} para corregir. Si detecta un error, regístrelo como incidencia (abajo): Calidad o Enología lo corrige y firma.
        </p>
      )}
      {ok && <Aviso tono="ok" titulo={ok} />}
      {error && !abierto && <Aviso tono="error" titulo={error} />}
      <HistorialEnmiendas enmiendas={historial} />
      {abierto && def && campo && (
        <DialogoEnmienda
          campo={def.etiqueta}
          valorAnterior={textoValor(campo, valorActual(m, campo))}
          editor={
            <div className="flex flex-col gap-2">
              {editor()}
              {invalido && valor.trim() && <p className="text-xs font-bold text-red-700">{invalido}</p>}
              {error && <Aviso tono="error" titulo={error} />}
              {(campo === "finFisico" || campo === "liquidoL") && <p className="text-xs text-slate-500">Los movimientos de tanque anteriores se anulan (no se borran) y se crean los corregidos.</p>}
            </div>
          }
          puedeConfirmar={!invalido}
          onConfirmar={confirmar}
          onCancelar={() => setAbierto(false)}
        />
      )}
    </div>
  );
}
