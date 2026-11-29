// ============================================================
// Mensajes entre la app y el servidor de sincronización.
// ============================================================
import type { Coleccion } from "./colecciones";

export type Operacion =
  | { opId: string; tipo: "guardar"; coleccion: Coleccion; id: string; baseRev: number | null; datos: unknown }
  | {
      opId: string;
      tipo: "eliminar";
      coleccion: Coleccion;
      id: string;
      motivo: string;
      fecha: string;
      codigo: string;
      estado: string;
    }
  | { opId: string; tipo: "borrador"; clave: string; datos: unknown | null }
  | { opId: string; tipo: "borrarFotos"; ids: string[] };

export type ResultadoOperacion =
  | { opId: string; estado: "ok"; rev?: number; datos?: unknown }
  | {
      opId: string;
      estado: "conflicto";
      rev: number | null;
      /** null = el registro se eliminó en otro dispositivo. */
      datos: unknown | null;
      actualizadoPor: string;
      actualizadoEn: string;
    }
  /** Rechazo definitivo (validación, permisos, código repetido…). */
  | { opId: string; estado: "error"; error: string }
  /** Falla transitoria: reintentar más tarde. */
  | { opId: string; estado: "reintentar"; error: string };

/** Ids de fotos de un registro: todos los arreglos `fotoIds` que contenga. */
export function fotosDe(x: unknown): string[] {
  const out: string[] = [];
  const ir = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(ir);
    else if (typeof v === "object" && v !== null) {
      for (const [k, w] of Object.entries(v)) {
        if (k === "fotoIds" && Array.isArray(w)) out.push(...w.filter((i): i is string => typeof i === "string"));
        else ir(w);
      }
    }
  };
  ir(x);
  return [...new Set(out)];
}

export const rutaFoto = (id: string) => `${id}.jpg`;
