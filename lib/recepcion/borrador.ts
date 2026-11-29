// ============================================================
// Borrador del asistente: creación y autosalvado en localStorage
// (permite recuperar el registro si se recarga la página en el celular)
// ============================================================
import { anioLima, fechaLima, horaLima } from "@/lib/fecha";
import { borrarBorradorSync, guardarBorradorSync } from "@/lib/sync/borradores";
import { LECTURAS_POR_RONDA, VARIEDAD_POR_DEFECTO } from "@/lib/config/recepcion";
import { PARAMETROS_VISUALES } from "@/lib/config/recepcion-textos";
import {
  BORRADOR_ESQUEMA,
  type BorradorLote,
  type ClaveParametroVisual,
  type ParamVisualBorrador,
} from "./tipos";

const CLAVE_BORRADOR = "wine_qc_borrador";

/** Borrador de la edición de un lote guardado (se puede reanudar). */
export function claveEdicion(loteId: string): string {
  return `wine_qc_edicion_${loteId}`;
}

/** Fecha AAAA-MM-DD en la hora de la bodega (America/Lima), no en UTC ni en la zona del teléfono. */
export function fechaLocalHoy(d = new Date()): string {
  return fechaLima(d);
}

/** Hora HH:MM en la hora de la bodega (America/Lima). */
export function horaLocalAhora(d = new Date()): string {
  return horaLima(d);
}

export function generarCodigoLote(d = new Date()): string {
  const sufijo = String(d.getTime()).slice(-4);
  return `LOT-${anioLima(d)}-${sufijo}`;
}

/** Id único (UUID v4), generado en el dispositivo: un reintento no crea un duplicado. */
export { nuevoId } from "@/lib/sync/cola";

function parametrosVacios(): Record<ClaveParametroVisual, ParamVisualBorrador> {
  const vacio = (): ParamVisualBorrador => ({ observado: null, fotoIds: [], comentario: "" });
  return Object.fromEntries(PARAMETROS_VISUALES.map((p) => [p.clave, vacio()])) as Record<
    ClaveParametroVisual,
    ParamVisualBorrador
  >;
}

function rondasVacias(lecturas: number): string[][] {
  return [0, 1].map(() => Array.from({ length: lecturas }, () => ""));
}

/** Ajusta las rondas guardadas a 2 rondas × `lecturas` campos. */
function normalizarRondas(guardadas: unknown, lecturas: number): string[][] {
  const base = rondasVacias(lecturas);
  if (!Array.isArray(guardadas)) return base;
  return base.map((ronda, r) => ronda.map((_, i) => (typeof guardadas[r]?.[i] === "string" ? guardadas[r][i] : "")));
}

/** Ids de todas las fotos referenciadas por el borrador. */
export function fotosDelBorrador(b: BorradorLote): string[] {
  return [
    ...b.carga.observaciones.flatMap((o) => o.fotoIds ?? []),
    ...Object.values(b.cajas.parametros).flatMap((p) => p.fotoIds),
  ];
}

export function crearBorradorVacio(): BorradorLote {
  const ahora = new Date();
  return {
    esquema: BORRADOR_ESQUEMA,
    paso: 1,
    checks: {},
    identificacion: {
      proveedor: "",
      origen: "",
      fecha: fechaLocalHoy(ahora),
      hora: horaLocalAhora(ahora),
      variedad: VARIEDAD_POR_DEFECTO,
      numJabas: "",
      codigoLote: generarCodigoLote(ahora),
    },
    carga: { hayObservaciones: null, observaciones: [] },
    pesado: { usoFuncionTara: false, jabas: [] },
    muestreo: { filas: [], pesoBolsaG: "" },
    cajas: { parametros: parametrosVacios(), decisionEnologia: "", materiaExtranaKg: "", uvaDaniadaKg: "" },
    brix: { rondas: rondasVacias(LECTURAS_POR_RONDA.brix) },
    ph: { rondas: rondasVacias(LECTURAS_POR_RONDA.ph) },
    acidez: { pendiente: false, metodo: "", puntoFinal: "", valor: "", confirmado: null },
    decision: { estado: null, nombre: "", rol: "", destino: "", motivo: "" },
  };
}

/** Devuelve el borrador guardado, o null si no hay uno válido. */
export function cargarBorrador(clave: string = CLAVE_BORRADOR): BorradorLote | null {
  try {
    const raw = localStorage.getItem(clave);
    if (!raw) return null;
    const guardado = JSON.parse(raw) as Partial<BorradorLote>;
    if (guardado.esquema !== BORRADOR_ESQUEMA) return null;
    const vacio = crearBorradorVacio();
    // Fusión por sección: las secciones nuevas toman su valor por defecto.
    return {
      ...vacio,
      ...guardado,
      checks: { ...guardado.checks },
      identificacion: { ...vacio.identificacion, ...guardado.identificacion },
      carga: {
        ...vacio.carga,
        ...guardado.carga,
        // Borradores anteriores a las fotos de carga no tienen `fotoIds`.
        observaciones: (guardado.carga?.observaciones ?? []).map((o) => ({ ...o, fotoIds: o.fotoIds ?? [] })),
      },
      pesado: { ...vacio.pesado, ...guardado.pesado },
      muestreo: { ...vacio.muestreo, ...guardado.muestreo },
      cajas: {
        ...vacio.cajas,
        ...guardado.cajas,
        parametros: Object.fromEntries(
          PARAMETROS_VISUALES.map((p) => [
            p.clave,
            { ...vacio.cajas.parametros[p.clave], ...guardado.cajas?.parametros?.[p.clave] },
          ]),
        ) as BorradorLote["cajas"]["parametros"],
      },
      brix: { rondas: normalizarRondas(guardado.brix?.rondas, LECTURAS_POR_RONDA.brix) },
      ph: {
        ...vacio.ph,
        ...guardado.ph,
        rondas: normalizarRondas(guardado.ph?.rondas, LECTURAS_POR_RONDA.ph),
      },
      acidez: { ...vacio.acidez, ...guardado.acidez },
      decision: { ...vacio.decision, ...guardado.decision },
      ...(guardado.edicion
        ? { edicion: Object.assign({ por: "", rol: "", motivo: "", trituracionInformada: false }, guardado.edicion) }
        : {}),
    };
  } catch {
    return null;
  }
}

/** Guarda el borrador en el dispositivo y lo sincroniza con la cuenta. */
export function guardarBorrador(b: BorradorLote, clave: string = CLAVE_BORRADOR): void {
  // Sin espacio o almacenamiento bloqueado: el asistente sigue funcionando en memoria.
  guardarBorradorSync(clave, b);
}

export function borrarBorrador(clave: string = CLAVE_BORRADOR): void {
  borrarBorradorSync(clave);
}
