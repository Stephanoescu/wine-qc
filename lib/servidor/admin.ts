// ============================================================
// Comprobación de Administrador para las rutas de /api/admin.
// ============================================================
import { NextResponse } from "next/server";
import { ACCIONES, puede } from "@/lib/config/permisos";
import { esRolUsuario, type RolUsuario } from "@/lib/config/roles";
import { noAutorizado, prohibido, usuarioActual, type UsuarioServidor } from "./sesion";

export async function administrador(): Promise<UsuarioServidor | NextResponse> {
  const u = await usuarioActual();
  if (!u) return noAutorizado();
  if (!puede(u.roles, ACCIONES.administrar)) return prohibido("Solo el Administrador puede hacer esto.");
  return u;
}

export function rolesValidos(x: unknown): RolUsuario[] {
  return Array.isArray(x) ? [...new Set(x.filter(esRolUsuario))] : [];
}
