"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, CloudOff, LogOut, RefreshCw, Settings, ShieldCheck, UserRound } from "lucide-react";
import { ACCIONES, puede } from "@/lib/config/permisos";
import { esRolUsuario } from "@/lib/config/roles";
import { cambiarRolActivo, cerrarSesion, useSesion } from "@/lib/sesion/estado";
import { pendientesSinEnviar, sincronizarAhora, useSync } from "@/lib/sync/motor";

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/** Estado de la sincronización en pocas palabras. */
function EstadoSync() {
  const s = useSync();
  if (s.modoLocal) {
    return <span className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-1 rounded-md whitespace-nowrap">Modo local</span>;
  }
  if (s.conflictos > 0) {
    return (
      <Link href="/sincronizacion" className="inline-flex items-center gap-1 text-[11px] font-bold text-red-800 bg-red-100 border border-red-200 px-2 py-1 rounded-md whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        {s.conflictos} {s.conflictos === 1 ? "conflicto" : "conflictos"}
      </Link>
    );
  }
  if (!s.enLinea) {
    return (
      <Link href="/sincronizacion" className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-100 border border-amber-200 px-2 py-1 rounded-md whitespace-nowrap">
        <CloudOff className="w-3.5 h-3.5" />
        Sin conexión{s.pendientes > 0 ? ` · ${s.pendientes}` : ""}
        <span className="hidden sm:inline">{s.pendientes > 0 ? " cambios pendientes de sincronizar" : ""}</span>
      </Link>
    );
  }
  if (s.pendientes > 0 || s.sincronizando) {
    return (
      <Link href="/sincronizacion" className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-1 rounded-md whitespace-nowrap">
        <RefreshCw className={`w-3.5 h-3.5 ${s.sincronizando ? "animate-spin" : ""}`} />
        <span className="hidden sm:inline">Sincronizando</span>
        {s.pendientes > 0 ? ` ${s.pendientes}` : ""}
      </Link>
    );
  }
  return (
    <Link href="/sincronizacion" className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 px-2 py-1 rounded-md whitespace-nowrap" title="Sincronizado">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Sincronizado
    </Link>
  );
}

/** Usuario y rol activo en el encabezado, con el estado de sincronización y el cierre de sesión. */
export function MenuSesion() {
  const sesion = useSesion();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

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

  const u = sesion.usuario;
  if (sesion.fase === "sin_configurar") return <EstadoSync />;
  if (!u) return null;

  async function salir() {
    const n = pendientesSinEnviar();
    if (n > 0) {
      await sincronizarAhora();
      const quedan = pendientesSinEnviar();
      if (quedan > 0 && !confirm(`Hay ${quedan} cambio(s) sin sincronizar (sin conexión). Si cierra la sesión ahora se perderán en este dispositivo. ¿Cerrar igual?`)) return;
    }
    await cerrarSesion();
    router.replace("/login");
  }

  return (
    <div className="flex items-center gap-2 print:hidden" ref={ref}>
      <EstadoSync />
      <div className="relative">
        <button
          type="button"
          onClick={() => setAbierto((x) => !x)}
          aria-expanded={abierto}
          aria-haspopup="menu"
          className="flex items-center gap-2 pl-1 pr-1 sm:pr-3 py-1 rounded-full border border-slate-200 bg-white hover:border-marine/30"
        >
          <span className="w-8 h-8 rounded-full bg-marine text-white text-xs font-black flex items-center justify-center">{iniciales(u.nombre) || <UserRound className="w-4 h-4" />}</span>
          <span className="hidden sm:flex flex-col items-start leading-tight max-w-40">
            <span className="text-xs font-bold text-marine truncate max-w-40">{u.nombre}</span>
            <span className="text-[10px] font-medium text-slate-500 truncate max-w-40">{sesion.rolActivo ?? "Sin rol"}</span>
          </span>
        </button>
        {abierto && (
          <div role="menu" className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl z-30 p-2 flex flex-col">
            <div className="px-3 py-2">
              <p className="text-sm font-black text-marine">{u.nombre}</p>
              <p className="text-xs font-medium text-slate-500 break-all">{u.email}</p>
            </div>
            {u.roles.length > 0 && (
              <label className="px-3 py-2 flex flex-col gap-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Rol activo</span>
                <select
                  value={sesion.rolActivo ?? ""}
                  onChange={(e) => esRolUsuario(e.target.value) && cambiarRolActivo(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-marine bg-white"
                >
                  {u.roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500">Se propone al firmar; puede elegir otro de sus roles.</span>
              </label>
            )}
            <div className="h-px bg-slate-100 my-1" />
            <Link href="/sincronizacion" role="menuitem" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-marine hover:bg-slate-50" onClick={() => setAbierto(false)}>
              <RefreshCw className="w-4 h-4" /> Sincronización
            </Link>
            {puede(u.roles, ACCIONES.administrar) && (
              <Link href="/administracion" role="menuitem" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-marine hover:bg-slate-50" onClick={() => setAbierto(false)}>
                <ShieldCheck className="w-4 h-4" /> Administración
              </Link>
            )}
            <Link href="/configuracion/trituracion" role="menuitem" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-marine hover:bg-slate-50" onClick={() => setAbierto(false)}>
              <Settings className="w-4 h-4" /> Configuración de gaps
            </Link>
            <button type="button" role="menuitem" onClick={() => void salir()} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-red-700 hover:bg-red-50 text-left">
              <LogOut className="w-4 h-4" /> Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
