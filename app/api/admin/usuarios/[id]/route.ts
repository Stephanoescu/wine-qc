import { NextResponse, type NextRequest } from "next/server";
import { LARGO_MINIMO_CONTRASENA } from "@/lib/config/sesion";
import { administrador, rolesValidos } from "@/lib/servidor/admin";
import { supabaseAdmin } from "@/lib/servidor/supabase";

/** Cambia nombre, roles, estado o contraseña de un usuario. */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const admin = await administrador();
  if (admin instanceof NextResponse) return admin;
  const { id } = await ctx.params;
  let c: { nombre?: string; roles?: unknown; activo?: boolean; contrasena?: string };
  try {
    c = await req.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const db = supabaseAdmin();
  const propio = id === admin.id;

  if (typeof c.nombre === "string") {
    const nombre = c.nombre.trim();
    if (!nombre) return NextResponse.json({ error: "El nombre no puede quedar vacío." }, { status: 400 });
    const r = await db.from("perfiles").update({ nombre }).eq("id", id);
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  }

  if (c.roles !== undefined) {
    const roles = rolesValidos(c.roles);
    if (roles.length === 0) return NextResponse.json({ error: "Asigne al menos un rol." }, { status: 400 });
    if (propio && !roles.includes("Administrador")) {
      return NextResponse.json({ error: "No puede quitarse a sí mismo el rol Administrador." }, { status: 400 });
    }
    await db.from("usuario_roles").delete().eq("usuario_id", id);
    const r = await db.from("usuario_roles").insert(roles.map((rol) => ({ usuario_id: id, rol })));
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  }

  if (typeof c.activo === "boolean") {
    if (propio && !c.activo) return NextResponse.json({ error: "No puede desactivar su propia cuenta." }, { status: 400 });
    const r = await db.from("perfiles").update({ activo: c.activo }).eq("id", id);
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    // Una cuenta desactivada tampoco puede iniciar sesión.
    await db.auth.admin.updateUserById(id, { ban_duration: c.activo ? "none" : "876000h" });
  }

  if (typeof c.contrasena === "string") {
    if (c.contrasena.length < LARGO_MINIMO_CONTRASENA) {
      return NextResponse.json({ error: `La contraseña temporal debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.` }, { status: 400 });
    }
    const r = await db.auth.admin.updateUserById(id, { password: c.contrasena });
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 400 });
    await db.from("perfiles").update({ debe_cambiar_contrasena: true }).eq("id", id);
  }
  return NextResponse.json({ ok: true });
}
