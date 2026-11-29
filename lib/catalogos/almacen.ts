// ============================================================
// Almacén de los catálogos (navegador). Modificar un elemento ya
// guardado exige motivo y deja la bitácora (anterior / nuevo, quién
// y cuándo). Nada se borra: se desactiva.
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import type { Rol } from "@/lib/config/roles";
import { erroresCampania, erroresEquipo, erroresInstrumento, erroresProducto, erroresTanque } from "./reglas";
import {
  NOMBRE_TIPO_EQUIPO,
  NOMBRE_TIPO_INSTRUMENTO,
  NOMBRE_TIPO_REFERENCIA,
  NOMBRE_TIPO_TANQUE,
  type Catalogo,
  type CambioCatalogo,
  type ElementoDe,
} from "./tipos";

export const CLAVE_CATALOGO: Record<Catalogo, string> = {
  tanques: "wine_qc_tanques",
  equipos: "wine_qc_equipos",
  instrumentos: "wine_qc_instrumentos",
  productos: "wine_qc_productos",
  campanias: "wine_qc_campanias",
};

export const NOMBRE_CATALOGO: Record<Catalogo, string> = {
  tanques: "Tanques",
  equipos: "Equipos",
  instrumentos: "Instrumentos",
  productos: "Productos",
  campanias: "Campañas",
};

function normalizar<C extends Catalogo>(c: C, x: ElementoDe[C]): ElementoDe[C] {
  const base = { activo: x.activo !== false, bitacora: Array.isArray(x.bitacora) ? x.bitacora : [] };
  if (c === "equipos") {
    const e = x as ElementoDe["equipos"];
    return { ...e, ...base, referencias: e.referencias ?? [], adjuntos: e.adjuntos ?? [] } as ElementoDe[C];
  }
  if (c === "instrumentos") {
    const i = x as ElementoDe["instrumentos"];
    return { ...i, ...base, adjuntos: i.adjuntos ?? [] } as ElementoDe[C];
  }
  return { ...x, ...base };
}

export function getCatalogo<C extends Catalogo>(c: C): ElementoDe[C][] {
  return leerList(c);
}

function leerList<C extends Catalogo>(c: C): ElementoDe[C][] {
  return (leerLista(CLAVE_CATALOGO[c], tieneId) as ElementoDe[C][]).map((x) => normalizar(c, x));
}

export function getElemento<C extends Catalogo>(c: C, id: string): ElementoDe[C] | null {
  return getCatalogo(c).find((x) => x.id === id) ?? null;
}

export function erroresElemento<C extends Catalogo>(c: C, x: ElementoDe[C], todos: ElementoDe[C][] = getCatalogo(c)): string[] {
  switch (c) {
    case "tanques":
      return erroresTanque(x as ElementoDe["tanques"], todos as ElementoDe["tanques"][]);
    case "equipos":
      return erroresEquipo(x as ElementoDe["equipos"], todos as ElementoDe["equipos"][]);
    case "instrumentos":
      return erroresInstrumento(x as ElementoDe["instrumentos"], todos as ElementoDe["instrumentos"][]);
    case "productos":
      return erroresProducto(x as ElementoDe["productos"], todos as ElementoDe["productos"][]);
    default:
      return erroresCampania(x as ElementoDe["campanias"], todos as ElementoDe["campanias"][]);
  }
}

// ─────────────────────────────────────────
// Diferencias para la bitácora
// ─────────────────────────────────────────
const ETIQUETAS: Record<string, string> = {
  codigo: "Código / ID",
  tipo: "Tipo",
  ubicacion: "Ubicación",
  capacidadNominalL: "Capacidad nominal (L)",
  capacidadNominalFuente: "Fuente de la capacidad nominal",
  limiteRealL: "Límite real de trabajo (L)",
  limiteRealFuente: "Fuente del límite real",
  fueraDeServicio: "Fuera de servicio",
  observaciones: "Observaciones",
  marca: "Marca",
  modelo: "Modelo",
  ficha: "Ficha",
  capacidad: "Capacidad",
  entrada: "Entrada",
  salida: "Salida",
  medio: "Medio de carga o separación",
  duracion: "Duración",
  fuente: "Fuente",
  referencias: "Referencias",
  adjuntos: "Adjuntos",
  verificacionReferencia: "Referencia de verificación",
  verificadoHasta: "Verificación vigente hasta",
  responsable: "Responsable",
  nombre: "Nombre",
  variedad: "Variedad",
  descripcion: "Descripción",
  inicio: "Inicio",
  fin: "Fin",
  activo: "Activo",
};
const IGNORAR = new Set(["id", "bitacora", "creadoEn", "updatedAt", "demo"]);

function texto(campo: string, v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (campo === "tipo" && typeof v === "string") {
    return (NOMBRE_TIPO_TANQUE as Record<string, string>)[v] ?? (NOMBRE_TIPO_EQUIPO as Record<string, string>)[v] ?? (NOMBRE_TIPO_INSTRUMENTO as Record<string, string>)[v] ?? v;
  }
  if (campo === "referencias" && Array.isArray(v)) {
    return v.map((r) => `${NOMBRE_TIPO_REFERENCIA[r.tipo as keyof typeof NOMBRE_TIPO_REFERENCIA] ?? r.tipo} ${r.codigo} (hasta ${r.vigenteHasta || "—"})`).join("; ") || "—";
  }
  if (campo === "adjuntos" && Array.isArray(v)) return v.map((a) => a.nombre).join(", ") || "—";
  return String(v);
}

export function diferencias(antes: object, despues: object): Omit<CambioCatalogo, "por" | "rol" | "usuarioId" | "motivo" | "fecha">[] {
  const a = antes as Record<string, unknown>;
  const d = despues as Record<string, unknown>;
  const out: Omit<CambioCatalogo, "por" | "rol" | "usuarioId" | "motivo" | "fecha">[] = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (IGNORAR.has(k)) continue;
    const va = texto(k, a[k]);
    const vd = texto(k, d[k]);
    if (va !== vd) out.push({ campo: ETIQUETAS[k] ?? k, anterior: va, nuevo: vd });
  }
  return out;
}

export interface FirmaCatalogo {
  nombre: string;
  rol: Rol;
  usuarioId?: string;
}

/**
 * Crea o modifica un elemento. Si ya existía y cambió algo, exige motivo y
 * agrega cada cambio a su bitácora.
 */
export function guardarElemento<C extends Catalogo>(c: C, x: ElementoDe[C], firma: FirmaCatalogo, motivo: string, ahora: string): Resultado & { elemento?: ElementoDe[C] } {
  const todos = getCatalogo(c);
  const errores = erroresElemento(c, x, todos);
  if (errores.length) return { ok: false, error: errores[0] };
  const anterior = todos.find((y) => y.id === x.id);
  let final: ElementoDe[C];
  if (anterior) {
    const cambios = diferencias(anterior, x);
    if (cambios.length === 0) return { ok: true, elemento: anterior };
    if (!motivo.trim()) return { ok: false, error: "Indique el motivo del cambio" };
    final = {
      ...x,
      creadoEn: anterior.creadoEn,
      updatedAt: ahora,
      bitacora: [
        ...anterior.bitacora,
        ...cambios.map((ch) => ({ ...ch, por: firma.nombre, rol: firma.rol, ...(firma.usuarioId ? { usuarioId: firma.usuarioId } : {}), motivo: motivo.trim(), fecha: ahora })),
      ],
    };
  } else {
    final = { ...x, creadoEn: x.creadoEn || ahora, updatedAt: ahora, bitacora: [] };
  }
  const lista = anterior ? todos.map((y) => (y.id === x.id ? final : y)) : [...todos, final];
  const r = escribirLista(CLAVE_CATALOGO[c], lista);
  return r.ok ? { ok: true, elemento: final } : r;
}

/** Sustituye todo un catálogo (respaldo o datos de demostración). */
export function reemplazarCatalogo<C extends Catalogo>(c: C, lista: ElementoDe[C][]): Resultado {
  return escribirLista(CLAVE_CATALOGO[c], lista);
}
