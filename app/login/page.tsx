"use client";

import React, { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { iniciarSesion, useSesion } from "@/lib/sesion/estado";
import { FormField, StyledInput } from "@/components/recepcion/WizardUI";

/** Solo rutas internas (evita redirigir a otro sitio). */
function destinoSeguro(x: string | undefined): string {
  return x && x.startsWith("/") && !x.startsWith("//") && x !== "/login" ? x : "/inicio";
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ siguiente?: string }> }) {
  const { siguiente } = use(searchParams);
  const destino = destinoSeguro(siguiente);
  const sesion = useSesion();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (sesion.fase === "activa" && sesion.usuario) router.replace(sesion.usuario.debeCambiarContrasena ? "/cambiar-contrasena" : destino);
    if (sesion.fase === "sin_configurar") router.replace("/inicio");
  }, [sesion.fase, sesion.usuario, destino, router]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const r = await iniciarSesion(email, clave);
    setEnviando(false);
    if (!r.ok) setError(r.error);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm flex flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo.png" alt="Viña D' Los Campos" className="h-16 w-auto object-contain" />
          <div>
            <h1 className="text-2xl font-black text-marine">VitiControl-IE</h1>
            <p className="text-sm font-medium text-slate-500">Viña D&apos; Los Campos · Control de Calidad</p>
          </div>
        </div>
        <form onSubmit={entrar} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <FormField label="Correo" required>
            <StyledInput type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField label="Contraseña" required>
            <StyledInput type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} />
          </FormField>
          {error && <p className="text-sm font-bold text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={enviando || !email.trim() || !clave || sesion.fase === "cargando"}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-marine text-white text-sm font-bold hover:bg-marine-light disabled:bg-slate-200 disabled:text-slate-400"
          >
            {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            Iniciar sesión
          </button>
          <p className="text-xs font-medium text-slate-500 text-center">
            ¿Olvidó su contraseña o no tiene cuenta? Pida al Administrador que la restablezca o la cree.
          </p>
        </form>
      </div>
    </div>
  );
}
