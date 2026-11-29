import { NextResponse, type NextRequest } from "next/server";
import { noAutorizado, usuarioActual } from "@/lib/servidor/sesion";
import { supabaseAdmin, supabaseSesion } from "@/lib/servidor/supabase";

import { LARGO_MINIMO_CONTRASENA } from "@/lib/config/sesion";

/** Perfil y roles del usuario de la sesión. */
export async function GET() {
  const usuario = await usuarioActual();
  if (!usuario) return noAutorizado();
  return NextResponse.json(usuario);
}

/** Cambio de contraseña (obligatorio en el primer ingreso). */
export async function POST(req: NextRequest) {
  if (!(await usuarioActual())) return noAutorizado();
  const sb = await supabaseSesion();
  const { data } = await sb.auth.getUser();
  if (!data.user) return noAutorizado();
  let nueva = "";
  try {
    nueva = String(((await req.json()) as { nueva?: string }).nueva ?? "");
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (nueva.length < LARGO_MINIMO_CONTRASENA) {
    return NextResponse.json({ error: `La contraseña debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.` }, { status: 400 });
  }
  const admin = supabaseAdmin();
  const { error } = await admin.auth.admin.updateUserById(data.user.id, { password: nueva });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await admin.from("perfiles").update({ debe_cambiar_contrasena: false }).eq("id", data.user.id);
  return NextResponse.json({ ok: true });
}
