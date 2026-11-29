"use client";

import React, { useState } from "react";
import { BadgeCheck, UserRound, X } from "lucide-react";
import { FIRMAS, motivoSinRol, rolesValidos, type ReglaFirma, type TipoFirma } from "@/lib/config/permisos";
import { esRolUsuario, textoRoles, type Rol, type RolUsuario } from "@/lib/config/roles";
import { useActuando } from "@/lib/demo/usuarios";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { fechaHora } from "./InformeLote";
import { inputBaseClasses } from "@/components/recepcion/WizardUI";

/** Valor de un campo de firma (se guarda en la forma de cada registro). */
export interface ValorFirma {
  nombre: string;
  rol: Rol | "";
  /** Usuario de demostración que firmó (las firmas anteriores no lo tienen). */
  usuarioId?: string;
  /** Hora de la firma (al pulsar «Firmar»). */
  fecha?: string;
}

/** Sin firma. */
export const SIN_FIRMA: ValorFirma = { nombre: "", rol: "" };

/** Convierte el valor del campo en una firma de Trituración ({ nombre, rol, fecha… }). */
export function aFirmaRol(v: ValorFirma): FirmaRol {
  return { nombre: v.nombre, rol: v.rol, fecha: v.fecha ?? "", ...(v.usuarioId ? { usuarioId: v.usuarioId } : {}) };
}

/** Valor del campo a partir de una firma guardada. */
export function deFirma(f: Partial<FirmaRol> | null | undefined): ValorFirma {
  return {
    nombre: f?.nombre ?? "",
    rol: (f?.rol as Rol | "") ?? "",
    ...(f?.usuarioId ? { usuarioId: f.usuarioId } : {}),
    ...(f?.fecha ? { fecha: f.fecha } : {}),
  };
}

/**
 * Firma con el usuario de demostración activo («Actuando como» en el encabezado).
 * El rol se elige entre los roles del usuario que valen para esta firma. Si no
 * tiene ninguno, el botón queda deshabilitado con su motivo: para que firme otra
 * persona, se cambia de usuario en el encabezado. La fecha y la hora se guardan al
 * pulsar «Firmar». Las firmas anteriores, escritas a mano, se muestran tal cual.
 */
export function CampoFirma({
  tipo,
  valor,
  onCambiar,
  etiqueta,
  requerido = true,
  deshabilitado = false,
}: {
  tipo: TipoFirma;
  valor: ValorFirma;
  onCambiar: (v: ValorFirma) => void;
  etiqueta?: string;
  requerido?: boolean;
  deshabilitado?: boolean;
}) {
  const regla: ReglaFirma = FIRMAS[tipo];
  const titulo = etiqueta ?? regla.etiqueta;
  const actuando = useActuando();
  const validos = actuando ? rolesValidos(regla, actuando.usuario.roles) : [];
  const preferido: RolUsuario | "" = actuando && validos.includes(actuando.rol) ? actuando.rol : (validos[0] ?? "");
  const [rolElegido, setRolElegido] = useState<RolUsuario | "">("");
  const rol = rolElegido && validos.includes(rolElegido) ? rolElegido : preferido;
  const firmada = valor.nombre.trim() !== "";
  const roles = regla.roles === "cualquiera" ? "" : textoRoles(regla.roles as readonly string[]);

  const firmar = () => {
    if (!actuando || !rol) return;
    onCambiar({ nombre: actuando.usuario.nombre, rol, usuarioId: actuando.usuario.id, fecha: new Date().toISOString() });
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-marine-light">
        {titulo} {requerido && <span className="text-gold-dark">*</span>}
        {roles && <span className="ml-1 text-xs font-medium text-slate-500">· {roles}</span>}
      </p>
      {firmada ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
          <BadgeCheck className="w-5 h-5 text-emerald-700 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-marine truncate">{valor.nombre}</p>
            <p className="text-xs font-medium text-slate-600">
              {valor.rol || "Sin rol"}
              {valor.fecha ? ` · ${fechaHora(valor.fecha)}` : ""}
              {!valor.usuarioId ? " · firma escrita a mano (anterior)" : ""}
            </p>
          </div>
          {!deshabilitado && (
            <button
              type="button"
              onClick={() => onCambiar(SIN_FIRMA)}
              className="p-2 rounded-lg text-slate-500 hover:bg-white hover:text-red-700"
              aria-label={`Quitar la firma de ${titulo}`}
              title="Quitar firma"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        !deshabilitado && (
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {validos.length > 1 && (
                <select
                  value={rol}
                  onChange={(e) => esRolUsuario(e.target.value) && setRolElegido(e.target.value)}
                  aria-label="Rol con que firma"
                  className={`${inputBaseClasses} w-auto! py-2.5! text-sm`}
                >
                  {validos.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={!actuando || !rol}
                onClick={firmar}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold hover:bg-marine-light disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                <UserRound className="w-4 h-4" />
                {actuando ? `Firmar como ${actuando.usuario.nombre}${rol ? ` (${rol})` : ""}` : "Firmar"}
              </button>
            </div>
            {actuando && validos.length === 0 && (
              <p className="text-xs font-medium text-amber-900">
                {motivoSinRol(regla)}. Para que firme otra persona, cambie de usuario en «Actuando como» (encabezado).
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}
