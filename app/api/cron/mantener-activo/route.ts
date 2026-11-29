import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/servidor/supabase";

/**
 * Tarea diaria (Vercel Cron, ver vercel.json): una consulta liviana para que el
 * proyecto de Supabase del plan Free no se pause por inactividad.
 * Vercel envía «Authorization: Bearer <CRON_SECRET>».
 */
export async function GET(req: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { error } = await supabaseAdmin().from("perfiles").select("id", { head: true, count: "exact" }).limit(1);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, fecha: new Date().toISOString() });
}
