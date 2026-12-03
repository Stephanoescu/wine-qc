// ============================================================
// Permisos por rol (tabla aprobada en la Fase 0 del plan v3-modelo).
// Es un MODELO: los permisos se demuestran deshabilitando, con su
// motivo, lo que el usuario de demostración activo no puede hacer.
// No hay seguridad real (no hay servidor ni contraseñas).
// ============================================================
import { textoRoles, type RolUsuario } from "./roles";

export interface ReglaFirma {
  etiqueta: string;
  /** Roles aceptados; "cualquiera" = cualquier rol del usuario. */
  roles: readonly RolUsuario[] | "cualquiera";
}

const CALIDAD_ENOLOGIA = ["Calidad", "Enología"] as const;
const PRODUCCION = ["Producción/Planta"] as const;
const MANTENIMIENTO = ["Mantenimiento"] as const;
const OPERARIO_PRODUCCION = ["Operario/a", "Producción/Planta"] as const;

export const FIRMAS = {
  // Recepción
  recepcionAutorizado: { etiqueta: "Autorizado por", roles: CALIDAD_ENOLOGIA },
  recepcionEnologia: { etiqueta: "Confirmado por (Enología)", roles: CALIDAD_ENOLOGIA },
  recepcionResponsable: { etiqueta: "Responsable del registro", roles: "cualquiera" },
  // Comunes
  registradoPor: { etiqueta: "Registrado por", roles: "cualquiera" },
  editadoPor: { etiqueta: "Editado por", roles: "cualquiera" },
  // Trituración
  tritRecibe: { etiqueta: "Responsable que recibe", roles: OPERARIO_PRODUCCION },
  tritEntregadoPor: { etiqueta: "Entregado por", roles: ["Recepción"] },
  tritIncidencia: { etiqueta: "Mantenimiento que intervino", roles: MANTENIMIENTO },
  tritVerificaSalida: { etiqueta: "Producción verifica la salida", roles: PRODUCCION },
  tritGap: { etiqueta: "Mantenimiento que aplicó el gap", roles: MANTENIMIENTO },
  tritAjusteGap: { etiqueta: "Mantenimiento que ajustó", roles: MANTENIMIENTO },
  tritConformidad: { etiqueta: "Conformidad de Producción", roles: PRODUCCION },
  tritDisposicionRetenido: { etiqueta: "Dispuesto por", roles: CALIDAD_ENOLOGIA },
  tritDisposicionPorciones: { etiqueta: "Dispuesto por", roles: CALIDAD_ENOLOGIA },
  tritLimpieza: { etiqueta: "Responsable de la limpieza", roles: OPERARIO_PRODUCCION },
  tritCierre: { etiqueta: "Cierra la operación", roles: PRODUCCION },
  // Configuración de gaps
  gapsAprobacion: { etiqueta: "Aprobado por", roles: ["Enología", "Producción/Planta"] },
  gapsResponsable: { etiqueta: "Responsable de comprobación", roles: ["Mantenimiento", "Producción/Planta"] },
  comprobacionMantenimiento: { etiqueta: "Responsable de Mantenimiento", roles: MANTENIMIENTO },
  // Maceración (Fase 2)
  macReserva: { etiqueta: "Reserva confirmada por (Planta)", roles: PRODUCCION },
  macDecision: { etiqueta: "Decisión de Enología", roles: ["Enología"] },
  macEvaluacion: { etiqueta: "Evaluado por (Calidad)", roles: ["Calidad"] },
  // Dosificación (Fase 3)
  dosDecision: { etiqueta: "Decisión de Enología", roles: ["Enología"] },
  dosSeleccion: { etiqueta: "Selección confirmada por (Enología)", roles: ["Enología"] },
  dosRevision: { etiqueta: "Cálculo revisado por (Calidad)", roles: ["Calidad"] },
  dosAutorizacion: { etiqueta: "Orden autorizada por (Enología)", roles: ["Enología"] },
  // 3c
  dosConciliacion: { etiqueta: "Evaluación y conciliación (Enología)", roles: ["Enología"] },
  dosInstruccionMezcla: { etiqueta: "Instrucción de mezcla adicional (Enología)", roles: ["Enología"] },
  dosContinuacion: { etiqueta: "Decisión de Enología", roles: ["Enología"] },
  dosCierre: { etiqueta: "Cierre firmado por (Enología)", roles: ["Enología"] },
  // Trasiego (Fase 4)
  traEvaluacion: { etiqueta: "Revisor (Calidad)", roles: ["Calidad"] },
} as const satisfies Record<string, ReglaFirma>;

export type TipoFirma = keyof typeof FIRMAS;

/** Acciones que no son firmas. */
export const ACCIONES = {
  administrar: ["Administrador"],
  aprobarGaps: FIRMAS.gapsAprobacion.roles,
  // Catálogos (Fase 1)
  editarTanques: PRODUCCION,
  editarEquipos: ["Producción/Planta", "Mantenimiento"],
  editarInstrumentos: ["Mantenimiento", "Laboratorio", "Calidad"],
  editarProductos: CALIDAD_ENOLOGIA,
  ajustarContenido: ["Producción/Planta", "Calidad"],
  // Maceración (Fase 2)
  validarPreparacionMac: OPERARIO_PRODUCCION,
  ejecutorMaceracion: OPERARIO_PRODUCCION,
  registrarContactoMac: OPERARIO_PRODUCCION,
  controlMac: OPERARIO_PRODUCCION,
  registrarFinMac: OPERARIO_PRODUCCION,
  evaluarMac: ["Calidad"],
  atenderAlertaMac: ["Operario/a", "Producción/Planta", "Enología", "Calidad"],
  metanolMac: ["Laboratorio", "Calidad"],
  especificacionMetanol: ["Calidad"],
  enmendarMac: CALIDAD_ENOLOGIA,
  // Dosificación (Fase 3)
  identificarDos: OPERARIO_PRODUCCION,
  // 3b: materiales (operario o Producción), instrumentos de laboratorio, puesto (Producción)
  materialesDos: OPERARIO_PRODUCCION,
  instrumentosDos: ["Laboratorio"],
  puestoDos: PRODUCCION,
  muestreoDos: OPERARIO_PRODUCCION,
  recepcionMuestrasDos: ["Laboratorio"],
  ensayoDos: ["Laboratorio"],
  analisisDos: ["Laboratorio"],
  candidatasDos: ["Laboratorio"],
  enviarRevisionDos: ["Enología", "Laboratorio"],
  // 3c: pesaje e incorporación (operario o Producción), revisión por otra persona
  // (Producción o Calidad), densidad (Laboratorio), mezcla y cierre (Producción)
  pesajeDos: OPERARIO_PRODUCCION,
  revisionPesajeDos: ["Producción/Planta", "Calidad"],
  densidadDos: ["Laboratorio"],
  incorporacionDos: OPERARIO_PRODUCCION,
  revisionIncorporacionDos: ["Producción/Planta", "Calidad"],
  mezclaDos: PRODUCCION,
  cierreDos: PRODUCCION,
  enmendarDos: CALIDAD_ENOLOGIA,
  // Trasiego (Fase 4)
  operarTrasiego: OPERARIO_PRODUCCION,
  avTrasiego: ["Calidad", "Laboratorio"],
  // SPC de Maceración (2d): importar, excluir, guardar límites y registrar señales
  spcMac: ["Calidad"],
} as const satisfies Record<string, readonly RolUsuario[]>;

/** Roles del usuario que valen para una firma. */
export function rolesValidos(regla: ReglaFirma, rolesUsuario: readonly RolUsuario[]): RolUsuario[] {
  if (regla.roles === "cualquiera") return [...rolesUsuario];
  const permitidos = regla.roles as readonly RolUsuario[];
  return rolesUsuario.filter((r) => permitidos.includes(r));
}

/** ¿Alguno de los roles permite la acción? */
export function puede(roles: readonly RolUsuario[], permitidos: readonly RolUsuario[]): boolean {
  return roles.some((r) => permitidos.includes(r));
}

/** «Requiere rol Calidad o Enología» */
export function motivoSinRol(regla: ReglaFirma | readonly RolUsuario[]): string {
  const roles = Array.isArray(regla) ? regla : (regla as ReglaFirma).roles;
  return roles === "cualquiera" ? "Elija un usuario de demostración" : `Requiere rol ${textoRoles(roles as readonly string[])}`;
}
