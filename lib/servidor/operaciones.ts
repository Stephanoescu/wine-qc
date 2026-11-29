// ============================================================
// Aplica las operaciones que envía la app (servidor).
// Valida rol y firmas, controla la versión y es idempotente.
// ============================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET_FOTOS } from "@/lib/supabase/config";
import { esColeccion, TABLA, type Coleccion } from "@/lib/sync/colecciones";
import { fotosDe, rutaFoto, type Operacion, type ResultadoOperacion } from "@/lib/sync/tipos";
import { tokensDeFirma, validarGuardado, type Firmante } from "@/lib/sync/validacion";
import { perfilDe } from "./sesion";
import { verificarToken } from "./tokens";

type Obj = Record<string, unknown>;
const esObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const texto = (x: unknown) => (typeof x === "string" ? x : "");

export function columnasDe(coleccion: Coleccion, datos: Obj): Obj {
  if (coleccion === "lotes") {
    return { codigo_normalizado: texto(datos.codigoLote).trim().toUpperCase() || texto(datos.id), estado: texto(datos.estado) || null };
  }
  if (coleccion === "trituraciones") return { lote_id: texto(datos.loteId), codigo_lote: texto(datos.codigoLote), estado: texto(datos.estado) };
  if (coleccion === "gapsVersiones") return { version: typeof datos.version === "number" ? datos.version : 0 };
  return {};
}

/** Mensaje legible de un error de Postgres. */
export function mensajeError(coleccion: Coleccion, e: { code?: string; message?: string }, datos?: Obj): string {
  if (e.code === "23505") {
    if (coleccion === "lotes") return `Ya existe un lote con el código «${texto(datos?.codigoLote)}».`;
    if (coleccion === "trituraciones") return "Ese lote ya tiene un registro de Trituración.";
    return "El registro ya existe.";
  }
  if (e.code === "23503") return "El lote de Recepción de este registro no está en la base de datos.";
  return e.message || "No se pudo guardar.";
}

/** Errores de datos que no se arreglan reintentando. */
export const errorDefinitivo = (code?: string) => !!code && ["23505", "23503", "23502", "22P02", "P0001"].includes(code);

async function cofirmantesDe(coleccion: Coleccion, datos: unknown): Promise<Map<string, Firmante>> {
  const out = new Map<string, Firmante>();
  for (const t of tokensDeFirma(coleccion, datos)) {
    const id = verificarToken(t);
    if (!id || out.has(id)) continue;
    const p = await perfilDe(id);
    if (p?.activo) out.set(id, { id: p.id, nombre: p.nombre, roles: p.roles });
  }
  return out;
}

async function aprobacionesGaps(db: SupabaseClient): Promise<Map<string, Obj>> {
  const { data } = await db.from("gaps_versiones").select("id, datos");
  return new Map(
    (data ?? [])
      .filter((v) => esObj(v.datos) && esObj((v.datos as Obj).aprobacion))
      .map((v) => [v.id as string, (v.datos as Obj).aprobacion as Obj]),
  );
}

async function conflicto(db: SupabaseClient, tabla: string, opId: string, id: string): Promise<ResultadoOperacion> {
  const { data: actual } = await db.from(tabla).select("rev, datos, actualizado_en, actualizado_por").eq("id", id).maybeSingle();
  let por = "";
  if (actual?.actualizado_por) {
    const { data: p } = await db.from("perfiles").select("nombre").eq("id", actual.actualizado_por).maybeSingle();
    por = p?.nombre ?? "";
  }
  return {
    opId,
    estado: "conflicto",
    rev: actual?.rev ?? null,
    datos: actual?.datos ?? null,
    actualizadoPor: por,
    actualizadoEn: texto(actual?.actualizado_en),
  };
}

export async function aplicarOperacion(db: SupabaseClient, usuario: Firmante, op: Operacion, ahora: string): Promise<ResultadoOperacion> {
  const opId = op.opId;
  try {
    if (op.tipo === "borrador") {
      if (typeof op.clave !== "string" || !op.clave.startsWith("wine_qc_")) return { opId, estado: "error", error: "Borrador inválido" };
      const r =
        op.datos === null
          ? await db.from("borradores").delete().eq("usuario_id", usuario.id).eq("clave", op.clave)
          : await db.from("borradores").upsert({ usuario_id: usuario.id, clave: op.clave, datos: op.datos });
      return r.error ? { opId, estado: "reintentar", error: r.error.message } : { opId, estado: "ok" };
    }

    if (op.tipo === "borrarFotos") {
      const ids = (op.ids ?? []).filter((i) => typeof i === "string" && /^[\w-]+$/.test(i));
      if (ids.length) {
        const r = await db.storage.from(BUCKET_FOTOS).remove(ids.map(rutaFoto));
        if (r.error) return { opId, estado: "reintentar", error: r.error.message };
      }
      return { opId, estado: "ok" };
    }

    if (!esColeccion(op.coleccion) || typeof op.id !== "string" || !op.id) return { opId, estado: "error", error: "Operación inválida" };
    const tabla = TABLA[op.coleccion];

    if (op.tipo === "eliminar") {
      if (op.coleccion === "gapsVersiones") return { opId, estado: "error", error: "Las versiones aprobadas de la tabla de gaps no se eliminan." };
      if (!texto(op.motivo).trim()) return { opId, estado: "error", error: "Indique el motivo de la eliminación." };
      const { data: previo } = await db.from(tabla).select("datos").eq("id", op.id).maybeSingle();
      const { data, error } = await db.rpc("eliminar_registro", {
        p_op: opId,
        p_usuario: usuario.id,
        p_coleccion: op.coleccion,
        p_id: op.id,
        p_motivo: texto(op.motivo).trim(),
        p_fecha: texto(op.fecha) || ahora,
        p_codigo: texto(op.codigo),
        p_estado: texto(op.estado),
      });
      if (error) return { opId, estado: errorDefinitivo(error.code) ? "error" : "reintentar", error: error.message };
      const res = data as { estado: string; error?: string };
      if (res.estado !== "ok") return { opId, estado: "error", error: res.error ?? "No se pudo eliminar." };
      const fotos = previo ? fotosDe(previo.datos) : [];
      if (fotos.length) await db.storage.from(BUCKET_FOTOS).remove(fotos.map(rutaFoto));
      return { opId, estado: "ok" };
    }

    // guardar
    if (op.coleccion === "gapsVersiones") {
      return { opId, estado: "error", error: "Las versiones de la tabla de gaps se aprueban (no se editan): apruebe una nueva versión." };
    }
    if (!esObj(op.datos) || op.datos.id !== op.id) return { opId, estado: "error", error: "Registro inválido" };
    const { data: fila } = await db.from(tabla).select("datos, rev").eq("id", op.id).maybeSingle();
    if (op.baseRev === null ? !!fila : !fila || fila.rev !== op.baseRev) {
      // ¿Es el reintento de una operación que ya se aplicó?
      const { data: previa } = await db.from("operaciones").select("resultado").eq("op_id", opId).maybeSingle();
      if (previa) return { opId, ...(previa.resultado as { estado: "ok"; rev: number }), datos: fila?.datos };
      return conflicto(db, tabla, opId, op.id);
    }
    const v = validarGuardado({
      coleccion: op.coleccion,
      antes: fila?.datos ?? null,
      despues: op.datos,
      usuario,
      cofirmantes: await cofirmantesDe(op.coleccion, op.datos),
      aprobacionesGaps: op.coleccion === "trituraciones" ? await aprobacionesGaps(db) : undefined,
      ahora,
    });
    if (!v.ok) return { opId, estado: "error", error: v.error };
    const datos = v.datos as Obj;
    const previaBitacora = fila && esObj(fila.datos) && Array.isArray((fila.datos as Obj).bitacora) ? ((fila.datos as Obj).bitacora as unknown[]).length : 0;
    const { data, error } = await db.rpc("guardar_registro", {
      p_op: opId,
      p_usuario: usuario.id,
      p_coleccion: op.coleccion,
      p_id: op.id,
      p_base_rev: op.baseRev,
      p_datos: datos,
      p_columnas: columnasDe(op.coleccion, datos),
      p_bitacora_desde: previaBitacora,
    });
    if (error) return { opId, estado: errorDefinitivo(error.code) ? "error" : "reintentar", error: mensajeError(op.coleccion, error, datos) };
    const res = data as { estado: string; rev: number };
    if (res.estado === "conflicto") return conflicto(db, tabla, opId, op.id);
    return { opId, estado: "ok", rev: res.rev, datos };
  } catch (e) {
    return { opId, estado: "reintentar", error: e instanceof Error ? e.message : "Error del servidor" };
  }
}
