// ============================================================
// Datos de demostración de la sub-fase 2d: una importación DEMO de
// 10 lotes históricos de maceración (VALORES FICTICIOS, marcados
// «DEMO — valores ficticios»), con una fila sin duración para mostrar
// que el MR no atraviesa faltantes. Pasan por el mismo importador CSV
// que usa Calidad. Fechas: entre 14 y 5 días antes de cargar la demo
// (antes de las maceraciones A y B), con el perfil PM-001 v1 DEMO.
// ============================================================
import type { Resultado } from "@/lib/almacen/local";
import { getMaceraciones } from "@/lib/maceracion/almacen";
import { MARCA_DEMO_SPC, confirmarImportacion, existentesSPC, getHistoricos, getImportaciones, guardarImportacion, previsualizarImportacion } from "@/lib/maceracion/spc";
import { sumarMinutos } from "@/lib/maceracion/tiempo";
import { USUARIOS_POR_DEFECTO, getUsuarios } from "./usuarios";

export const ID_IMPORTACION_DEMO = "demo-spc-historicos";
export const ARCHIVO_DEMO = "historicos-maceracion-DEMO.csv";

/** Duraciones ficticias (min); null = histórico sin duración registrada. */
const DURACIONES: (number | null)[] = [362, 355, 371, 358, 366, null, 349, 368, 360, 374];

/** CSV DEMO con el mismo formato del CSV de fichas (separador «;»). */
export function csvHistoricosDemo(hoy: string): string {
  const cab = ["Código", "Lote", "Campaña", "Producto", "Perfil", "Versión del perfil", "Inicio (primer contacto)", "Duración (min)", "DEMO"];
  const filas = DURACIONES.map((d, i) => {
    const inicio = sumarMinutos(`${hoy}T08:00`, -(14 - i) * 24 * 60).replace("T", " ");
    const n = String(i + 1).padStart(2, "0");
    return [`HIST-${n}`, `DEMO-H${n}`, "Campaña 2026 (DEMO)", "Borgoña Blanco Semiseco", "PM-001", "1", inicio, d === null ? "" : String(d), MARCA_DEMO_SPC];
  });
  return `﻿${[cab, ...filas].map((f) => f.join(";")).join("\r\n")}\r\n`;
}

export function historicosDemo(hoy: string, ahoraISO: string): Resultado & { creada?: boolean } {
  if (getImportaciones().some((i) => i.id === ID_IMPORTACION_DEMO)) return { ok: true, creada: false };
  const v = previsualizarImportacion(csvHistoricosDemo(hoy), existentesSPC(getMaceraciones(), getHistoricos(), getImportaciones()));
  if (v.error) return { ok: false, error: `Históricos SPC DEMO: ${v.error}` };
  const u = getUsuarios().find((x) => x.id === "demo-calidad") ?? USUARIOS_POR_DEFECTO.find((x) => x.id === "demo-calidad")!;
  try {
    const r = confirmarImportacion(v, ARCHIVO_DEMO, { nombre: u.nombre, rol: "Calidad", usuarioId: u.id }, ahoraISO, true);
    const importacion = { ...r.importacion, id: ID_IMPORTACION_DEMO };
    const g = guardarImportacion({ importacion, historicos: r.historicos.map((h) => ({ ...h, importacionId: ID_IMPORTACION_DEMO })) });
    return g.ok ? { ok: true, creada: true } : g;
  } catch (e) {
    return { ok: false, error: `Históricos SPC DEMO: ${e instanceof Error ? e.message : String(e)}` };
  }
}
