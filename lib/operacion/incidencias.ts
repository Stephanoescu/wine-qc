// ============================================================
// Incidencias (comunes a los módulos). El hallazgo original nunca se
// modifica: correcciones, recontroles, evaluación y disposición se
// agregan como seguimiento, con usuario y fecha.
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import type { Rol } from "@/lib/config/roles";
import { nuevoId } from "@/lib/recepcion/borrador";
import type { ModuloOrigen } from "@/lib/movimientos/tipos";

export type EstadoIncidencia = "abierta" | "corregida_verificada" | "pendiente_evaluacion" | "cerrada";
export const NOMBRE_ESTADO_INCIDENCIA: Record<EstadoIncidencia, string> = {
  abierta: "Abierta",
  corregida_verificada: "Corregida y verificada",
  pendiente_evaluacion: "Pendiente de evaluación",
  cerrada: "Cerrada",
};

export type TipoSeguimiento = "correccion" | "recontrol" | "evaluacion" | "disposicion" | "nota";
export const NOMBRE_SEGUIMIENTO: Record<TipoSeguimiento, string> = {
  correccion: "Corrección",
  recontrol: "Recontrol",
  evaluacion: "Evaluación",
  disposicion: "Disposición",
  nota: "Nota",
};

export interface FirmaHecho {
  nombre: string;
  rol: Rol | "";
  usuarioId?: string;
}

export interface Hallazgo {
  /** Momento o actividad en que ocurrió. */
  momento: string;
  tipo: string;
  hecho: string;
  /** Cantidad conocida (texto con unidad, p. ej. «20 L»). */
  cantidadConocida: string;
  cantidadIncierta: boolean;
  detalleIncierta: string;
  accionInmediata: string;
  contencion: string;
  fotoIds: string[];
  /** Lectura o respuesta original, si aplica (se conserva). */
  original: string;
}

export interface Seguimiento {
  id: string;
  tipo: TipoSeguimiento;
  texto: string;
  /** Recontrol: conforme o no. */
  conforme?: boolean | null;
  fotoIds: string[];
  por: FirmaHecho;
  fecha: string;
}

export interface Incidencia {
  id: string;
  /** INC-2026-001 */
  codigo: string;
  modulo: ModuloOrigen | "general";
  operacionId: string;
  hallazgo: Hallazgo;
  registradoPor: FirmaHecho;
  /** ISO: hora real del hallazgo. */
  fechaHecho: string;
  creadoEn: string;
  seguimiento: Seguimiento[];
  estado: EstadoIncidencia;
  estados: { estado: EstadoIncidencia; por: FirmaHecho; fecha: string; motivo: string }[];
  demo?: boolean;
}

// ─────────────────────────────────────────
// Reglas (puras)
// ─────────────────────────────────────────
export function faltantesHallazgo(h: Hallazgo): string[] {
  const f: string[] = [];
  if (!h.momento.trim()) f.push("momento o actividad");
  if (!h.tipo.trim()) f.push("tipo");
  if (!h.hecho.trim()) f.push("hecho observado");
  if (!h.accionInmediata.trim()) f.push("acción inmediata");
  if (h.cantidadIncierta && !h.detalleIncierta.trim()) f.push("por qué la cantidad es incierta");
  return f;
}

export function siguienteCodigoIncidencia(todas: Incidencia[], ahora: string): string {
  const anio = ahora.slice(0, 4);
  const n = Math.max(0, ...todas.filter((i) => i.codigo.startsWith(`INC-${anio}-`)).map((i) => Number(i.codigo.split("-")[2]) || 0)) + 1;
  return `INC-${anio}-${String(n).padStart(3, "0")}`;
}

export function crearIncidencia(
  datos: { modulo: Incidencia["modulo"]; operacionId: string; hallazgo: Hallazgo; fechaHecho: string },
  por: FirmaHecho,
  todas: Incidencia[],
  ahora: string,
): { ok: true; incidencia: Incidencia } | { ok: false; error: string } {
  const f = faltantesHallazgo(datos.hallazgo);
  if (f.length) return { ok: false, error: `Complete: ${f.join(", ")}` };
  if (!por.nombre.trim()) return { ok: false, error: "Falta quién registra" };
  return {
    ok: true,
    incidencia: {
      id: nuevoId(),
      codigo: siguienteCodigoIncidencia(todas, ahora),
      modulo: datos.modulo,
      operacionId: datos.operacionId,
      hallazgo: structuredClone(datos.hallazgo),
      registradoPor: por,
      fechaHecho: datos.fechaHecho || ahora,
      creadoEn: ahora,
      seguimiento: [],
      estado: "abierta",
      estados: [{ estado: "abierta", por, fecha: ahora, motivo: "Registro del hallazgo" }],
    },
  };
}

/** Agrega un seguimiento (el hallazgo queda igual). */
export function agregarSeguimiento(i: Incidencia, s: Omit<Seguimiento, "id" | "fecha">, ahora: string): Incidencia {
  if (!s.texto.trim()) throw new Error("Escriba el seguimiento");
  return { ...i, seguimiento: [...i.seguimiento, { ...s, texto: s.texto.trim(), id: nuevoId(), fecha: ahora }] };
}

/** Requisitos para pasar a cada estado. */
export function requisitosEstado(i: Incidencia, estado: EstadoIncidencia): string[] {
  const hay = (t: TipoSeguimiento, cond?: (s: Seguimiento) => boolean) => i.seguimiento.some((s) => s.tipo === t && (!cond || cond(s)));
  if (estado === "corregida_verificada") {
    const f: string[] = [];
    if (!hay("correccion")) f.push("registre la corrección");
    if (!hay("recontrol", (s) => s.conforme === true)) f.push("registre un recontrol conforme");
    return f;
  }
  if (estado === "cerrada") {
    const f: string[] = [];
    if (!hay("evaluacion")) f.push("registre la evaluación");
    if (!hay("disposicion")) f.push("registre la disposición");
    return f;
  }
  return [];
}

export function cambiarEstadoIncidencia(i: Incidencia, estado: EstadoIncidencia, por: FirmaHecho, motivo: string, ahora: string): Incidencia {
  if (i.estado === "cerrada") throw new Error("La incidencia está cerrada");
  const f = requisitosEstado(i, estado);
  if (f.length) throw new Error(`Para «${NOMBRE_ESTADO_INCIDENCIA[estado]}»: ${f.join(" y ")}`);
  return { ...i, estado, estados: [...i.estados, { estado, por, fecha: ahora, motivo: motivo.trim() }] };
}

// ─────────────────────────────────────────
// Almacén
// ─────────────────────────────────────────
export const CLAVE_INCIDENCIAS = "wine_qc_incidencias";

export function getIncidencias(): Incidencia[] {
  return leerLista(CLAVE_INCIDENCIAS, tieneId) as Incidencia[];
}

export function incidenciasDe(modulo: Incidencia["modulo"], operacionId: string): Incidencia[] {
  return getIncidencias()
    .filter((i) => i.modulo === modulo && i.operacionId === operacionId)
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
}

/** Guarda una incidencia. El hallazgo de una incidencia ya guardada no se puede cambiar. */
export function guardarIncidencia(i: Incidencia): Resultado {
  const todas = getIncidencias();
  const previa = todas.find((x) => x.id === i.id);
  if (previa && JSON.stringify(previa.hallazgo) !== JSON.stringify(i.hallazgo)) {
    return { ok: false, error: "El hallazgo original no se modifica: agregue un seguimiento." };
  }
  return escribirLista(CLAVE_INCIDENCIAS, previa ? todas.map((x) => (x.id === i.id ? i : x)) : [...todas, i]);
}

export function reemplazarIncidencias(l: Incidencia[]): Resultado {
  return escribirLista(CLAVE_INCIDENCIAS, l);
}
