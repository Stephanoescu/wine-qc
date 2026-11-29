// ============================================================
// Usuario de la petición: sesión válida + perfil activo + roles.
// ============================================================
import { NextResponse } from "next/server";
import { esRolUsuario, type RolUsuario } from "@/lib/config/roles";
import type { Firmante } from "@/lib/sync/validacion";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { supabaseAdmin, supabaseSesion } from "./supabase";

export interface UsuarioServidor extends Firmante {
  email: string;
  debeCambiarContrasena: boolean;
}

export async function perfilDe(id: string): Promise<(Firmante & { activo: boolean; debeCambiarContrasena: boolean }) | null> {
  const db = supabaseAdmin();
  const { data: p } = await db.from("perfiles").select("id, nombre, activo, debe_cambiar_contrasena").eq("id", id).maybeSingle();
  if (!p) return null;
  const { data: rs } = await db.from("usuario_roles").select("rol").eq("usuario_id", id);
  const roles = (rs ?? []).map((r) => r.rol).filter(esRolUsuario) as RolUsuario[];
  return { id: p.id, nombre: p.nombre, roles, activo: p.activo, debeCambiarContrasena: p.debe_cambiar_contrasena };
}

/** Usuario activo de la sesión, o null (también si Supabase no está configurado). */
export async function usuarioActual(): Promise<UsuarioServidor | null> {
  if (!supabaseConfigurado() || !process.env.SUPABASE_SECRET_KEY) return null;
  const sb = await supabaseSesion();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  const p = await perfilDe(data.user.id);
  if (!p || !p.activo) return null;
  return { id: p.id, nombre: p.nombre, roles: p.roles, email: data.user.email ?? "", debeCambiarContrasena: p.debeCambiarContrasena };
}

export function noAutorizado(mensaje = "Inicie sesión para continuar.") {
  return NextResponse.json({ error: mensaje }, { status: 401 });
}

export function prohibido(mensaje: string) {
  return NextResponse.json({ error: mensaje }, { status: 403 });
}
