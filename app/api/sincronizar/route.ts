import { NextResponse, type NextRequest } from "next/server";
import { aplicarOperacion } from "@/lib/servidor/operaciones";
import { noAutorizado, prohibido, usuarioActual } from "@/lib/servidor/sesion";
import { supabaseAdmin } from "@/lib/servidor/supabase";
import type { Operacion, ResultadoOperacion } from "@/lib/sync/tipos";

const MAX_OPERACIONES = 50;

/** Aplica, en orden, los cambios pendientes de un dispositivo. */
export async function POST(req: NextRequest) {
  const usuario = await usuarioActual();
  if (!usuario) return noAutorizado();
  if (usuario.debeCambiarContrasena) return prohibido("Cambie su contraseña temporal antes de continuar.");
  let ops: Operacion[];
  try {
    const cuerpo = (await req.json()) as { ops?: Operacion[] };
    ops = Array.isArray(cuerpo.ops) ? cuerpo.ops.slice(0, MAX_OPERACIONES) : [];
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const db = supabaseAdmin();
  const resultados: ResultadoOperacion[] = [];
  for (const op of ops) {
    if (!op || typeof op.opId !== "string") continue;
    resultados.push(await aplicarOperacion(db, usuario, op, new Date().toISOString()));
  }
  return NextResponse.json({ resultados });
}
