// ============================================================
// Seguimiento SPC de Maceración (sub-fase 2d): cartas I-MR de la
// duración real (min) y del metanol (mg/L, solo validados), a partir
// de la misma tabla del CSV de fichas y de históricos importados.
// Reglas de la guía (actividad 22, 7.2 y Anexo D):
//  · una observación por lote, por orden de inicio;
//  · el MR solo entre dos lotes válidos consecutivos (no atraviesa
//    faltantes ni excluidos); la primera fila no tiene MR;
//  · I: media ± 2,66·MR medio; MR: LC = MR medio, LIC = 0, LSC = 3,267·MR medio;
//  · sin límites concluyentes con un dato, sin MR o con MR medio cero;
//  · no se inventan ni rellenan datos; los límites guardados quedan
//    fijos hasta que Calidad recalcule con motivo (se conservan versiones).
// Funciones puras + almacén en el navegador.
// ============================================================
import { escribirLista, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { leerCSV, type ColumnaCSV } from "@/lib/operacion/csv";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { nuevoId } from "@/lib/recepcion/borrador";
import { formatear, parseNumero } from "@/lib/recepcion/validacion";
import { evaluacionDesactualizada } from "./enmiendas";
import { ultimoMetanol } from "./metanol";
import type { Maceracion } from "./tipos";

export const MARCA_DEMO_SPC = "DEMO — valores ficticios";
export const NOTA_LIMITES = "Límites preliminares: no equivalen a las especificaciones de producción.";
export const MINIMO_PRELIMINAR = 10;

export type SerieSPC = "duracion" | "metanol";
export const NOMBRE_SERIE: Record<SerieSPC, string> = { duracion: "Duración real (min)", metanol: "Metanol (mg/L)" };
export const UNIDAD_SERIE: Record<SerieSPC, string> = { duracion: "min", metanol: "mg/L" };

/** Una fila por lote (ficha de la app o histórico importado). */
export interface FilaSPC {
  /** «app:<id>» o «imp:<id>» */
  clave: string;
  origen: "app" | "importado";
  codigo: string;
  lote: string;
  campania: string;
  producto: string;
  /** «PM-001 v1» (vacío si no se sabe) */
  perfil: string;
  /** AAAA-MM-DDTHH:MM (o solo AAAA-MM-DD en históricos) */
  inicio: string;
  duracionMin: number | null;
  /** Motivo automático para la serie de duración (null = válida si hay valor). */
  motivoDuracion: string | null;
  /** Solo resultados validados. */
  metanolMgL: number | null;
  motivoMetanol: string | null;
  demo: boolean;
}

export const textoPerfil = (codigo: string, version: string | number | null | undefined) => (codigo ? `${codigo}${version !== null && version !== undefined && String(version) !== "" ? ` v${version}` : ""}` : "");

/** Filas de las fichas de la app: solo las que tienen fin físico (las canceladas y en curso no son lotes de la serie). */
export function filasDeFichas(fichas: Maceracion[], nombre: (c: "campanias" | "productos", id: string) => string = () => ""): FilaSPC[] {
  return fichas
    .filter((m) => m.estado !== "cancelada" && !!m.separacion.registro)
    .map((m) => {
      const dur = m.separacion.duracionMin;
      const met = ultimoMetanol(m);
      const metVal = met && met.estado === "validado" && met.resultadoMgL.trim() ? parseNumero(met.resultadoMgL) : null;
      return {
        clave: `app:${m.id}`,
        origen: "app" as const,
        codigo: m.codigo,
        lote: m.identificacion.codigoLote,
        campania: m.identificacion.campaniaId ? nombre("campanias", m.identificacion.campaniaId) : "",
        producto: m.identificacion.productoId ? nombre("productos", m.identificacion.productoId) : "",
        perfil: textoPerfil(m.parametros.perfil?.codigo ?? "", m.parametros.perfil?.version),
        inicio: m.inicio.primerContacto,
        duracionMin: dur,
        motivoDuracion: dur === null ? "Duración no acreditada" : evaluacionDesactualizada(m) ? "Evaluación desactualizada: correcciones posteriores" : null,
        metanolMgL: metVal,
        motivoMetanol: metVal !== null ? null : !met ? "Metanol pendiente: sin muestra" : met.estado === "observado" ? "Metanol observado (no validado)" : "Metanol sin resultado validado",
        demo: !!m.demo,
      };
    });
}

// ─────────────────────────────────────────
// Históricos importados
// ─────────────────────────────────────────
export interface HistoricoSPC {
  id: string;
  importacionId: string;
  linea: number;
  codigo: string;
  lote: string;
  campania: string;
  producto: string;
  perfil: string;
  inicio: string;
  duracionMin: number | null;
  desactualizada: boolean;
  /** Solo resultados validados entran en la serie. */
  metanolMgL: number | null;
  /** Valor del CSV sin estado «Validado» (o sin columna de estado): se guarda, pero queda fuera de la serie. */
  metanolNoValidado?: { mgL: number; motivo: string };
  demo: boolean;
}

export interface ImportacionSPC {
  id: string;
  archivo: string;
  filas: number;
  por: FirmaHecho;
  fecha: string;
  demo?: boolean;
  quitada?: { motivo: string; por: FirmaHecho; fecha: string };
}

export function filasDeHistoricos(h: HistoricoSPC[], importaciones: ImportacionSPC[]): FilaSPC[] {
  const activas = new Set(importaciones.filter((i) => !i.quitada).map((i) => i.id));
  return h
    .filter((x) => activas.has(x.importacionId))
    .map((x) => ({
      clave: `imp:${x.id}`,
      origen: "importado" as const,
      codigo: x.codigo,
      lote: x.lote,
      campania: x.campania,
      producto: x.producto,
      perfil: x.perfil,
      inicio: x.inicio,
      duracionMin: x.duracionMin,
      motivoDuracion: x.duracionMin === null ? "Sin duración en el histórico (no se inventa)" : x.desactualizada ? "Evaluación desactualizada: correcciones posteriores" : null,
      metanolMgL: x.metanolMgL,
      motivoMetanol: x.metanolMgL !== null ? null : x.metanolNoValidado ? `Metanol no validado (${x.metanolNoValidado.motivo})` : "Sin metanol validado en el histórico",
      demo: x.demo,
    }));
}

// ─────────────────────────────────────────
// Filtros
// ─────────────────────────────────────────
export interface FiltrosSPC {
  /** "" = todas */
  campania: string;
  producto: string;
  perfil: string;
}
export const TODOS = "";

export const claveFiltros = (serie: SerieSPC, f: FiltrosSPC) => `${serie}|${f.campania}|${f.producto}|${f.perfil}`;

export function filtrar(filas: FilaSPC[], f: FiltrosSPC): FilaSPC[] {
  return filas.filter((x) => (!f.campania || x.campania === f.campania) && (!f.producto || x.producto === f.producto) && (!f.perfil || x.perfil === f.perfil));
}

/** Opciones de cada filtro (las que aparecen en los datos). */
export function opcionesFiltros(filas: FilaSPC[]): { campanias: string[]; productos: string[]; perfiles: string[] } {
  const u = (k: "campania" | "producto" | "perfil") => [...new Set(filas.map((x) => x[k]).filter(Boolean))].sort();
  return { campanias: u("campania"), productos: u("producto"), perfiles: u("perfil") };
}

/** Filtro inicial: perfil y versión de la ficha más reciente; campaña y producto, todos. */
export function filtroInicial(filas: FilaSPC[]): FiltrosSPC {
  const reciente = ordenar(filas.filter((x) => x.perfil)).pop();
  return { campania: TODOS, producto: TODOS, perfil: reciente?.perfil ?? TODOS };
}

/** Aviso si se mezclan versiones de un mismo perfil (o perfiles distintos). */
export function avisoMezcla(filas: FilaSPC[]): string | null {
  const p = [...new Set(filas.map((x) => x.perfil || "sin perfil"))];
  return p.length > 1 ? `Se mezclan perfiles o versiones (${p.join(", ")}): los lotes pueden no ser comparables.` : null;
}

export function ordenar(filas: FilaSPC[]): FilaSPC[] {
  return [...filas].sort((a, b) => a.inicio.localeCompare(b.inicio) || a.codigo.localeCompare(b.codigo) || a.clave.localeCompare(b.clave));
}

// ─────────────────────────────────────────
// Cálculo I-MR
// ─────────────────────────────────────────
export interface ExclusionSPC {
  id: string;
  clave: string;
  serie: SerieSPC;
  codigo: string;
  motivo: string;
  por: FirmaHecho;
  fecha: string;
  anulada?: { motivo: string; por: FirmaHecho; fecha: string };
  demo?: boolean;
}

export interface PuntoSPC {
  fila: FilaSPC;
  /** Valor de la serie (null = faltante). */
  x: number | null;
  incluido: boolean;
  /** Motivo de exclusión (automático o manual). */
  motivo: string | null;
  /** Rango móvil con el anterior (null si no hay anterior válido consecutivo). */
  mr: number | null;
}

/** Puntos ordenados por inicio, con exclusiones y MR que no atraviesa faltantes. */
export function puntosSerie(filas: FilaSPC[], serie: SerieSPC, exclusiones: ExclusionSPC[] = []): PuntoSPC[] {
  const manual = new Map(exclusiones.filter((e) => e.serie === serie && !e.anulada).map((e) => [e.clave, e.motivo]));
  const r: PuntoSPC[] = [];
  for (const fila of ordenar(filas)) {
    const x = serie === "duracion" ? fila.duracionMin : fila.metanolMgL;
    const auto = serie === "duracion" ? fila.motivoDuracion : fila.motivoMetanol;
    const motivo = x === null ? auto ?? "Sin dato" : auto ?? (manual.has(fila.clave) ? `Excluido por Calidad: ${manual.get(fila.clave)}` : null);
    const incluido = x !== null && motivo === null;
    const prev = r[r.length - 1];
    const mr = incluido && prev && prev.incluido && prev.x !== null ? Math.abs(x! - prev.x) : null;
    r.push({ fila, x, incluido, motivo, mr });
  }
  return r;
}

export interface Limites {
  n: number;
  media: number;
  nMR: number;
  mrMedio: number;
  I: { lc: number; lsc: number; lic: number };
  MR: { lc: number; lsc: number; lic: number };
}

const red = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d;

/** Límites calculados de los puntos incluidos, o el motivo por el que no son concluyentes. */
export function calcularLimites(puntos: PuntoSPC[]): { limites: Limites | null; motivo: string | null; n: number; nMR: number } {
  const xs = puntos.filter((p) => p.incluido).map((p) => p.x!);
  const mrs = puntos.filter((p) => p.mr !== null).map((p) => p.mr!);
  const n = xs.length;
  const nMR = mrs.length;
  if (n < 2) return { limites: null, motivo: n === 0 ? "Sin datos válidos" : "Un solo dato válido: sin límites concluyentes", n, nMR };
  if (nMR === 0) return { limites: null, motivo: "Sin rangos móviles (los datos válidos no son consecutivos): sin límites concluyentes", n, nMR };
  const media = xs.reduce((a, b) => a + b, 0) / n;
  const mrMedio = mrs.reduce((a, b) => a + b, 0) / nMR;
  if (mrMedio === 0) return { limites: null, motivo: "MR medio cero: sin límites concluyentes", n, nMR };
  return {
    limites: {
      n,
      media: red(media),
      nMR,
      mrMedio: red(mrMedio),
      I: { lc: red(media), lsc: red(media + 2.66 * mrMedio), lic: red(media - 2.66 * mrMedio) },
      MR: { lc: red(mrMedio), lsc: red(3.267 * mrMedio), lic: 0 },
    },
    motivo: null,
    n,
    nMR,
  };
}

export interface SenalDetectada {
  clave: string;
  codigo: string;
  carta: "I" | "MR";
  valor: number;
  limite: "LSC" | "LIC";
}

/** Regla 1: punto fuera de LSC o LIC (cartas I y MR) frente a los límites indicados. */
export function senales(puntos: PuntoSPC[], l: Pick<Limites, "I" | "MR"> | null): SenalDetectada[] {
  if (!l) return [];
  const r: SenalDetectada[] = [];
  for (const p of puntos) {
    if (!p.incluido) continue;
    if (p.x! > l.I.lsc) r.push({ clave: p.fila.clave, codigo: p.fila.codigo, carta: "I", valor: p.x!, limite: "LSC" });
    else if (p.x! < l.I.lic) r.push({ clave: p.fila.clave, codigo: p.fila.codigo, carta: "I", valor: p.x!, limite: "LIC" });
    if (p.mr !== null && p.mr > l.MR.lsc) r.push({ clave: p.fila.clave, codigo: p.fila.codigo, carta: "MR", valor: p.mr, limite: "LSC" });
  }
  return r;
}

// ─────────────────────────────────────────
// Versiones del cálculo (límites fijos)
// ─────────────────────────────────────────
export interface VersionSPC {
  id: string;
  /** serie|campaña|producto|perfil */
  clave: string;
  numero: number;
  serie: SerieSPC;
  filtros: FiltrosSPC;
  limites: Limites;
  incluidos: { clave: string; codigo: string; x: number }[];
  excluidos: { clave: string; codigo: string; motivo: string }[];
  /** Obligatorio al recalcular (ya había una versión). */
  motivo: string;
  /** Al recalcular: decisión sobre cada lote que es señal frente a la versión anterior. */
  senalesRevisadas?: RevisionSenal[];
  por: FirmaHecho;
  fecha: string;
  demo: boolean;
}

/** Lote que es señal frente a los límites vigentes y entraría en el recálculo. */
export interface SenalARevisar {
  clave: string;
  codigo: string;
  /** p. ej. «I 455,0 > LSC 396,0 · MR 83,0 > LSC 37,8» */
  detalle: string;
}

/** excluir = causa asignable (sale del cálculo); mantener = queda con justificación escrita. */
export interface RevisionSenal extends SenalARevisar {
  decision: "excluir" | "mantener";
  texto: string;
}

export const textoAvisoSenales = (n: number) => (n === 1 ? "Esta versión incluye 1 señal; ensancha los límites" : `Esta versión incluye ${n} señales; ensanchan los límites`);

/** Lotes incluidos que son señal frente a la versión vigente (uno por lote, con sus cartas). */
export function senalesARevisar(puntos: PuntoSPC[], vigente: VersionSPC | null): SenalARevisar[] {
  if (!vigente) return [];
  const l = vigente.limites;
  const r = new Map<string, SenalARevisar>();
  for (const s of senales(puntos, l)) {
    const lim = s.carta === "I" ? (s.limite === "LSC" ? l.I.lsc : l.I.lic) : l.MR.lsc;
    const t = `${s.carta} ${formatear(s.valor, 1, 1)} ${s.limite === "LSC" ? ">" : "<"} ${s.limite} ${formatear(lim, 1, 1)}`;
    const a = r.get(s.clave);
    r.set(s.clave, a ? { ...a, detalle: `${a.detalle} · ${t}` } : { clave: s.clave, codigo: s.codigo, detalle: t });
  }
  return [...r.values()];
}

/** Marca puntos como excluidos y recalcula el MR (no atraviesa los excluidos). */
function conExclusiones(puntos: PuntoSPC[], motivos: Map<string, string>): PuntoSPC[] {
  const r: PuntoSPC[] = [];
  for (const p of puntos) {
    const fuera = p.incluido && motivos.has(p.fila.clave);
    const incluido = p.incluido && !fuera;
    const prev = r[r.length - 1];
    const mr = incluido && prev && prev.incluido && prev.x !== null ? Math.abs(p.x! - prev.x) : null;
    r.push({ ...p, incluido, motivo: fuera ? `Excluido por Calidad: ${motivos.get(p.fila.clave)}` : p.motivo, mr });
  }
  return r;
}

const motivoCausaAsignable = (texto: string) => `Causa asignable: ${texto.trim()}`;

export function versionVigente(versiones: VersionSPC[], clave: string): VersionSPC | null {
  return versiones.filter((v) => v.clave === clave).sort((a, b) => a.numero - b.numero).pop() ?? null;
}

/** «Calcular seguimiento»: guarda una versión nueva (las anteriores se conservan). */
export function calcularSeguimiento(
  serie: SerieSPC,
  filtros: FiltrosSPC,
  puntosActuales: PuntoSPC[],
  versiones: VersionSPC[],
  motivo: string,
  por: FirmaHecho,
  ahoraISO: string,
  revision: Pick<RevisionSenal, "clave" | "decision" | "texto">[] = [],
): VersionSPC {
  const clave = claveFiltros(serie, filtros);
  const vigente = versionVigente(versiones, clave);
  if (vigente && !motivo.trim()) throw new Error("Para recalcular límites ya guardados, indique el motivo");
  // No recalcular para ocultar señales: cada lote que es señal se excluye con causa asignable o se mantiene con justificación.
  const pendientes = senalesARevisar(puntosActuales, vigente);
  const revisadas: RevisionSenal[] = [];
  for (const s of pendientes) {
    const r = revision.find((x) => x.clave === s.clave);
    if (!r || !r.texto.trim()) throw new Error(`${textoAvisoSenales(pendientes.length)}: decida ${s.codigo} (excluir con causa asignable o mantener con justificación)`);
    revisadas.push({ ...s, decision: r.decision, texto: r.texto.trim() });
  }
  const puntos = conExclusiones(puntosActuales, new Map(revisadas.filter((r) => r.decision === "excluir").map((r) => [r.clave, motivoCausaAsignable(r.texto)])));
  const c = calcularLimites(puntos);
  if (!c.limites) throw new Error(c.motivo ?? "Sin límites concluyentes");
  return {
    id: nuevoId(),
    clave,
    numero: (vigente?.numero ?? 0) + 1,
    serie,
    filtros: { ...filtros },
    limites: c.limites,
    incluidos: puntos.filter((p) => p.incluido).map((p) => ({ clave: p.fila.clave, codigo: p.fila.codigo, x: p.x! })),
    excluidos: puntos.filter((p) => !p.incluido).map((p) => ({ clave: p.fila.clave, codigo: p.fila.codigo, motivo: p.motivo ?? "" })),
    motivo: motivo.trim(),
    ...(revisadas.length ? { senalesRevisadas: revisadas } : {}),
    por,
    fecha: ahoraISO,
    demo: puntos.some((p) => p.incluido && p.fila.demo),
  };
}

/** Exclusiones a guardar junto con la versión (señales excluidas por causa asignable). */
export function exclusionesDeVersion(v: VersionSPC, puntos: PuntoSPC[], por: FirmaHecho, ahoraISO: string): ExclusionSPC[] {
  return (v.senalesRevisadas ?? [])
    .filter((r) => r.decision === "excluir")
    .map((r) => puntos.find((p) => p.fila.clave === r.clave && p.incluido))
    .filter((p): p is PuntoSPC => !!p)
    .map((p) => excluir(p, v.serie, motivoCausaAsignable(v.senalesRevisadas!.find((r) => r.clave === p.fila.clave)!.texto), por, ahoraISO));
}

/** Puntos posteriores a una versión: los que no estaban en su base de cálculo. */
export function esPosterior(v: VersionSPC | null, p: PuntoSPC): boolean {
  return !!v && !v.incluidos.some((i) => i.clave === p.fila.clave) && !v.excluidos.some((e) => e.clave === p.fila.clave);
}

// ─────────────────────────────────────────
// Señales registradas
// ─────────────────────────────────────────
export interface SenalSPC {
  id: string;
  serie: SerieSPC;
  clave: string;
  codigo: string;
  carta: "I" | "MR";
  valor: number | null;
  limite: "LSC" | "LIC" | "";
  versionId: string;
  investigacion: string;
  accion: string;
  responsable: string;
  verificacion: string;
  estado: "abierta" | "cerrada";
  por: FirmaHecho;
  fecha: string;
  /** Cierre posterior (con la verificación). */
  cierre?: { por: FirmaHecho; fecha: string };
  demo?: boolean;
}

export type DatosSenal = Pick<SenalSPC, "investigacion" | "accion" | "responsable" | "verificacion" | "estado">;

export function faltantesSenal(d: DatosSenal): string[] {
  const f: string[] = [];
  if (!d.investigacion.trim()) f.push("Indique qué se investigó");
  if (!d.accion.trim()) f.push("Indique la acción");
  if (!d.responsable.trim()) f.push("Indique el responsable");
  if (d.estado === "cerrada" && !d.verificacion.trim()) f.push("Para cerrar, registre la verificación");
  return f;
}

/** Registra una señal sobre un punto (detectada o elegida por Calidad). */
export function registrarSenal(
  base: Pick<SenalSPC, "serie" | "clave" | "codigo" | "carta" | "valor" | "limite" | "versionId">,
  d: DatosSenal,
  por: FirmaHecho,
  ahoraISO: string,
  demo = false,
): SenalSPC {
  const f = faltantesSenal(d);
  if (f.length) throw new Error(f[0]);
  return { ...base, ...d, investigacion: d.investigacion.trim(), accion: d.accion.trim(), responsable: d.responsable.trim(), verificacion: d.verificacion.trim(), id: nuevoId(), por, fecha: ahoraISO, ...(demo ? { demo: true } : {}) };
}

export function cerrarSenal(s: SenalSPC, verificacion: string, por: FirmaHecho, ahoraISO: string): SenalSPC {
  if (s.estado === "cerrada") throw new Error("La señal ya está cerrada");
  if (!verificacion.trim()) throw new Error("Para cerrar, registre la verificación");
  return { ...s, estado: "cerrada", verificacion: verificacion.trim(), cierre: { por, fecha: ahoraISO } };
}

/** Exclusión manual de Calidad (con motivo) y su anulación (también con motivo). */
export function excluir(p: PuntoSPC, serie: SerieSPC, motivo: string, por: FirmaHecho, ahoraISO: string): ExclusionSPC {
  if (!motivo.trim()) throw new Error("Indique el motivo de la exclusión");
  if (!p.incluido) throw new Error("El lote ya está excluido");
  return { id: nuevoId(), clave: p.fila.clave, serie, codigo: p.fila.codigo, motivo: motivo.trim(), por, fecha: ahoraISO, ...(p.fila.demo ? { demo: true } : {}) };
}

export function anularExclusion(e: ExclusionSPC, motivo: string, por: FirmaHecho, ahoraISO: string): ExclusionSPC {
  if (e.anulada) throw new Error("La exclusión ya fue anulada");
  if (!motivo.trim()) throw new Error("Indique el motivo");
  return { ...e, anulada: { motivo: motivo.trim(), por, fecha: ahoraISO } };
}

// ─────────────────────────────────────────
// Exportar la serie
// ─────────────────────────────────────────
export interface FilaExportSPC {
  p: PuntoSPC;
  serie: SerieSPC;
  limites: Pick<Limites, "I" | "MR"> | null;
  version: number | null;
  senal: string;
}

const num = (v: number | null | undefined) => (v === null || v === undefined ? null : v);

export const COLUMNAS_SPC: ColumnaCSV<FilaExportSPC>[] = [
  { titulo: "Código", valor: (f) => f.p.fila.codigo },
  { titulo: "Lote", valor: (f) => f.p.fila.lote },
  { titulo: "Origen", valor: (f) => (f.p.fila.origen === "app" ? "Ficha de la app" : "Histórico importado") },
  { titulo: "Campaña", valor: (f) => f.p.fila.campania },
  { titulo: "Producto", valor: (f) => f.p.fila.producto },
  { titulo: "Perfil", valor: (f) => f.p.fila.perfil },
  { titulo: "Inicio", valor: (f) => f.p.fila.inicio.replace("T", " ") },
  { titulo: "Serie", valor: (f) => NOMBRE_SERIE[f.serie] },
  { titulo: "Valor", valor: (f) => num(f.p.x) },
  { titulo: "Duración (h)", valor: (f) => (f.serie === "duracion" && f.p.x !== null ? Math.round((f.p.x / 60) * 100) / 100 : null) },
  { titulo: "MR", valor: (f) => num(f.p.mr) },
  { titulo: "Incluido", valor: (f) => f.p.incluido },
  { titulo: "Motivo de exclusión", valor: (f) => f.p.motivo ?? "" },
  { titulo: "I · LC", valor: (f) => num(f.limites?.I.lc) },
  { titulo: "I · LSC", valor: (f) => num(f.limites?.I.lsc) },
  { titulo: "I · LIC", valor: (f) => num(f.limites?.I.lic) },
  { titulo: "MR · LC", valor: (f) => num(f.limites?.MR.lc) },
  { titulo: "MR · LSC", valor: (f) => num(f.limites?.MR.lsc) },
  { titulo: "Versión de límites", valor: (f) => f.version },
  { titulo: "Señal", valor: (f) => f.senal },
  { titulo: "DEMO", valor: (f) => (f.p.fila.demo ? MARCA_DEMO_SPC : "") },
];

// ─────────────────────────────────────────
// Importación de CSV externo
// ─────────────────────────────────────────
const sinTilde = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const ENCABEZADOS: Record<string, string[]> = {
  codigo: ["codigo", "id", "ficha"],
  lote: ["lote", "codigo de lote"],
  inicio: ["inicio (primer contacto)", "inicio", "fecha de inicio", "primer contacto"],
  duracionMin: ["duracion (min)", "duracion min", "duracion real (min)"],
  duracionH: ["duracion (h)", "duracion h", "duracion real (h)"],
  campania: ["campana", "campania"],
  producto: ["producto"],
  perfil: ["perfil"],
  version: ["version del perfil", "version"],
  desactualizada: ["evaluacion desactualizada"],
  metanol: ["metanol (mg/l)", "metanol mg/l", "metanol"],
  metanolEstado: ["metanol (estado)", "estado metanol", "estado del metanol"],
  demo: ["demo"],
  estado: ["estado"],
};

export const AVISO_METANOL_SIN_ESTADO = "Sin columna «Metanol (estado)»: los valores de metanol se importan como «No validado» y quedan fuera de la serie de metanol.";

/** Estados del CSV de fichas que no son lotes de la serie (sin fin físico). */
const ESTADOS_SIN_FIN = ["borrador", "preparacion validada", "en contacto", "en separacion", "cancelada"];

/** «2026-11-30 08:00», «2026-11-30T08:00», «30/11/2026 08:00» o solo la fecha. */
export function leerFechaHora(t: string): string | null {
  const s = t.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(s);
  if (m) return m[4] ? `${m[1]}-${m[2]}-${m[3]}T${m[4].padStart(2, "0")}:${m[5]}` : `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?$/.exec(s);
  if (m) {
    const f = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return m[4] ? `${f}T${m[4].padStart(2, "0")}:${m[5]}` : f;
  }
  return null;
}

export interface FilaLeida {
  linea: number;
  datos: Omit<HistoricoSPC, "id" | "importacionId" | "linea"> | null;
  /** valida | sin_duracion | duplicada | omitida (ficha en curso o cancelada) | error */
  estado: "valida" | "sin_duracion" | "duplicada" | "omitida" | "error";
  detalle: string;
}

export interface VistaPreviaImportacion {
  error: string | null;
  filas: FilaLeida[];
  resumen: { leidas: number; validas: number; sinDuracion: number; duplicadas: number; omitidas: number; errores: number };
  /** Avisos de lectura (p. ej. metanol sin columna de estado: se importa como «No validado»). */
  avisos: string[];
}

/**
 * Lee un CSV externo y arma la vista previa. `existentes`: códigos y pares
 * lote+inicio ya presentes (fichas de la app e históricos activos).
 */
export function previsualizarImportacion(texto: string, existentes: { codigos: Set<string>; loteInicio: Set<string> }): VistaPreviaImportacion {
  const vacia = (error: string): VistaPreviaImportacion => ({ error, filas: [], resumen: { leidas: 0, validas: 0, sinDuracion: 0, duplicadas: 0, omitidas: 0, errores: 0 }, avisos: [] });
  const tabla = leerCSV(texto);
  if (tabla.length < 2) return vacia("El archivo no tiene filas de datos");
  const cab = tabla[0].map(sinTilde);
  const col: Record<string, number> = {};
  for (const [k, nombres] of Object.entries(ENCABEZADOS)) {
    const i = cab.findIndex((c) => nombres.includes(c));
    if (i >= 0) col[k] = i;
  }
  const faltan = [col.lote === undefined && "Lote", col.inicio === undefined && "Inicio", col.duracionMin === undefined && col.duracionH === undefined && "Duración (min) o Duración (h)"].filter(Boolean);
  if (faltan.length) return vacia(`Faltan columnas: ${faltan.join(", ")}`);
  const avisos: string[] = [];
  if (col.metanol !== undefined && col.metanolEstado === undefined) avisos.push(AVISO_METANOL_SIN_ESTADO);
  if (col.duracionMin === undefined) avisos.push("Duración en horas: se convierte a minutos (× 60).");

  const vistos = { codigos: new Set(existentes.codigos), loteInicio: new Set(existentes.loteInicio) };
  const filas: FilaLeida[] = [];
  tabla.slice(1).forEach((celdas, k) => {
    const linea = k + 2;
    if (celdas.every((c) => !c.trim())) return;
    const v = (key: string) => (col[key] === undefined ? "" : (celdas[col[key]] ?? "").trim());
    const error = (detalle: string) => filas.push({ linea, datos: null, estado: "error", detalle });
    const lote = v("lote");
    if (!lote) return error("Falta el lote");
    if (ESTADOS_SIN_FIN.includes(sinTilde(v("estado")))) {
      filas.push({ linea, datos: null, estado: "omitida", detalle: `Ficha «${v("estado")}» sin fin físico: no es un lote de la serie` });
      return;
    }
    const inicio = leerFechaHora(v("inicio"));
    if (!inicio) return error(`Inicio no válido: «${v("inicio")}»`);
    let duracionMin: number | null = null;
    const tMin = v("duracionMin");
    const tH = v("duracionH");
    if (tMin || (!tMin && tH)) {
      const n = parseNumero(tMin || tH);
      if (n === null) return error(`Duración no válida: «${tMin || tH}»`);
      duracionMin = tMin ? n : Math.round(n * 60 * 100) / 100;
      if (!(duracionMin > 0) || duracionMin > 7 * 24 * 60) return error(`Duración fuera de rango: ${tMin || tH}`);
    }
    // Metanol: solo «Validado» entra en la serie; sin columna de estado (u otro estado) se guarda como «No validado».
    let metanolMgL: number | null = null;
    let metanolNoValidado: { mgL: number; motivo: string } | null = null;
    const tMet = v("metanol");
    if (tMet) {
      const mg = parseNumero(tMet);
      if (mg === null || mg < 0) return error(`Metanol no válido: «${tMet}»`);
      if (col.metanolEstado !== undefined && sinTilde(v("metanolEstado")) === "validado") metanolMgL = mg;
      else metanolNoValidado = { mgL: mg, motivo: col.metanolEstado === undefined ? "sin columna de estado en el CSV" : `estado «${v("metanolEstado") || "vacío"}»` };
    }
    const codigo = v("codigo");
    const perfilBase = v("perfil");
    const version = v("version");
    const perfil = perfilBase ? (/\sv\d+$/i.test(perfilBase) || !version ? perfilBase : textoPerfil(perfilBase, version)) : "";
    const datos = {
      codigo: codigo || `${lote} · ${inicio.slice(0, 10)}`,
      lote,
      campania: v("campania"),
      producto: v("producto"),
      perfil,
      inicio,
      duracionMin,
      desactualizada: !!v("desactualizada"),
      metanolMgL,
      ...(metanolNoValidado ? { metanolNoValidado } : {}),
      demo: !!v("demo"),
    };
    const kLI = `${lote.toUpperCase()}|${inicio}`;
    if ((codigo && vistos.codigos.has(codigo.toUpperCase())) || vistos.loteInicio.has(kLI)) {
      filas.push({ linea, datos, estado: "duplicada", detalle: codigo && vistos.codigos.has(codigo.toUpperCase()) ? `El código ${codigo} ya existe` : `El lote ${lote} con inicio ${inicio.replace("T", " ")} ya existe` });
      return;
    }
    if (codigo) vistos.codigos.add(codigo.toUpperCase());
    vistos.loteInicio.add(kLI);
    filas.push({ linea, datos, estado: duracionMin === null ? "sin_duracion" : "valida", detalle: duracionMin === null ? "Se importa sin duración (no se inventa)" : "" });
  });
  const c = (e: FilaLeida["estado"]) => filas.filter((f) => f.estado === e).length;
  return { error: null, filas, resumen: { leidas: filas.length, validas: c("valida"), sinDuracion: c("sin_duracion"), duplicadas: c("duplicada"), omitidas: c("omitida"), errores: c("error") }, avisos };
}

/** Claves ya presentes (para detectar duplicados). */
export function existentesSPC(fichas: Pick<Maceracion, "codigo" | "identificacion" | "inicio">[], historicos: HistoricoSPC[], importaciones: ImportacionSPC[]) {
  const activas = new Set(importaciones.filter((i) => !i.quitada).map((i) => i.id));
  const h = historicos.filter((x) => activas.has(x.importacionId));
  return {
    codigos: new Set([...fichas.map((m) => m.codigo.toUpperCase()), ...h.map((x) => x.codigo.toUpperCase())].filter(Boolean)),
    loteInicio: new Set([...fichas.map((m) => `${m.identificacion.codigoLote.toUpperCase()}|${m.inicio.primerContacto}`), ...h.map((x) => `${x.lote.toUpperCase()}|${x.inicio}`)]),
  };
}

/** Confirma la importación: entran las filas válidas y sin duración (no las duplicadas ni con error). */
export function confirmarImportacion(v: VistaPreviaImportacion, archivo: string, por: FirmaHecho, ahoraISO: string, demo = false): { importacion: ImportacionSPC; historicos: HistoricoSPC[] } {
  if (v.error) throw new Error(v.error);
  const entran = v.filas.filter((f) => (f.estado === "valida" || f.estado === "sin_duracion") && f.datos);
  if (!entran.length) throw new Error("No hay filas para importar");
  const importacion: ImportacionSPC = { id: nuevoId(), archivo, filas: entran.length, por, fecha: ahoraISO, ...(demo ? { demo: true } : {}) };
  return { importacion, historicos: entran.map((f) => ({ ...f.datos!, id: nuevoId(), importacionId: importacion.id, linea: f.linea, demo: demo || f.datos!.demo })) };
}

export function quitarImportacion(i: ImportacionSPC, motivo: string, por: FirmaHecho, ahoraISO: string): ImportacionSPC {
  if (i.quitada) throw new Error("La importación ya fue quitada");
  if (!motivo.trim()) throw new Error("Indique el motivo");
  return { ...i, quitada: { motivo: motivo.trim(), por, fecha: ahoraISO } };
}

// ─────────────────────────────────────────
// Almacén (navegador)
// ─────────────────────────────────────────
export const CLAVES_SPC = {
  historicos: "wine_qc_spc_historicos",
  importaciones: "wine_qc_spc_importaciones",
  versiones: "wine_qc_spc_versiones",
  senales: "wine_qc_spc_senales",
  exclusiones: "wine_qc_spc_exclusiones",
} as const;

export const getHistoricos = () => leerLista(CLAVES_SPC.historicos, tieneId) as HistoricoSPC[];
export const getImportaciones = () => leerLista(CLAVES_SPC.importaciones, tieneId) as ImportacionSPC[];
export const getVersionesSPC = () => leerLista(CLAVES_SPC.versiones, tieneId) as VersionSPC[];
export const getSenales = () => leerLista(CLAVES_SPC.senales, tieneId) as SenalSPC[];
export const getExclusiones = () => leerLista(CLAVES_SPC.exclusiones, tieneId) as ExclusionSPC[];

export const reemplazarHistoricos = (l: HistoricoSPC[]) => escribirLista(CLAVES_SPC.historicos, l);
export const reemplazarImportaciones = (l: ImportacionSPC[]) => escribirLista(CLAVES_SPC.importaciones, l);
export const reemplazarVersionesSPC = (l: VersionSPC[]) => escribirLista(CLAVES_SPC.versiones, l);
export const reemplazarSenales = (l: SenalSPC[]) => escribirLista(CLAVES_SPC.senales, l);
export const reemplazarExclusiones = (l: ExclusionSPC[]) => escribirLista(CLAVES_SPC.exclusiones, l);

/** Agrega o reemplaza por id. */
export function guardarPorId<T extends { id: string }>(actuales: T[], cambios: T[], escribir: (l: T[]) => Resultado): Resultado {
  const ids = new Set(cambios.map((x) => x.id));
  return escribir([...actuales.filter((x) => !ids.has(x.id)), ...cambios]);
}

export function guardarImportacion(r: { importacion: ImportacionSPC; historicos: HistoricoSPC[] }): Resultado {
  const a = guardarPorId(getHistoricos(), r.historicos, reemplazarHistoricos);
  if (!a.ok) return a;
  return guardarPorId(getImportaciones(), [r.importacion], reemplazarImportaciones);
}
