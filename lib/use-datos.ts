"use client";
// ============================================================
// ¿Se pueden leer los datos? (reemplaza a useEsCliente en las páginas
// que leen la réplica). `version` cambia cuando llegan cambios de otros
// dispositivos: las listas lo usan como `key` para volver a leer.
// ============================================================
import { useSesion } from "@/lib/sesion/estado";
import { useSync, useVersionRegistro } from "@/lib/sync/motor";
import type { Coleccion } from "@/lib/sync/colecciones";

export function useDatos(): { listo: boolean; version: number } {
  const sesion = useSesion();
  const sync = useSync();
  const listo = sesion.fase === "sin_configurar" ? true : sesion.fase === "activa" && !sesion.usuario?.debeCambiarContrasena && sync.listo;
  return { listo, version: sync.version };
}

/** Para asistentes: solo se recargan si cambia SU registro desde otro lado. */
export function useDatosRegistro(c: Coleccion, id: string): { listo: boolean; version: number } {
  const { listo } = useDatos();
  const version = useVersionRegistro(c, id);
  return { listo, version };
}
