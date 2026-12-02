// ============================================================
// Perfiles de parámetros versionados (genérico): Maceración,
// Dosificación y la especificación de Trasiego definen su tipo.
// - Estados: borrador → aprobado → obsoleto (al aprobar otra versión).
// - Cada operación guarda una COPIA de la versión que usó: cambiar o
//   reemplazar el perfil no modifica operaciones anteriores.
// - Un campo vacío nunca es cero: sin los campos requeridos se
//   muestra «Parámetros por completar» y no se puede aprobar.
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import type { RolUsuario } from "@/lib/config/roles";
import { fechaLocalHoy, nuevoId } from "@/lib/recepcion/borrador";
import { validarNumero } from "@/lib/recepcion/validacion";
import type { FirmaRol } from "@/lib/trituracion/tipos";

export interface CampoPerfil {
  clave: string;
  etiqueta: string;
  /** «duracion»: se ingresa en horas y minutos y se guarda en minutos. «sino»: «Sí» o «No». */
  tipo: "numero" | "minutos" | "duracion" | "texto" | "sino";
  unidad?: string;
  /** Requerido para aprobar (vacío = «Parámetros por completar»). */
  requerido: boolean;
  min?: number;
  max?: number;
  ayuda?: string;
}

export interface DefinicionPerfil {
  tipo: string;
  nombre: string;
  /** Prefijo del código (PM → PM-001). */
  prefijo: string;
  /** Roles que aprueban. */
  rolesAprobacion: readonly RolUsuario[];
  /** Roles que crean y editan borradores (por defecto, los que aprueban). */
  rolesEdicion?: readonly RolUsuario[];
  /** Texto de ayuda para la pantalla de configuración. */
  descripcion?: string;
  campos: CampoPerfil[];
  /** Reglas entre campos (p. ej. mínimo ≤ objetivo ≤ máximo). */
  validar?: (valores: Record<string, string>) => string[];
}

export type EstadoPerfil = "borrador" | "aprobado" | "obsoleto";
export const NOMBRE_ESTADO_PERFIL: Record<EstadoPerfil, string> = { borrador: "Borrador", aprobado: "Aprobado", obsoleto: "Obsoleto" };

export interface AlcancePerfil {
  variedad: string;
  productoId: string;
  etapa: string;
}

export interface PerfilParametros {
  id: string;
  tipo: string;
  codigo: string;
  version: number;
  estado: EstadoPerfil;
  alcance: AlcancePerfil;
  /** Valores como texto (coma o punto); vacío = sin definir. */
  valores: Record<string, string>;
  fundamento: string;
  /** AAAA-MM-DD (vacío = desde la aprobación / sin vencimiento). */
  vigenteDesde: string;
  vigenteHasta: string;
  creadoPor: FirmaRol;
  creadoEn: string;
  updatedAt: string;
  aprobacion?: FirmaRol;
  obsoleto?: { fecha: string; reemplazadoPor: string };
  demo?: boolean;
}

/** Copia de la versión usada por una operación (no cambia si el perfil cambia). */
export interface PerfilUsado {
  perfilId: string;
  tipo: string;
  codigo: string;
  version: number;
  alcance: AlcancePerfil;
  valores: Record<string, string>;
  aprobacion: FirmaRol | null;
  usadoEn: string;
}

// ─────────────────────────────────────────
// Reglas (puras)
// ─────────────────────────────────────────
function valorValido(c: CampoPerfil, texto: string): boolean {
  if (c.tipo === "texto") return texto.trim() !== "";
  if (c.tipo === "sino") return texto === "Sí" || texto === "No";
  return validarNumero(texto, { min: c.min ?? 0, max: c.max, entero: c.tipo === "minutos" || c.tipo === "duracion" }).valor !== null;
}

/** Campos requeridos vacíos o inválidos, y reglas entre campos. */
export function faltantesPerfil(def: DefinicionPerfil, p: Pick<PerfilParametros, "valores">): string[] {
  const f: string[] = [];
  for (const c of def.campos) {
    const t = p.valores[c.clave] ?? "";
    if (t.trim() === "") {
      if (c.requerido) f.push(c.etiqueta);
    } else if (!valorValido(c, t)) f.push(`${c.etiqueta}: valor no válido`);
  }
  if (f.length === 0 && def.validar) f.push(...def.validar(p.valores));
  return f;
}

export function esVigente(p: PerfilParametros, hoy = fechaLocalHoy()): boolean {
  return p.estado === "aprobado" && (!p.vigenteDesde || p.vigenteDesde <= hoy) && (!p.vigenteHasta || p.vigenteHasta >= hoy);
}

function numeroDeCodigo(codigo: string): number {
  const m = /-(\d+)$/.exec(codigo);
  return m ? Number(m[1]) : 0;
}

/** Siguiente código del tipo: PM-001, PM-002… */
export function siguienteCodigo(def: DefinicionPerfil, todos: PerfilParametros[]): string {
  const n = Math.max(0, ...todos.filter((p) => p.tipo === def.tipo).map((p) => numeroDeCodigo(p.codigo))) + 1;
  return `${def.prefijo}-${String(n).padStart(3, "0")}`;
}

export function nuevoBorrador(def: DefinicionPerfil, todos: PerfilParametros[], alcance: AlcancePerfil, autor: FirmaRol, ahora: string): PerfilParametros {
  return {
    id: nuevoId(),
    tipo: def.tipo,
    codigo: siguienteCodigo(def, todos),
    version: 1,
    estado: "borrador",
    alcance,
    valores: Object.fromEntries(def.campos.map((c) => [c.clave, ""])),
    fundamento: "",
    vigenteDesde: "",
    vigenteHasta: "",
    creadoPor: autor,
    creadoEn: ahora,
    updatedAt: ahora,
  };
}

/** Nueva versión (borrador) a partir de otra, con el mismo código. */
export function nuevaVersion(p: PerfilParametros, todos: PerfilParametros[], autor: FirmaRol, ahora: string): PerfilParametros {
  const version = Math.max(...todos.filter((x) => x.codigo === p.codigo && x.tipo === p.tipo).map((x) => x.version), p.version) + 1;
  return {
    ...structuredClone(p),
    id: nuevoId(),
    version,
    estado: "borrador",
    aprobacion: undefined,
    obsoleto: undefined,
    vigenteDesde: "",
    vigenteHasta: "",
    creadoPor: autor,
    creadoEn: ahora,
    updatedAt: ahora,
  };
}

/**
 * Aprueba un borrador: exige los campos completos y un rol aprobador. La versión
 * aprobada anterior del mismo código pasa a obsoleta. Devuelve la lista nueva.
 */
export function aprobarPerfil(
  def: DefinicionPerfil,
  id: string,
  todos: PerfilParametros[],
  firma: FirmaRol,
  ahora: string,
): { ok: true; perfiles: PerfilParametros[] } | { ok: false; error: string } {
  const p = todos.find((x) => x.id === id);
  if (!p) return { ok: false, error: "El perfil no existe." };
  if (p.estado !== "borrador") return { ok: false, error: "Solo se aprueba un borrador." };
  const falta = faltantesPerfil(def, p);
  if (falta.length) return { ok: false, error: `Parámetros por completar: ${falta.join(", ")}` };
  if (!firma.nombre.trim() || !(def.rolesAprobacion as readonly string[]).includes(firma.rol)) {
    return { ok: false, error: `La aprobación requiere rol ${def.rolesAprobacion.join(" o ")}` };
  }
  if (!p.fundamento.trim()) return { ok: false, error: "Indique el fundamento técnico" };
  const hoy = ahora.slice(0, 10);
  return {
    ok: true,
    perfiles: todos.map((x) => {
      if (x.id === id) return { ...x, estado: "aprobado", aprobacion: firma, vigenteDesde: x.vigenteDesde || hoy, updatedAt: ahora };
      if (x.tipo === p.tipo && x.codigo === p.codigo && x.estado === "aprobado") return { ...x, estado: "obsoleto", obsoleto: { fecha: ahora, reemplazadoPor: id }, updatedAt: ahora };
      return x;
    }),
  };
}

/** Perfiles aprobados y vigentes que calzan con el alcance (un campo vacío del perfil = cualquiera). */
export function perfilesAplicables(tipo: string, alcance: Partial<AlcancePerfil>, todos: PerfilParametros[], hoy = fechaLocalHoy()): PerfilParametros[] {
  const calza = (a: string, b?: string) => !a || !b || a.trim().toLowerCase() === b.trim().toLowerCase();
  return todos.filter(
    (p) => p.tipo === tipo && esVigente(p, hoy) && calza(p.alcance.variedad, alcance.variedad) && calza(p.alcance.productoId, alcance.productoId) && calza(p.alcance.etapa, alcance.etapa),
  );
}

/** Copia que guarda la operación. */
export function usarPerfil(p: PerfilParametros, ahora: string): PerfilUsado {
  return {
    perfilId: p.id,
    tipo: p.tipo,
    codigo: p.codigo,
    version: p.version,
    alcance: { ...p.alcance },
    valores: { ...p.valores },
    aprobacion: p.aprobacion ? { ...p.aprobacion } : null,
    usadoEn: ahora,
  };
}

/** «5 h 45 min (345 min)» a partir de minutos en texto. */
export function textoDuracion(minutosTexto: string, conMinutos = true): string {
  const n = validarNumero(minutosTexto, { min: 0, entero: true }).valor;
  if (n === null) return "—";
  const h = Math.floor(n / 60);
  const m = n % 60;
  const hm = h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
  return conMinutos ? `${hm} (${n} min)` : hm;
}

// ─────────────────────────────────────────
// Almacén (los tipos de perfil se registran en lib/perfiles-tipos.ts)
// ─────────────────────────────────────────
export const CLAVE_PERFILES = "wine_qc_perfiles";

export function getPerfiles(): PerfilParametros[] {
  return leerLista(CLAVE_PERFILES, tieneId) as PerfilParametros[];
}

export function guardarPerfiles(l: PerfilParametros[]): Resultado {
  return escribirLista(CLAVE_PERFILES, l);
}

/** Guarda (crea o edita) un borrador; un aprobado u obsoleto no se edita. */
export function guardarBorradorPerfil(p: PerfilParametros, ahora: string): Resultado {
  const todos = getPerfiles();
  const previo = todos.find((x) => x.id === p.id);
  if (previo && previo.estado !== "borrador") return { ok: false, error: "Un perfil aprobado u obsoleto no se modifica: cree una nueva versión." };
  if (p.estado !== "borrador") return { ok: false, error: "Solo se guardan borradores." };
  const nuevo = { ...p, updatedAt: ahora };
  return guardarPerfiles(previo ? todos.map((x) => (x.id === p.id ? nuevo : x)) : [...todos, nuevo]);
}
