"use client";

import React, { useEffect, useState } from "react";
import { BadgeCheck, Clock, KeyRound, LogIn, UserRound, X } from "lucide-react";
import { FIRMAS, motivoSinRol, rolesValidos, type ReglaFirma, type TipoFirma } from "@/lib/config/permisos";
import { ROLES_USUARIO, esRolUsuario, textoRoles, type Rol, type RolUsuario } from "@/lib/config/roles";
import { fechaHoraLima } from "@/lib/fecha";
import { useSesion } from "@/lib/sesion/estado";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { FormField, StyledInput, StyledSelect, inputBaseClasses } from "@/components/recepcion/WizardUI";

/** Valor de un campo de firma (se guarda en la forma de cada registro). */
export interface ValorFirma {
  nombre: string;
  rol: Rol | "";
  usuarioId?: string;
  pendiente?: boolean;
  token?: string;
  /** Hora de la firma (al pulsar «Firmar»). */
  fecha?: string;
}

/** Firma vacía: se quita la firma o el «pendiente». */
export const SIN_FIRMA: ValorFirma = { nombre: "", rol: "" };

/** Convierte el valor del campo en una firma de Trituración ({ nombre, rol, fecha… }). */
export function aFirmaRol(v: ValorFirma): FirmaRol {
  return {
    nombre: v.nombre,
    rol: v.rol,
    fecha: v.fecha ?? "",
    ...(v.usuarioId ? { usuarioId: v.usuarioId } : {}),
    ...(v.pendiente ? { pendiente: true } : {}),
    ...(v.token ? { token: v.token } : {}),
  };
}

/** Valor del campo a partir de una firma guardada. */
export function deFirma(f: Partial<FirmaRol> | null | undefined): ValorFirma {
  return {
    nombre: f?.nombre ?? "",
    rol: (f?.rol as Rol | "") ?? "",
    ...(f?.usuarioId ? { usuarioId: f.usuarioId } : {}),
    ...(f?.pendiente ? { pendiente: true } : {}),
    ...(f?.token ? { token: f.token } : {}),
    ...(f?.fecha ? { fecha: f.fecha } : {}),
  };
}

/**
 * Firma con la cuenta de quien firma (v3). Opciones:
 * - «Firmar como <usuario>» con uno de sus roles válidos para esta firma;
 * - «Firmar con otra cuenta» (correo y contraseña de la otra persona, sin cerrar la sesión);
 * - «Dejar pendiente», donde la regla lo permite (deja avanzar, pero no cerrar).
 * Sin Supabase configurado (modo local) se escribe el nombre y se elige el rol, como antes.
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
  if (!supabaseConfigurado()) return <FirmaEscrita regla={regla} titulo={titulo} valor={valor} onCambiar={onCambiar} requerido={requerido} />;
  return <FirmaConCuenta regla={regla} titulo={titulo} valor={valor} onCambiar={onCambiar} requerido={requerido} deshabilitado={deshabilitado} />;
}

function rolesTexto(regla: ReglaFirma): string {
  return regla.roles === "cualquiera" ? "" : textoRoles(regla.roles as readonly string[]);
}

function FirmaConCuenta({
  regla,
  titulo,
  valor,
  onCambiar,
  requerido,
  deshabilitado,
}: {
  regla: ReglaFirma;
  titulo: string;
  valor: ValorFirma;
  onCambiar: (v: ValorFirma) => void;
  requerido: boolean;
  deshabilitado: boolean;
}) {
  const sesion = useSesion();
  const u = sesion.usuario;
  const validos = u ? rolesValidos(regla, u.roles) : [];
  const preferido = sesion.rolActivo && validos.includes(sesion.rolActivo) ? sesion.rolActivo : (validos[0] ?? "");
  const [rolElegido, setRolElegido] = useState<RolUsuario | "">(preferido);
  const rol = rolElegido && validos.includes(rolElegido) ? rolElegido : preferido;
  const [otraCuenta, setOtraCuenta] = useState(false);
  const firmada = valor.nombre.trim() !== "";
  const roles = rolesTexto(regla);

  const firmarComo = () => {
    if (!u || !rol) return;
    onCambiar({ nombre: u.nombre, rol, usuarioId: u.id, fecha: new Date().toISOString() });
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
              {valor.fecha ? ` · ${fechaHoraLima(valor.fecha)}` : ""}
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
        <div className="flex flex-col gap-2">
          {valor.pendiente && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="flex-1">Pendiente de firma{roles ? ` (${roles})` : ""}</span>
              {!deshabilitado && (
                <button type="button" onClick={() => onCambiar(SIN_FIRMA)} className="text-xs font-bold underline text-amber-900">
                  Quitar
                </button>
              )}
            </div>
          )}
          {!deshabilitado && (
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
                disabled={!u || !rol}
                onClick={firmarComo}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold hover:bg-marine-light disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <UserRound className="w-4 h-4" />
                {u ? `Firmar como ${u.nombre.split(" ")[0]}` : "Firmar"}
              </button>
              {!regla.sesion && (
                <button
                  type="button"
                  onClick={() => setOtraCuenta(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-slate-200 bg-white text-marine text-sm font-bold hover:border-marine/40"
                >
                  <KeyRound className="w-4 h-4" />
                  Firmar con otra cuenta
                </button>
              )}
              {regla.pendiente && !valor.pendiente && (
                <button
                  type="button"
                  onClick={() => onCambiar({ nombre: "", rol: "", pendiente: true })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-amber-300 bg-white text-amber-900 text-sm font-bold hover:bg-amber-50"
                >
                  <Clock className="w-4 h-4" />
                  Dejar pendiente
                </button>
              )}
            </div>
          )}
          {u && validos.length === 0 && !deshabilitado && (
            <p className="text-xs font-medium text-slate-500">
              {motivoSinRol(regla)}: {regla.sesion ? "" : "use «Firmar con otra cuenta»" + (regla.pendiente ? " o déjela pendiente." : ".")}
            </p>
          )}
        </div>
      )}
      {otraCuenta && (
        <DialogoOtraCuenta
          regla={regla}
          titulo={titulo}
          onCancelar={() => setOtraCuenta(false)}
          onFirmar={(v) => {
            setOtraCuenta(false);
            onCambiar(v);
          }}
        />
      )}
    </div>
  );
}

/** «Firmar con otra cuenta»: el servidor verifica el correo y la contraseña de esa persona. */
function DialogoOtraCuenta({
  regla,
  titulo,
  onFirmar,
  onCancelar,
}: {
  regla: ReglaFirma;
  titulo: string;
  onFirmar: (v: ValorFirma) => void;
  onCancelar: () => void;
}) {
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [verificada, setVerificada] = useState<{ usuarioId: string; nombre: string; roles: RolUsuario[]; token: string } | null>(null);
  const validos = verificada ? rolesValidos(regla, verificada.roles) : [];
  const [rol, setRol] = useState<RolUsuario | "">("");
  const rolFinal = rol && validos.includes(rol) ? rol : (validos[0] ?? "");

  useEffect(() => {
    const alTecla = (e: KeyboardEvent) => e.key === "Escape" && onCancelar();
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, [onCancelar]);

  const verificar = async () => {
    setError(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/firmas/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: clave }),
      });
      const c = (await r.json().catch(() => ({}))) as { error?: string; usuarioId?: string; nombre?: string; roles?: string[]; token?: string };
      if (!r.ok || !c.usuarioId || !c.token) {
        setError(c.error ?? "No se pudo verificar la cuenta.");
        return;
      }
      setClave("");
      setVerificada({ usuarioId: c.usuarioId, nombre: c.nombre ?? "", roles: (c.roles ?? []).filter(esRolUsuario), token: c.token });
    } catch {
      setError("Sin conexión: «Firmar con otra cuenta» necesita conexión. Puede dejar la firma pendiente.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-marine-dark/50 backdrop-blur-sm sm:p-4 print:hidden" onClick={onCancelar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-otra-cuenta"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50">
          <div>
            <h2 id="titulo-otra-cuenta" className="text-base font-black text-marine">
              Firmar con otra cuenta
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {titulo}
              {rolesTexto(regla) ? ` · ${rolesTexto(regla)}` : ""}
            </p>
          </div>
          <button type="button" onClick={onCancelar} className="p-1.5 rounded-lg text-slate-500 hover:bg-white" aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-4 p-5">
          {!verificada ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void verificar();
              }}
            >
              <p className="text-sm font-medium text-slate-600">
                La persona que firma escribe su correo y su contraseña. La sesión de este dispositivo no se cierra.
              </p>
              <FormField label="Correo" required>
                <StyledInput type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
              </FormField>
              <FormField label="Contraseña" required>
                <StyledInput type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} />
              </FormField>
              {error && <p className="text-sm font-bold text-red-700">{error}</p>}
              <button
                type="submit"
                disabled={enviando || !email.trim() || !clave}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-400"
              >
                <LogIn className="w-4 h-4" />
                {enviando ? "Verificando..." : "Verificar cuenta"}
              </button>
            </form>
          ) : validos.length === 0 ? (
            <>
              <p className="text-sm font-bold text-red-700">
                {verificada.nombre} no tiene un rol válido para esta firma. {motivoSinRol(regla)}.
              </p>
              <button type="button" onClick={onCancelar} className="px-5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
                Cerrar
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-slate-700">
                Cuenta verificada: <strong className="text-marine">{verificada.nombre}</strong>
              </p>
              {validos.length > 1 && (
                <FormField label="Rol con que firma" required>
                  <StyledSelect value={rolFinal} onChange={(e) => esRolUsuario(e.target.value) && setRol(e.target.value)} options={validos} />
                </FormField>
              )}
              <button
                type="button"
                onClick={() =>
                  rolFinal &&
                  onFirmar({ nombre: verificada.nombre, rol: rolFinal, usuarioId: verificada.usuarioId, token: verificada.token, fecha: new Date().toISOString() })
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-marine text-white text-sm font-bold"
              >
                <BadgeCheck className="w-4 h-4" />
                Firmar como {verificada.nombre} ({rolFinal})
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Modo local (sin Supabase): nombre escrito y rol elegido, como en la v2. */
function FirmaEscrita({
  regla,
  titulo,
  valor,
  onCambiar,
  requerido,
}: {
  regla: ReglaFirma;
  titulo: string;
  valor: ValorFirma;
  onCambiar: (v: ValorFirma) => void;
  requerido: boolean;
}) {
  const opciones = regla.roles === "cualquiera" ? ROLES_USUARIO : regla.roles;
  const rolFijo = opciones.length === 1 ? opciones[0] : null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_12rem] gap-3">
      <FormField label={titulo} required={requerido}>
        <StyledInput
          value={valor.nombre}
          onChange={(e) => onCambiar({ nombre: e.target.value, rol: rolFijo ?? valor.rol })}
          placeholder="Nombre y apellido"
          autoComplete="name"
        />
      </FormField>
      <FormField label="Rol" required={requerido && !rolFijo}>
        {rolFijo ? (
          <span className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-marine">{rolFijo}</span>
        ) : (
          <StyledSelect value={valor.rol} onChange={(e) => onCambiar({ nombre: valor.nombre, rol: e.target.value as Rol | "" })} options={opciones} />
        )}
      </FormField>
    </div>
  );
}
