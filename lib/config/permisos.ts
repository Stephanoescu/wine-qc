// ============================================================
// Permisos por rol (aprobados en el plan de la Fase 0).
// La interfaz deshabilita lo que el usuario no puede hacer y el
// servidor vuelve a validarlo en cada guardado.
// ============================================================
import { textoRoles, type RolUsuario } from "./roles";

export interface ReglaFirma {
  etiqueta: string;
  /** Roles aceptados; "cualquiera" = cualquier rol del usuario. */
  roles: readonly RolUsuario[] | "cualquiera";
  /** Se puede dejar «Pendiente de firma» y completarla después. */
  pendiente: boolean;
  /** Siempre la firma el usuario de la sesión (Registrado por, Editado por). */
  sesion?: boolean;
}

const CALIDAD_ENOLOGIA = ["Calidad", "Enología"] as const;

export const FIRMAS = {
  // Recepción
  recepcionAutorizado: { etiqueta: "Autorizado por", roles: CALIDAD_ENOLOGIA, pendiente: true },
  recepcionEnologia: { etiqueta: "Confirmado por (Enología)", roles: CALIDAD_ENOLOGIA, pendiente: true },
  recepcionResponsable: { etiqueta: "Responsable del registro", roles: "cualquiera", pendiente: false, sesion: true },
  // Comunes
  registradoPor: { etiqueta: "Registrado por", roles: "cualquiera", pendiente: false, sesion: true },
  editadoPor: { etiqueta: "Editado por", roles: "cualquiera", pendiente: false, sesion: true },
  // Trituración
  tritRecibe: { etiqueta: "Responsable que recibe", roles: ["Operario/a", "Producción/Planta"], pendiente: true },
  tritEntregadoPor: { etiqueta: "Entregado por", roles: ["Recepción"], pendiente: true },
  tritIncidencia: { etiqueta: "Mantenimiento que intervino", roles: ["Mantenimiento"], pendiente: true },
  tritVerificaSalida: { etiqueta: "Producción verifica la salida", roles: ["Producción/Planta"], pendiente: true },
  tritGap: { etiqueta: "Mantenimiento que aplicó el gap", roles: ["Mantenimiento"], pendiente: true },
  tritAjusteGap: { etiqueta: "Mantenimiento que ajustó", roles: ["Mantenimiento"], pendiente: true },
  tritConformidad: { etiqueta: "Conformidad de Producción", roles: ["Producción/Planta"], pendiente: true },
  tritDisposicionRetenido: { etiqueta: "Dispuesto por", roles: CALIDAD_ENOLOGIA, pendiente: true },
  tritDisposicionPorciones: { etiqueta: "Dispuesto por", roles: CALIDAD_ENOLOGIA, pendiente: true },
  tritLimpieza: { etiqueta: "Responsable de la limpieza", roles: ["Operario/a", "Producción/Planta"], pendiente: true },
  tritCierre: { etiqueta: "Cierra la operación", roles: ["Producción/Planta"], pendiente: false },
  // Configuración de gaps
  gapsAprobacion: { etiqueta: "Aprobado por", roles: ["Enología", "Producción/Planta"], pendiente: false },
  gapsResponsable: { etiqueta: "Responsable de comprobación", roles: ["Mantenimiento", "Producción/Planta"], pendiente: false },
  comprobacionMantenimiento: { etiqueta: "Responsable de Mantenimiento", roles: ["Mantenimiento"], pendiente: true },
} as const satisfies Record<string, ReglaFirma>;

export type TipoFirma = keyof typeof FIRMAS;

/** Acciones que no son firmas. */
export const ACCIONES = {
  administrar: ["Administrador"],
  importarRespaldo: ["Administrador"],
  aprobarGaps: FIRMAS.gapsAprobacion.roles,
} as const satisfies Record<string, readonly RolUsuario[]>;

/** Roles del usuario que valen para una firma. */
export function rolesValidos(regla: ReglaFirma, rolesUsuario: readonly RolUsuario[]): RolUsuario[] {
  if (regla.roles === "cualquiera") return [...rolesUsuario];
  const permitidos = regla.roles as readonly RolUsuario[];
  return rolesUsuario.filter((r) => permitidos.includes(r));
}

export function puede(roles: readonly RolUsuario[], permitidos: readonly RolUsuario[]): boolean {
  return roles.some((r) => permitidos.includes(r));
}

/** «Requiere rol Calidad o Enología» */
export function motivoSinRol(regla: ReglaFirma | readonly RolUsuario[]): string {
  const roles = Array.isArray(regla) ? regla : (regla as ReglaFirma).roles;
  return roles === "cualquiera" ? "Requiere iniciar sesión" : `Requiere rol ${textoRoles(roles as readonly string[])}`;
}
