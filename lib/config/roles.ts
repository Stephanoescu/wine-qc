// ============================================================
// Roles de los usuarios (v3) y roles de firmas anteriores.
// ============================================================

/** Roles que se asignan a los usuarios. */
export const ROLES_USUARIO = [
  "Operario/a",
  "Producción/Planta",
  "Mantenimiento",
  "Laboratorio",
  "Calidad",
  "Enología",
  "Recepción",
  "Administrador",
] as const;

export type RolUsuario = (typeof ROLES_USUARIO)[number];

/** Roles escritos en firmas anteriores a la v3 (se muestran tal cual). */
export const ROLES_LEGADOS = ["Producción", "Calidad o Enología"] as const;
export type RolLegado = (typeof ROLES_LEGADOS)[number];

/** Rol guardado en una firma: los actuales y los de firmas anteriores. */
export type Rol = RolUsuario | RolLegado;

export function esRolUsuario(x: unknown): x is RolUsuario {
  return typeof x === "string" && (ROLES_USUARIO as readonly string[]).includes(x);
}

export function esRol(x: unknown): x is Rol {
  return esRolUsuario(x) || (typeof x === "string" && (ROLES_LEGADOS as readonly string[]).includes(x));
}

/** «Calidad o Enología», «Mantenimiento o Producción/Planta»… */
export function textoRoles(roles: readonly string[]): string {
  if (roles.length <= 1) return roles[0] ?? "";
  return `${roles.slice(0, -1).join(", ")} o ${roles[roles.length - 1]}`;
}
