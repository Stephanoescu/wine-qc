import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { administrador } from "@/lib/servidor/admin";
import { columnasDe, errorDefinitivo, mensajeError } from "@/lib/servidor/operaciones";
import { supabaseAdmin } from "@/lib/servidor/supabase";
import { esColeccion, TABLA } from "@/lib/sync/colecciones";
import type { ResultadoImportacion } from "@/lib/admin/tipos";

type Obj = Record<string, unknown>;
const esObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Migración (solo Administrador): carga registros de un respaldo JSON tal como
 * están, con sus ids, bitácoras y firmas antiguas. Reimportar no duplica:
 * un registro con el mismo id se reemplaza (la app ya decidió cuál es más reciente).
 */
export async function POST(req: NextRequest) {
  const admin = await administrador();
  if (admin instanceof NextResponse) return admin;
  let cuerpo: { tipo?: string; coleccion?: string; registros?: unknown[]; entradas?: unknown[] };
  try {
    cuerpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const db = supabaseAdmin();
  const resultados: ResultadoImportacion[] = [];

  if (cuerpo.tipo === "eliminaciones") {
    for (const e of cuerpo.entradas ?? []) {
      if (!esObj(e) || typeof e.id !== "string" || typeof e.fecha !== "string") continue;
      const { error } = await db.from("eliminaciones").upsert(
        {
          coleccion: e.modulo === "trituracion" ? "trituraciones" : "lotes",
          registro_id: e.id,
          codigo_lote: typeof e.codigoLote === "string" ? e.codigoLote : "",
          estado: typeof e.estado === "string" ? e.estado : "",
          motivo: typeof e.motivo === "string" && e.motivo ? e.motivo : "(sin motivo)",
          fecha: e.fecha,
        },
        { onConflict: "coleccion,registro_id,fecha", ignoreDuplicates: true },
      );
      resultados.push({ id: e.id, ok: !error, error: error?.message });
    }
    return NextResponse.json({ resultados });
  }

  if (!esColeccion(cuerpo.coleccion)) return NextResponse.json({ error: "Colección inválida" }, { status: 400 });
  const coleccion = cuerpo.coleccion;
  const tabla = TABLA[coleccion];
  for (const datos of cuerpo.registros ?? []) {
    if (!esObj(datos) || typeof datos.id !== "string") continue;
    const id = datos.id;
    let resultado: ResultadoImportacion = { id, ok: false, error: "No se pudo importar" };
    for (let intento = 0; intento < 2; intento++) {
      const { data: fila } = await db.from(tabla).select("rev").eq("id", id).maybeSingle();
      const { data, error } = await db.rpc("guardar_registro", {
        p_op: randomUUID(),
        p_usuario: admin.id,
        p_coleccion: coleccion,
        p_id: id,
        p_base_rev: fila?.rev ?? null,
        p_datos: datos,
        p_columnas: columnasDe(coleccion, datos),
        p_bitacora_desde: 0,
      });
      if (error) {
        resultado = { id, ok: false, error: mensajeError(coleccion, error, datos) };
        if (errorDefinitivo(error.code)) break;
        continue;
      }
      if ((data as { estado: string }).estado === "ok") {
        resultado = { id, ok: true };
        break;
      }
      resultado = { id, ok: false, error: "El registro cambió durante la importación; vuelva a importar." };
    }
    resultados.push(resultado);
  }
  return NextResponse.json({ resultados });
}
