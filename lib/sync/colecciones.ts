// ============================================================
// Colecciones sincronizadas: clave local (réplica), tabla de la
// base de datos y ubicación de las firmas dentro de cada registro.
// ============================================================
import type { TipoFirma } from "@/lib/config/permisos";

export const COLECCIONES = ["lotes", "trituraciones", "gapsVersiones", "comprobaciones"] as const;
export type Coleccion = (typeof COLECCIONES)[number];

export function esColeccion(x: unknown): x is Coleccion {
  return typeof x === "string" && (COLECCIONES as readonly string[]).includes(x);
}

/** Clave de localStorage de la réplica (las mismas de antes). */
export const CLAVE_LOCAL: Record<Coleccion, string> = {
  lotes: "wine_qc_lotes",
  trituraciones: "wine_qc_trituraciones",
  gapsVersiones: "wine_qc_gaps_versiones",
  comprobaciones: "wine_qc_comprobaciones_gap",
};
export const CLAVE_ELIMINACIONES = "wine_qc_eliminaciones";

export const TABLA: Record<Coleccion, string> = {
  lotes: "lotes",
  trituraciones: "trituraciones",
  gapsVersiones: "gaps_versiones",
  comprobaciones: "comprobaciones_gap",
};

export const NOMBRE_COLECCION: Record<Coleccion, string> = {
  lotes: "Lote de Recepción",
  trituraciones: "Registro de Trituración",
  gapsVersiones: "Versión de la tabla de gaps",
  comprobaciones: "Comprobación del Registro D",
};

/**
 * Dónde está cada firma. `ruta`: segmentos separados por punto; `*` = cualquier
 * elemento de una lista o clave de un objeto. `claves` indica qué campos del
 * objeto son el nombre, el rol y el usuario (por defecto nombre / rol / usuarioId).
 */
export interface UbicacionFirma {
  ruta: string;
  tipo: TipoFirma | "copia";
  /** `fecha: ""` = el objeto no tiene fecha de firma propia. */
  claves?: { nombre: string; rol: string; id: string; fecha?: string };
}

const POR = { nombre: "por", rol: "rol", id: "usuarioId" };

export const FIRMAS_DE: Record<Coleccion, UbicacionFirma[]> = {
  lotes: [
    { ruta: "disposicion", tipo: "recepcionAutorizado" },
    { ruta: "enologia", tipo: "recepcionEnologia" },
    { ruta: "", tipo: "recepcionResponsable", claves: { nombre: "responsable", rol: "responsableRol", id: "responsableUsuarioId", fecha: "" } },
    { ruta: "historial.*", tipo: "registradoPor", claves: POR },
    { ruta: "bitacora.*", tipo: "editadoPor", claves: POR },
    { ruta: "retenidoPorEdicion", tipo: "editadoPor", claves: POR },
  ],
  trituraciones: [
    { ruta: "recepcion.recibe", tipo: "tritRecibe" },
    { ruta: "recepcion.entregadoPor", tipo: "tritEntregadoPor" },
    { ruta: "despalillado.incidencias.*.firmaMantenimiento", tipo: "tritIncidencia" },
    { ruta: "salida.controles.*.verificaProduccion", tipo: "tritVerificaSalida" },
    { ruta: "tandas.*.proceso.*.gap.mantenimiento", tipo: "tritGap" },
    { ruta: "tandas.*.proceso.*.gap.tablaAprobacion", tipo: "copia" },
    { ruta: "tandas.*.proceso.*.retenciones.*.ajusteGap.mantenimiento", tipo: "tritAjusteGap" },
    { ruta: "tandas.*.proceso.*.retenciones.*.conformidadProduccion", tipo: "tritConformidad" },
    { ruta: "tandas.*.proceso.*.retenciones.*.disposicion.firma", tipo: "tritDisposicionRetenido" },
    { ruta: "entrega.disposicionPorciones.firma", tipo: "tritDisposicionPorciones" },
    { ruta: "entrega.limpieza.responsable", tipo: "tritLimpieza" },
    { ruta: "entrega.cierre", tipo: "tritCierre" },
    { ruta: "bitacora.*", tipo: "editadoPor", claves: POR },
  ],
  gapsVersiones: [
    { ruta: "aprobacion", tipo: "gapsAprobacion" },
    { ruta: "responsableFirma", tipo: "gapsResponsable" },
  ],
  comprobaciones: [{ ruta: "gapInicial.mantenimiento", tipo: "comprobacionMantenimiento" }],
};

/** Listas que solo pueden crecer (no se editan ni se borran entradas). */
export const SOLO_CRECEN: Record<Coleccion, string[]> = {
  lotes: ["bitacora", "historial"],
  trituraciones: ["bitacora"],
  gapsVersiones: [],
  comprobaciones: [],
};
