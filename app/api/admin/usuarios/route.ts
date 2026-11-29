import { NextResponse, type NextRequest } from "next/server";
import { LARGO_MINIMO_CONTRASENA } from "@/lib/config/sesion";
import { administrador, rolesValidos } from "@/lib/servidor/admin";
import { supabaseAdmin } from "@/lib/servidor/supabase";
import type { UsuarioAdmin } from "@/lib/admin/tipos";

/** Lista de usuarios con sus roles. */
export async function GET() {
  const admin = await administrador();
  if (admin instanceof NextResponse) return admin;
  const db = supabaseAdmin();
  const [{ data: perfiles }, { data: roles }, cuentas] = await Promise.all([
    db.from("perfiles").select("id, nombre, activo, debe_cambiar_contrasena").order("nombre"),
    db.from("usuario_roles").select("usuario_id, rol"),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const porId = new Map((cuentas.data?.users ?? []).map((u) => [u.id, u]));
  const usuarios: UsuarioAdmin[] = (perfiles ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    email: porId.get(p.id)?.email ?? "",
    roles: (roles ?? []).filter((r) => r.usuario_id === p.id).map((r) => r.rol),
    activo: p.activo,
    debeCambiarContrasena: p.debe_cambiar_contrasena,
    ultimoIngreso: porId.get(p.id)?.last_sign_in_at ?? null,
  }));
  return NextResponse.json({ usuarios });
}

/** Crea un usuario con contraseña temporal (debe cambiarla al primer ingreso). */
export async function POST(req: NextRequest) {
  const admin = await administrador();
  if (admin instanceof NextResponse) return admin;
  let nombre = "";
  let email = "";
  let contrasena = "";
  let roles: string[] = [];
  try {
    const c = (await req.json()) as { nombre?: string; email?: string; contrasena?: string; roles?: unknown };
    nombre = String(c.nombre ?? "").trim();
    email = String(c.email ?? "").trim().toLowerCase();
    contrasena = String(c.contrasena ?? "");
    roles = rolesValidos(c.roles);
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (!nombre || !email) return NextResponse.json({ error: "Escriba el nombre y el correo." }, { status: 400 });
  if (contrasena.length < LARGO_MINIMO_CONTRASENA) {
    return NextResponse.json({ error: `La contraseña temporal debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.` }, { status: 400 });
  }
  if (roles.length === 0) return NextResponse.json({ error: "Asigne al menos un rol." }, { status: 400 });

  const db = supabaseAdmin();
  const { data, error } = await db.auth.admin.createUser({ email, password: contrasena, email_confirm: true });
  if (error || !data.user) {
    const repetido = error?.message?.toLowerCase().includes("already");
    return NextResponse.json({ error: repetido ? "Ya existe una cuenta con ese correo." : (error?.message ?? "No se pudo crear la cuenta.") }, { status: 400 });
  }
  const id = data.user.id;
  const p = await db.from("perfiles").insert({ id, nombre, debe_cambiar_contrasena: true });
  if (p.error) {
    await db.auth.admin.deleteUser(id);
    return NextResponse.json({ error: p.error.message }, { status: 500 });
  }
  await db.from("usuario_roles").insert(roles.map((rol) => ({ usuario_id: id, rol })));
  return NextResponse.json({ id });
}
