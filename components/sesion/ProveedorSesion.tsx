"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSesion } from "@/lib/sesion/estado";
import { detenerSync, iniciarModoLocal, iniciarSync } from "@/lib/sync/motor";

const PUBLICAS = new Set(["/", "/login"]);

/**
 * Arranca la sesión y la sincronización. Envía a /login si no hay sesión y a
 * /cambiar-contrasena si la contraseña es temporal.
 */
export function ProveedorSesion({ children }: { children: React.ReactNode }) {
  const sesion = useSesion();
  const ruta = usePathname();
  const router = useRouter();
  const usuarioId = sesion.usuario?.id ?? null;

  useEffect(() => {
    if (sesion.fase === "sin_configurar") iniciarModoLocal();
    else if (sesion.fase === "activa" && usuarioId) iniciarSync(usuarioId);
    else if (sesion.fase === "sin_sesion") detenerSync();
  }, [sesion.fase, usuarioId]);

  useEffect(() => {
    if (sesion.fase === "sin_sesion" && !PUBLICAS.has(ruta)) {
      router.replace(`/login?siguiente=${encodeURIComponent(ruta)}`);
    } else if (sesion.fase === "activa" && sesion.usuario?.debeCambiarContrasena && ruta !== "/cambiar-contrasena") {
      router.replace("/cambiar-contrasena");
    }
  }, [sesion.fase, sesion.usuario?.debeCambiarContrasena, ruta, router]);

  return <>{children}</>;
}
