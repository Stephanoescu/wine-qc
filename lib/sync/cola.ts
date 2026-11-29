// ============================================================
// Cola de cambios pendientes de sincronizar y metadatos de la réplica.
// Los almacenes de cada módulo escriben primero en la réplica local
// (localStorage, como antes) y registran aquí el cambio. El motor de
// sincronización (motor.ts, solo navegador) los envía al servidor.
// Este archivo no depende de Supabase: funciona igual en las pruebas.
// ============================================================
import { leerJSON, escribirJSON } from "@/lib/almacen/local";
import type { Coleccion } from "./colecciones";

const CLAVE_PENDIENTES = "wine_qc_sync_pendientes";
const CLAVE_META = "wine_qc_sync_meta";
const CLAVE_CONFLICTOS = "wine_qc_sync_conflictos";
const CLAVE_FOTOS = "wine_qc_sync_fotos";

export type Pendiente =
  | {
      opId: string;
      tipo: "guardar";
      coleccion: Coleccion;
      id: string;
      datos: unknown;
      /** Versión sobre la que se empezó a editar (solo en el primer cambio de la cadena). */
      base?: unknown | null;
      usuarioId: string;
      creadoEn: string;
      enviando?: boolean;
      intentos?: number;
      ultimoError?: string;
    }
  | {
      opId: string;
      tipo: "eliminar";
      coleccion: Coleccion;
      id: string;
      motivo: string;
      fecha: string;
      codigo: string;
      estado: string;
      /** Registro eliminado (para restaurarlo si el servidor lo rechaza). */
      anterior: unknown | null;
      usuarioId: string;
      creadoEn: string;
      enviando?: boolean;
      intentos?: number;
      ultimoError?: string;
    }
  | {
      opId: string;
      tipo: "borrador";
      clave: string;
      datos: unknown | null;
      usuarioId: string;
      creadoEn: string;
      enviando?: boolean;
      intentos?: number;
      ultimoError?: string;
    }
  | {
      opId: string;
      tipo: "borrarFotos";
      ids: string[];
      usuarioId: string;
      creadoEn: string;
      enviando?: boolean;
      intentos?: number;
      ultimoError?: string;
    };

export interface MetaReplica {
  usuarioId: string | null;
  proyecto: string;
  /** Versión (rev) del servidor de cada registro de la réplica. */
  revs: Partial<Record<Coleccion, Record<string, number>>>;
  /** Última fecha de actualización leída de cada tabla. */
  cursores: Record<string, string>;
}

/** Cambio que el servidor no aceptó: conflicto de versión o rechazo. */
export interface Conflicto {
  id: string;
  tipo: "conflicto" | "rechazo";
  coleccion: Coleccion;
  registroId: string;
  /** Versión sobre la que se editó (null = registro nuevo). */
  base: unknown | null;
  /** Mis datos (los no aplicados). */
  mio: unknown | null;
  /** Versión actual del servidor (null = eliminado o desconocida). */
  actual: unknown | null;
  revActual: number | null;
  actualizadoPor: string;
  actualizadoEn: string;
  error?: string;
  /** Mis datos eran una eliminación. */
  eliminacion?: boolean;
  fecha: string;
}

// ─────────────────────────────────────────
// Estado en memoria y avisos a quien escucha (motor e interfaz)
// ─────────────────────────────────────────
let usuarioCola = "";
const oyentes = new Set<() => void>();

export function fijarUsuarioCola(id: string): void {
  usuarioCola = id;
}

export function alCambiarCola(fn: () => void): () => void {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

function avisar(): void {
  for (const fn of oyentes) {
    try {
      fn();
    } catch {
      // un oyente con error no detiene a los demás
    }
  }
}

const ahoraIso = () => new Date().toISOString();

/** UUID v4 (identificador de la operación: el reintento no se aplica dos veces). */
export function nuevoId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ─────────────────────────────────────────
// Lectura y escritura
// ─────────────────────────────────────────
export function getPendientes(): Pendiente[] {
  const l = leerJSON<Pendiente[]>(CLAVE_PENDIENTES);
  return Array.isArray(l) ? l : [];
}

export function setPendientes(l: Pendiente[]): void {
  escribirJSON(CLAVE_PENDIENTES, l);
  avisar();
}

export function metaVacia(): MetaReplica {
  return { usuarioId: null, proyecto: "", revs: {}, cursores: {} };
}

export function getMeta(): MetaReplica {
  const m = leerJSON<MetaReplica>(CLAVE_META);
  return m && typeof m === "object" ? { ...metaVacia(), ...m } : metaVacia();
}

export function setMeta(m: MetaReplica): void {
  escribirJSON(CLAVE_META, m);
}

export function revDe(c: Coleccion, id: string, m: MetaReplica = getMeta()): number | null {
  return m.revs[c]?.[id] ?? null;
}

export function getConflictos(): Conflicto[] {
  const l = leerJSON<Conflicto[]>(CLAVE_CONFLICTOS);
  return Array.isArray(l) ? l : [];
}

export function setConflictos(l: Conflicto[]): void {
  escribirJSON(CLAVE_CONFLICTOS, l);
  avisar();
}

export function conflictoDe(c: Coleccion, id: string): Conflicto | null {
  return getConflictos().find((x) => x.coleccion === c && x.registroId === id) ?? null;
}

export function getFotosPorSubir(): string[] {
  const l = leerJSON<string[]>(CLAVE_FOTOS);
  return Array.isArray(l) ? l : [];
}

export function setFotosPorSubir(l: string[]): void {
  escribirJSON(CLAVE_FOTOS, [...new Set(l)]);
  avisar();
}

// ─────────────────────────────────────────
// Registro de cambios (lo llaman los almacenes)
// ─────────────────────────────────────────
const esDe = (p: Pendiente, c: Coleccion, id: string) =>
  (p.tipo === "guardar" || p.tipo === "eliminar") && p.coleccion === c && p.id === id;

/**
 * Un registro se guardó en la réplica local. `anterior` = cómo estaba antes del
 * cambio (null si es nuevo): es la base para comparar si hay un conflicto.
 */
export function registrarGuardado(c: Coleccion, id: string, datos: unknown, anterior: unknown | null): void {
  // Con un conflicto abierto, la réplica ya tiene la versión actual: lo que se guarda
  // ahora parte de ella y se envía normalmente. «Mis cambios» del conflicto se conservan
  // aparte para reaplicarlos campo por campo.
  const l = getPendientes();
  const cadena = l.filter((p) => esDe(p, c, id));
  const ultimo = cadena[cadena.length - 1];
  if (ultimo && ultimo.tipo === "guardar" && !ultimo.enviando) {
    ultimo.datos = structuredClone(datos);
    ultimo.creadoEn = ahoraIso();
  } else {
    l.push({
      opId: nuevoId(),
      tipo: "guardar",
      coleccion: c,
      id,
      datos: structuredClone(datos),
      ...(cadena.length === 0 ? { base: anterior === null ? null : structuredClone(anterior) } : {}),
      usuarioId: usuarioCola,
      creadoEn: ahoraIso(),
    });
  }
  setPendientes(l);
}

/** Un registro se eliminó de la réplica local. */
export function registrarEliminacion(
  c: Coleccion,
  id: string,
  info: { motivo: string; fecha: string; codigo: string; estado: string },
  anterior: unknown | null,
): void {
  let l = getPendientes();
  const enviados = l.some((p) => esDe(p, c, id) && p.enviando);
  // Los cambios que aún no salieron ya no hacen falta.
  l = l.filter((p) => !(esDe(p, c, id) && !p.enviando));
  if (revDe(c, id) !== null || enviados) {
    l.push({ opId: nuevoId(), tipo: "eliminar", coleccion: c, id, ...info, anterior, usuarioId: usuarioCola, creadoEn: ahoraIso() });
  }
  setPendientes(l);
  const conf = conflictoDe(c, id);
  if (conf) setConflictos(getConflictos().filter((x) => x.id !== conf.id));
}

/** Borrador de un asistente (null = se borró). Gana el último. */
export function registrarBorrador(clave: string, datos: unknown | null): void {
  const l = getPendientes();
  const previo = l.find((p) => p.tipo === "borrador" && p.clave === clave && !p.enviando);
  if (previo && previo.tipo === "borrador") {
    previo.datos = datos === null ? null : structuredClone(datos);
    previo.creadoEn = ahoraIso();
  } else {
    l.push({ opId: nuevoId(), tipo: "borrador", clave, datos: datos === null ? null : structuredClone(datos), usuarioId: usuarioCola, creadoEn: ahoraIso() });
  }
  setPendientes(l);
}

/** Fotos nuevas guardadas en el dispositivo: se suben en segundo plano. */
export function registrarFotosNuevas(ids: string[]): void {
  if (ids.length) setFotosPorSubir([...getFotosPorSubir(), ...ids]);
}

/** Fotos borradas: si aún no se subieron, basta con no subirlas. */
export function registrarFotosBorradas(ids: string[]): void {
  if (ids.length === 0) return;
  const porSubir = getFotosPorSubir();
  setFotosPorSubir(porSubir.filter((i) => !ids.includes(i)));
  const subidas = ids.filter((i) => !porSubir.includes(i));
  if (subidas.length) {
    setPendientes([...getPendientes(), { opId: nuevoId(), tipo: "borrarFotos", ids: subidas, usuarioId: usuarioCola, creadoEn: ahoraIso() }]);
  }
}

export function hayPendientesDe(c: Coleccion, id: string, l: Pendiente[] = getPendientes()): boolean {
  return l.some((p) => esDe(p, c, id));
}

/** Cantidad de cambios del usuario que aún no llegan al servidor. */
export function cantidadPendientes(usuarioId = usuarioCola): number {
  return getPendientes().filter((p) => p.usuarioId === usuarioId).length + getFotosPorSubir().length;
}
