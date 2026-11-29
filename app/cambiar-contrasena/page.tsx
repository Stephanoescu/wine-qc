"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { LARGO_MINIMO_CONTRASENA } from "@/lib/config/sesion";
import { cerrarSesion, recargarSesion, useSesion } from "@/lib/sesion/estado";
import { FormField, StyledInput } from "@/components/recepcion/WizardUI";

/** Cambio de contraseña: obligatorio en el primer ingreso (contraseña temporal) y disponible siempre. */
export default function CambiarContrasenaPage() {
  const sesion = useSesion();
  const router = useRouter();
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const obligatorio = !!sesion.usuario?.debeCambiarContrasena;
  const valida = nueva.length >= LARGO_MINIMO_CONTRASENA && nueva === repetida;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!valida) return;
    setError(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/sesion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nueva }) });
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setError(c.error ?? "No se pudo cambiar la contraseña.");
        return;
      }
      await recargarSesion();
      router.replace("/inicio");
    } catch {
      setError("Sin conexión: el cambio de contraseña necesita conexión.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-10">
      <form onSubmit={guardar} className="w-full max-w-sm flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-marine/10 text-marine flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg font-black text-marine">{obligatorio ? "Cree su contraseña" : "Cambiar contraseña"}</h1>
            <p className="text-xs font-medium text-slate-500">
              {obligatorio ? "La contraseña que le dio el Administrador es temporal." : sesion.usuario?.email}
            </p>
          </div>
        </div>
        <FormField label="Nueva contraseña" required ayuda={`Al menos ${LARGO_MINIMO_CONTRASENA} caracteres`}>
          <StyledInput type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />
        </FormField>
        <FormField label="Repita la contraseña" required>
          <StyledInput type="password" autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} />
        </FormField>
        {repetida && nueva !== repetida && <p className="text-xs font-bold text-amber-800">Las contraseñas no coinciden.</p>}
        {error && <p className="text-sm font-bold text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={!valida || enviando}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-400"
        >
          {enviando && <Loader2 className="w-4 h-4 animate-spin" />}
          Guardar contraseña
        </button>
        {obligatorio && (
          <button
            type="button"
            onClick={async () => {
              await cerrarSesion();
              router.replace("/login");
            }}
            className="text-xs font-bold text-slate-500 underline"
          >
            Cerrar sesión
          </button>
        )}
      </form>
    </div>
  );
}
