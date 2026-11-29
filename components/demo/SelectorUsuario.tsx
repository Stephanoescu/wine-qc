"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShieldCheck, UserRound } from "lucide-react";
import { ACCIONES, puede } from "@/lib/config/permisos";
import { esRolUsuario } from "@/lib/config/roles";
import { actuarComo, getUsuarios, useActuando } from "@/lib/demo/usuarios";

function iniciales(nombre: string): string {
  return nombre
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/**
 * «Actuando como: nombre · rol» (modelo sin inicio de sesión). Permite cambiar
 * rápido de usuario de demostración y de rol; las firmas toman ese usuario y rol.
 */
export function SelectorUsuario() {
  const actuando = useActuando();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  if (!actuando) return null;
  const usuarios = abierto ? getUsuarios().filter((u) => u.activo && u.roles.length > 0) : [];
  const { usuario, rol } = actuando;

  return (
    <div className="relative print:hidden" ref={ref}>
      <button
        type="button"
        onClick={() => setAbierto((x) => !x)}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        aria-label={`Actuando como ${usuario.nombre}, ${rol}. Cambiar usuario de demostración`}
        className="flex items-center gap-2 pl-1 pr-1 sm:pr-3 py-1 rounded-full border border-gold/50 bg-gold/5 hover:border-gold"
      >
        <span className="w-8 h-8 rounded-full bg-marine text-white text-xs font-black flex items-center justify-center">{iniciales(usuario.nombre) || <UserRound className="w-4 h-4" />}</span>
        <span className="hidden sm:flex flex-col items-start leading-tight max-w-44">
          <span className="text-[10px] font-black uppercase tracking-wider text-gold-dark">Actuando como</span>
          <span className="text-xs font-bold text-marine truncate max-w-44">
            {usuario.nombre} · {rol}
          </span>
        </span>
      </button>
      {abierto && (
        <div role="dialog" aria-label="Usuario de demostración" className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl z-30 p-3 flex flex-col gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-gold-dark">Actuando como</p>
            <p className="text-sm font-black text-marine">
              {usuario.nombre} · {rol}
            </p>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Usuario</span>
            <select
              value={usuario.id}
              onChange={(e) => actuarComo(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-marine bg-white"
            >
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre} — {u.roles.join(", ")}
                </option>
              ))}
            </select>
          </label>
          {usuario.roles.length > 1 && (
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Rol</span>
              <select
                value={rol}
                onChange={(e) => esRolUsuario(e.target.value) && actuarComo(usuario.id, e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-marine bg-white"
              >
                {usuario.roles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="text-[11px] font-medium text-slate-500 leading-snug">
            Modelo de demostración: no hay inicio de sesión. Las firmas toman este usuario y rol; lo que el rol no permite aparece deshabilitado con su motivo.
          </p>
          <Link
            href="/administracion"
            onClick={() => setAbierto(false)}
            className="inline-flex items-center gap-2 text-sm font-bold text-marine hover:text-gold-dark"
          >
            <ShieldCheck className="w-4 h-4" />
            {puede(usuario.roles, ACCIONES.administrar) ? "Administración (usuarios y datos de demostración)" : "Administración"}
          </Link>
        </div>
      )}
    </div>
  );
}
