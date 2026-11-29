"use client";
// ============================================================
// Migración (Administrador): «Importar respaldo JSON a la base de datos».
// Usa los respaldos v1/v2 que ya exporta la app. Conserva los ids, las
// bitácoras y las firmas antiguas, sube las fotos y no duplica nada al
// reimportar (el plan compara con lo que ya está en la base).
// ============================================================
import { BUCKET_FOTOS } from "@/lib/supabase/config";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { fotosDelLote } from "@/lib/recepcion/almacen";
import { dataUrlABlob, type PlanCompleto, type Respaldo } from "@/lib/recepcion/respaldo";
import { esLegacy } from "@/lib/recepcion/tipos";
import { fotosDelRegistro } from "@/lib/trituracion/edicion";
import { marcarFotoSubida, sincronizarAhora } from "@/lib/sync/motor";
import { rutaFoto } from "@/lib/sync/tipos";
import type { Coleccion } from "@/lib/sync/colecciones";
import type { ResultadoImportacion } from "./tipos";

/** Tope por envío (Vercel acepta hasta ~4,5 MB por solicitud). */
const MAX_BYTES_ENVIO = 1_500_000;

export interface ProgresoImportacion {
  etapa: string;
  hechos: number;
  total: number;
}

export interface ResumenImportacion {
  registros: number;
  fotos: number;
  eliminaciones: number;
  errores: { coleccion: string; id: string; error: string }[];
}

function enPartes<T>(items: T[]): T[][] {
  const partes: T[][] = [];
  let actual: T[] = [];
  let bytes = 0;
  for (const it of items) {
    const n = JSON.stringify(it).length;
    if (actual.length && bytes + n > MAX_BYTES_ENVIO) {
      partes.push(actual);
      actual = [];
      bytes = 0;
    }
    actual.push(it);
    bytes += n;
  }
  if (actual.length) partes.push(actual);
  return partes;
}

async function enviar(cuerpo: unknown): Promise<ResultadoImportacion[]> {
  const r = await fetch("/api/admin/importar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const c = (await r.json().catch(() => ({}))) as { resultados?: ResultadoImportacion[]; error?: string };
  if (!r.ok) throw new Error(c.error ?? `Error del servidor (${r.status})`);
  return c.resultados ?? [];
}

/** Sube a la base lo que el plan marca como nuevo o actualizado, en partes. */
export async function importarALaBase(
  plan: PlanCompleto,
  respaldo: Respaldo,
  alProgresar: (p: ProgresoImportacion) => void,
): Promise<ResumenImportacion> {
  const resumen: ResumenImportacion = { registros: 0, fotos: 0, eliminaciones: 0, errores: [] };
  const lotes = [...plan.lotes.nuevos, ...plan.lotes.actualizados];
  const trituraciones = [...plan.trituraciones.nuevos, ...plan.trituraciones.actualizados];

  // 1. Fotos (antes que los registros que las nombran).
  const ids = [...new Set([...lotes.flatMap((l) => (esLegacy(l) ? [] : fotosDelLote(l))), ...trituraciones.flatMap((r) => fotosDelRegistro(r))])].filter(
    (id) => respaldo.fotos[id],
  );
  const sb = supabaseNavegador();
  for (let i = 0; i < ids.length; i++) {
    alProgresar({ etapa: "Subiendo fotos", hechos: i, total: ids.length });
    const id = ids[i];
    try {
      const { error } = await sb.storage.from(BUCKET_FOTOS).upload(rutaFoto(id), dataUrlABlob(respaldo.fotos[id]), { contentType: "image/jpeg", upsert: false });
      if (error && !/exist|duplicate|409/i.test(error.message)) throw new Error(error.message);
      marcarFotoSubida(id);
      resumen.fotos++;
    } catch (e) {
      resumen.errores.push({ coleccion: "Foto", id, error: e instanceof Error ? e.message : "No se pudo subir" });
    }
  }

  // 2. Registros, en orden (los lotes antes que sus trituraciones).
  const grupos: [Coleccion, string, unknown[]][] = [
    ["lotes", "Lotes", lotes],
    ["gapsVersiones", "Versiones de la tabla de gaps", [...plan.versiones.nuevos, ...plan.versiones.actualizados]],
    ["comprobaciones", "Comprobaciones (Registro D)", [...plan.comprobaciones.nuevos, ...plan.comprobaciones.actualizados]],
    ["trituraciones", "Trituraciones", trituraciones],
  ];
  for (const [coleccion, nombre, registros] of grupos) {
    let hechos = 0;
    for (const parte of enPartes(registros)) {
      alProgresar({ etapa: nombre, hechos, total: registros.length });
      for (const r of await enviar({ tipo: "registros", coleccion, registros: parte })) {
        if (r.ok) resumen.registros++;
        else resumen.errores.push({ coleccion: nombre, id: r.id, error: r.error ?? "No se pudo importar" });
      }
      hechos += parte.length;
    }
  }

  // 3. Bitácora de eliminaciones.
  const elims = respaldo.eliminaciones ?? [];
  for (const parte of enPartes(elims)) {
    alProgresar({ etapa: "Bitácora de eliminaciones", hechos: resumen.eliminaciones, total: elims.length });
    for (const r of await enviar({ tipo: "eliminaciones", entradas: parte })) {
      if (r.ok) resumen.eliminaciones++;
    }
  }

  alProgresar({ etapa: "Actualizando este dispositivo", hechos: 1, total: 1 });
  await sincronizarAhora();
  return resumen;
}
