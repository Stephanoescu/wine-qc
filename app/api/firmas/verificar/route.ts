import { NextResponse, type NextRequest } from "next/server";
import { noAutorizado, perfilDe, usuarioActual } from "@/lib/servidor/sesion";
import { supabaseEfimero } from "@/lib/servidor/supabase";
import { emitirToken } from "@/lib/servidor/tokens";

/**
 * «Firmar con otra cuenta»: verifica el correo y la contraseña de otra persona
 * sin cerrar la sesión del dispositivo. Devuelve su identidad y un token de firma.
 */
export async function POST(req: NextRequest) {
  const usuario = await usuarioActual();
  if (!usuario) return noAutorizado();
  let email = "";
  let password = "";
  try {
    const cuerpo = (await req.json()) as { email?: string; password?: string };
    email = String(cuerpo.email ?? "").trim();
    password = String(cuerpo.password ?? "");
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (!email || !password) return NextResponse.json({ error: "Escriba el correo y la contraseña." }, { status: 400 });

  const sb = supabaseEfimero();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) return NextResponse.json({ error: "Correo o contraseña incorrectos." }, { status: 401 });
  // La verificación no deja una sesión abierta.
  await sb.auth.signOut({ scope: "local" }).catch(() => {});

  const p = await perfilDe(data.user.id);
  if (!p || !p.activo) return NextResponse.json({ error: "La cuenta está desactivada." }, { status: 403 });
  if (p.debeCambiarContrasena) {
    return NextResponse.json({ error: "Esa persona debe cambiar primero su contraseña temporal (iniciando sesión una vez)." }, { status: 403 });
  }
  return NextResponse.json({ usuarioId: p.id, nombre: p.nombre, roles: p.roles, token: emitirToken(p.id) });
}
