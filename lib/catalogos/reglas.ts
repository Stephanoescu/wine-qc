// ============================================================
// Reglas de los catálogos (funciones puras).
// ============================================================
import { fechaLocalHoy } from "@/lib/recepcion/borrador";
import { validarNumero, type ReglaNumero } from "@/lib/recepcion/validacion";
import type { Campania, Equipo, Instrumento, Producto, ReferenciaEquipo, Tanque } from "./tipos";

/** Litros: positivos, hasta 1 000 000 L. */
export const LIMITES_LITROS: ReglaNumero = { min: 0, max: 1_000_000, minExclusivo: true };

export function litros(texto: string): number | null {
  return validarNumero(texto, LIMITES_LITROS).valor;
}

// ─────────────────────────────────────────
// Vigencias
// ─────────────────────────────────────────
export type EstadoVigencia = { vigente: true; hasta: string } | { vigente: false; motivo: string };

/** Una fecha «vigente hasta» incluye ese día. Sin fecha = no vigente. */
export function vigencia(hasta: string, hoy = fechaLocalHoy()): EstadoVigencia {
  if (!hasta) return { vigente: false, motivo: "Sin fecha de vigencia" };
  return hasta >= hoy ? { vigente: true, hasta } : { vigente: false, motivo: `Venció el ${hasta.split("-").reverse().join("/")}` };
}

/** Instrumento verificado (con fecha vigente) o «No verificado». */
export function estadoInstrumento(i: Instrumento, hoy = fechaLocalHoy()): EstadoVigencia {
  if (!i.activo) return { vigente: false, motivo: "Instrumento desactivado" };
  const v = vigencia(i.verificadoHasta, hoy);
  return v.vigente ? v : { vigente: false, motivo: `No verificado: ${v.motivo.toLowerCase()}` };
}

/** Referencia más reciente de un tipo. */
export function referenciaVigente(e: Equipo, tipo: ReferenciaEquipo["tipo"], hoy = fechaLocalHoy()): { ref: ReferenciaEquipo | null; estado: EstadoVigencia } {
  const refs = e.referencias.filter((r) => r.tipo === tipo).sort((a, b) => (b.vigenteHasta || b.fecha).localeCompare(a.vigenteHasta || a.fecha));
  const ref = refs[0] ?? null;
  if (!ref) return { ref: null, estado: { vigente: false, motivo: "Sin registro" } };
  return { ref, estado: vigencia(ref.vigenteHasta, hoy) };
}

// ─────────────────────────────────────────
// Tanques
// ─────────────────────────────────────────
export type EstadoTanque = "disponible" | "en_uso" | "fuera_de_servicio";
export const NOMBRE_ESTADO_TANQUE: Record<EstadoTanque, string> = {
  disponible: "Disponible",
  en_uso: "En uso",
  fuera_de_servicio: "Fuera de servicio",
};

/** «Fuera de servicio» se marca a mano; si no, En uso con contenido y Disponible vacío. */
export function estadoTanque(t: Tanque, contenidoL: number): EstadoTanque {
  if (t.fueraDeServicio || !t.activo) return "fuera_de_servicio";
  return contenidoL > 1e-9 ? "en_uso" : "disponible";
}

// ─────────────────────────────────────────
// Validación de formularios
// ─────────────────────────────────────────
const normal = (s: string) => s.trim().toUpperCase();

export function erroresTanque(t: Tanque, todos: Tanque[]): string[] {
  const e: string[] = [];
  if (!t.codigo.trim()) e.push("Código");
  else if (todos.some((x) => x.id !== t.id && normal(x.codigo) === normal(t.codigo))) e.push(`Ya existe un tanque con el código «${t.codigo.trim()}»`);
  if (!t.ubicacion.trim()) e.push("Ubicación");
  for (const [txt, nombre] of [
    [t.capacidadNominalL, "Capacidad nominal"],
    [t.limiteRealL, "Límite real de trabajo"],
  ] as const) {
    if (txt.trim() && litros(txt) === null) e.push(`${nombre}: número positivo en L`);
  }
  if (t.capacidadNominalL.trim() && !t.capacidadNominalFuente.trim()) e.push("Fuente de la capacidad nominal");
  if (t.limiteRealL.trim() && !t.limiteRealFuente.trim()) e.push("Fuente del límite real (Anexo C)");
  return e;
}

export function erroresEquipo(x: Equipo, todos: Equipo[]): string[] {
  const e: string[] = [];
  if (!x.codigo.trim()) e.push("ID");
  else if (todos.some((y) => y.id !== x.id && normal(y.codigo) === normal(x.codigo))) e.push(`Ya existe un equipo con el ID «${x.codigo.trim()}»`);
  if (!x.ubicacion.trim()) e.push("Ubicación");
  x.referencias.forEach((r, i) => {
    if (!r.codigo.trim() || !r.fecha || !r.responsable.trim()) e.push(`Referencia ${i + 1}: código, fecha y responsable`);
    if (r.vigenteHasta && r.fecha && r.vigenteHasta < r.fecha) e.push(`Referencia ${i + 1}: «vigente hasta» es anterior a la fecha`);
  });
  return e;
}

export function erroresInstrumento(x: Instrumento, todos: Instrumento[]): string[] {
  const e: string[] = [];
  if (!x.codigo.trim()) e.push("ID");
  else if (todos.some((y) => y.id !== x.id && normal(y.codigo) === normal(x.codigo))) e.push(`Ya existe un instrumento con el ID «${x.codigo.trim()}»`);
  if (!x.ubicacion.trim()) e.push("Ubicación");
  if (x.verificadoHasta && !x.verificacionReferencia.trim()) e.push("Referencia de la verificación");
  return e;
}

export function erroresProducto(x: Producto, todos: Producto[]): string[] {
  const e: string[] = [];
  if (!x.nombre.trim()) e.push("Nombre");
  else if (todos.some((y) => y.id !== x.id && normal(y.nombre) === normal(x.nombre))) e.push(`Ya existe el producto «${x.nombre.trim()}»`);
  return e;
}

export function erroresCampania(x: Campania, todos: Campania[]): string[] {
  const e: string[] = [];
  if (!x.nombre.trim()) e.push("Nombre");
  else if (todos.some((y) => y.id !== x.id && normal(y.nombre) === normal(x.nombre))) e.push(`Ya existe la campaña «${x.nombre.trim()}»`);
  if (!x.inicio) e.push("Inicio");
  if (x.fin && x.inicio && x.fin < x.inicio) e.push("El fin es anterior al inicio");
  return e;
}
