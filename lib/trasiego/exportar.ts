// ============================================================
// Exportación CSV de Trasiego (funciones puras), para el informe de la
// ficha (Anexo A, bloques A–G) y el listado. Los datos que faltan
// quedan como celda vacía: nunca se completan con cero. Los registros
// originales (No, hallazgos, controles omitidos) se exportan tal cual,
// junto a su corrección o reinspección.
// ============================================================
import type { ColumnaCSV } from "@/lib/operacion/csv";
import { NOMBRE_ESTADO_INCIDENCIA, NOMBRE_SEGUIMIENTO, type Incidencia } from "@/lib/operacion/incidencias";
import { motivosNoConforme, tarjetasActivas } from "./preparacion";
import { avance, calculoCierre, calculoTanques, evaluacionAV } from "./reglas";
import { NOMBRE_ENTRADA, PREGUNTAS_MONTAJE, RESPUESTAS } from "./textos";
import {
  NOMBRE_ESTADO_AV,
  NOMBRE_ESTADO_TRASIEGO,
  NOMBRE_MOMENTO,
  NOMBRE_RESULTADO_TRASIEGO,
  NOMBRE_ROL_EQUIPO,
  type ControlTrasiego,
  type FichaTrasiego,
  type SeguimientoAV,
} from "./tipos";

/** «2026-12-01 10:00» (vacío si no hay dato). */
export const fh = (x: string | null | undefined) => (x ? x.replace("T", " ") : "");
const sn = (v: boolean | null | undefined) => (v === null || v === undefined ? "" : v ? "Sí" : "No");

// ─────────────────────────────────────────
// Fichas (listado)
// ─────────────────────────────────────────
export interface FilaFichaTra {
  f: FichaTrasiego;
  origen: string;
  receptor: string;
  incidencias: number;
}

export function filasFichasTra(fichas: FichaTrasiego[], incidencias: Incidencia[], codigoTanque: (id: string) => string): FilaFichaTra[] {
  return fichas.map((f) => ({
    f,
    origen: f.tanques.origenId ? codigoTanque(f.tanques.origenId) : "",
    receptor: f.tanques.receptorId ? codigoTanque(f.tanques.receptorId) : "",
    incidencias: incidencias.filter((i) => i.modulo === "trasiego" && i.operacionId === f.id).length,
  }));
}

const ultimaEv = (f: FichaTrasiego) => f.revision.evaluaciones[f.revision.evaluaciones.length - 1] ?? null;
const ultimoAV = (f: FichaTrasiego) => f.revision.av[f.revision.av.length - 1] ?? null;

export const COLUMNAS_FICHAS_TRA: ColumnaCSV<FilaFichaTra>[] = [
  { titulo: "Código", valor: (x) => x.f.codigo },
  { titulo: "Lote", valor: (x) => x.f.identificacion.codigoLote },
  { titulo: "Orden", valor: (x) => x.f.identificacion.orden },
  { titulo: "Origen", valor: (x) => x.origen },
  { titulo: "Receptor", valor: (x) => x.receptor },
  { titulo: "Estado", valor: (x) => NOMBRE_ESTADO_TRASIEGO[x.f.estado] },
  { titulo: "Programado (L)", valor: (x) => calculoTanques(x.f).programado },
  { titulo: "Preparación validada", valor: (x) => x.f.validacion?.fecha ?? "" },
  { titulo: "Inicio real", valor: (x) => (x.f.transferencia.inicio ? fh(x.f.transferencia.inicioReal) : "") },
  { titulo: "Fin del flujo", valor: (x) => (x.f.cierre.registro && !x.f.cierre.noEjecutado ? fh(x.f.cierre.finFlujo) : "") },
  { titulo: "Lectura inicial (L)", valor: (x) => (x.f.transferencia.inicio ? x.f.transferencia.lecturaInicial : "") },
  { titulo: "Lectura final (L)", valor: (x) => (x.f.cierre.registro ? x.f.cierre.lecturaFinal : "") },
  { titulo: "Volumen real (L)", valor: (x) => (x.f.cierre.registro ? x.f.cierre.volumenRealL : null) },
  { titulo: "Diferencia (L)", valor: (x) => (x.f.cierre.registro ? calculoCierre(x.f).diferencia : null) },
  { titulo: "Duración (min)", valor: (x) => (x.f.cierre.registro ? calculoCierre(x.f).duracion : null) },
  { titulo: "Pausas", valor: (x) => x.f.transferencia.pausas.length },
  { titulo: "Resultado operativo", valor: (x) => { const e = ultimaEv(x.f); return e ? NOMBRE_RESULTADO_TRASIEGO[e.resultado] : ""; } },
  { titulo: "Disposición", valor: (x) => { const e = ultimaEv(x.f); return e ? (e.disposicion === "continuar" ? "Continuar" : "Retener") : ""; } },
  { titulo: "Acidez volátil (estado)", valor: (x) => { const a = ultimoAV(x.f); return a ? NOMBRE_ESTADO_AV[a.estado] : x.f.cierre.registro ? "Pendiente" : ""; } },
  { titulo: "Acidez volátil (g/L ác. acético)", valor: (x) => ultimoAV(x.f)?.resultado ?? "" },
  { titulo: "Incidencias", valor: (x) => x.incidencias },
  { titulo: "DEMO", valor: (x) => (x.f.demo ? "DEMO — valores ficticios" : "") },
];

// ─────────────────────────────────────────
// Preparación (03 limpieza y 04 montaje)
// ─────────────────────────────────────────
export interface FilaPreparacion {
  pantalla: "03" | "04";
  equipo: string;
  rol: string;
  registro: string;
  hora: string;
  detalle: string;
  referencia: string;
  resultado: string;
  correccion: string;
  por: string;
  fecha: string;
}

export function filasPreparacion(f: FichaTrasiego): FilaPreparacion[] {
  const filas: FilaPreparacion[] = [];
  const activas = new Set(tarjetasActivas(f).map((t) => t.id));
  for (const t of f.limpieza.equipos) {
    const rol = `${NOMBRE_ROL_EQUIPO[t.rol]}${activas.has(t.id) ? "" : " (reemplazado)"}`;
    const eventos = [
      ...t.comprobaciones.map((c) => ({ fecha: c.registro.fecha, fila: (): FilaPreparacion => {
        const m = motivosNoConforme(t, c);
        const det = [`Limpio: ${sn(c.limpio)}`, `Inspección: ${sn(c.inspeccion)}`];
        if (t.rol === "receptor") det.push(`Tapa y juntas: ${sn(c.tapaJuntas)}`, `Venteos: ${sn(c.venteos)}`);
        return {
          pantalla: "03",
          equipo: t.nombre,
          rol,
          registro: c.hallazgoId ? "Reinspección" : "Comprobación",
          hora: fh(c.hora),
          detalle: `${det.join(" · ")} · Registro ${c.registroLimpieza} · Responsable ${c.responsableLimpieza}`,
          referencia: c.catalogo ? `${c.catalogo.codigo || "Sin registro"} (${c.catalogo.detalle})` : "",
          resultado: m.length ? `No conforme: ${m.join("; ")}` : "Conforme",
          correccion: "",
          por: c.registro.por.nombre,
          fecha: c.registro.fecha,
        };
      } })),
      ...t.hallazgos.map((h) => ({ fecha: h.registro.fecha, fila: (): FilaPreparacion => ({
        pantalla: "03",
        equipo: t.nombre,
        rol,
        registro: "Hallazgo",
        hora: fh(h.hora),
        detalle: h.hallazgo,
        referencia: "",
        resultado: "",
        correccion: `${h.accion} · Responsable ${h.responsable}`,
        por: h.registro.por.nombre,
        fecha: h.registro.fecha,
      }) })),
    ].sort((a, b) => a.fecha.localeCompare(b.fecha));
    filas.push(...eventos.map((e) => e.fila()));
  }
  const m = f.montaje;
  if (m.entrada || m.instruccionBomba) {
    filas.push({
      pantalla: "04",
      equipo: "Línea",
      rol: "",
      registro: "Datos del montaje",
      hora: "",
      detalle: `Entrada: ${m.entrada ? NOMBRE_ENTRADA[m.entrada] : ""} · Instrucción de bomba: ${m.instruccionBomba}`,
      referencia: "",
      resultado: "",
      correccion: "",
      por: "",
      fecha: "",
    });
  }
  for (const g of PREGUNTAS_MONTAJE)
    for (const p of g.preguntas)
      for (const r of m.respuestas[p.clave] ?? [])
        filas.push({
          pantalla: "04",
          equipo: r.equipoId ? `${g.grupo} (${equipoDeId(f, r.equipoId)})` : g.grupo,
          rol: "",
          registro: p.texto,
          hora: "",
          detalle: "",
          referencia: "",
          resultado: r.valor ? "Sí" : "No",
          correccion: r.correccion,
          por: r.por.nombre,
          fecha: r.fecha,
        });
  return filas;
}

/** Nombre de la tarjeta de la 03 para un equipo (también si fue reemplazado). */
function equipoDeId(f: FichaTrasiego, equipoId: string): string {
  const t = f.limpieza.equipos.find((e) => e.equipoId === equipoId);
  return t ? t.nombre.replace(/^(Manguera|Bomba) /, "") : equipoId;
}

export const COLUMNAS_PREPARACION: ColumnaCSV<FilaPreparacion>[] = [
  { titulo: "Pantalla", valor: (x) => x.pantalla },
  { titulo: "Equipo o grupo", valor: (x) => x.equipo },
  { titulo: "Rol", valor: (x) => x.rol },
  { titulo: "Registro", valor: (x) => x.registro },
  { titulo: "Hora real", valor: (x) => x.hora },
  { titulo: "Detalle", valor: (x) => x.detalle },
  { titulo: "Referencia del catálogo", valor: (x) => x.referencia },
  { titulo: "Resultado", valor: (x) => x.resultado },
  { titulo: "Acción o corrección", valor: (x) => x.correccion },
  { titulo: "Registrado por", valor: (x) => x.por },
  { titulo: "Digitado", valor: (x) => x.fecha },
];

// ─────────────────────────────────────────
// Controles de la transferencia (05)
// ─────────────────────────────────────────
export interface FilaControlTra {
  c: ControlTrasiego;
  recontrolDe: string;
  incidencia: string;
  transferido: number | null;
  porcentaje: number | null;
}

export function filasControles(f: FichaTrasiego, incidencias: Incidencia[]): FilaControlTra[] {
  const cs = [...f.transferencia.controles].sort((a, b) => a.registro.fecha.localeCompare(b.registro.fecha));
  return cs.map((c) => {
    const orig = c.recontrolDe ? f.transferencia.controles.find((x) => x.id === c.recontrolDe) : null;
    const a = c.tipo === "control" && c.lectura ? avance(f, c.lectura) : null;
    return {
      c,
      recontrolDe: orig ? `${NOMBRE_MOMENTO[orig.momento]} ${fh(orig.hora)}` : "",
      incidencia: c.incidenciaId ? (incidencias.find((i) => i.id === c.incidenciaId)?.codigo ?? "") : "",
      transferido: a?.transferido ?? null,
      porcentaje: a?.porcentaje ?? null,
    };
  });
}

export const COLUMNAS_CONTROLES_TRA: ColumnaCSV<FilaControlTra>[] = [
  { titulo: "Momento", valor: (x) => NOMBRE_MOMENTO[x.c.momento] },
  { titulo: "Tipo", valor: (x) => (x.c.tipo === "no_realizado" ? "No realizado" : x.c.recontrolDe ? "Recontrol" : "Control") },
  { titulo: "Recontrol de", valor: (x) => x.recontrolDe },
  { titulo: "Hora real", valor: (x) => fh(x.c.hora) },
  { titulo: "Lectura (L)", valor: (x) => (x.c.tipo === "control" ? x.c.lectura : "") },
  { titulo: "Transferido (L)", valor: (x) => x.transferido },
  { titulo: "Avance (%)", valor: (x) => x.porcentaje },
  ...RESPUESTAS.map((r): ColumnaCSV<FilaControlTra> => ({ titulo: r.texto, valor: (x) => (x.c.tipo === "control" ? sn(x.c.respuestas[r.clave]) : "") })),
  { titulo: "Motivo (no realizado)", valor: (x) => x.c.motivo },
  { titulo: "Incidencia", valor: (x) => x.incidencia },
  { titulo: "Registrado por", valor: (x) => x.c.registro.por.nombre },
  { titulo: "Digitado", valor: (x) => x.c.registro.fecha },
];

// ─────────────────────────────────────────
// Acidez volátil (07)
// ─────────────────────────────────────────
export const COLUMNAS_AV: ColumnaCSV<SeguimientoAV>[] = [
  { titulo: "Muestra", valor: (a) => a.muestra },
  { titulo: "Estado", valor: (a) => NOMBRE_ESTADO_AV[a.estado] },
  { titulo: "Fecha y hora del muestreo", valor: (a) => fh(a.fechaHora) },
  { titulo: "Responsable", valor: (a) => a.responsable },
  { titulo: "Solicitud", valor: (a) => a.solicitud },
  { titulo: "Informe", valor: (a) => a.informe },
  { titulo: "Método", valor: (a) => a.metodo },
  { titulo: "Laboratorio", valor: (a) => a.laboratorio },
  { titulo: "Fecha de análisis", valor: (a) => a.fechaAnalisis },
  { titulo: "Resultado (g/L ác. acético)", valor: (a) => a.resultado },
  { titulo: "Especificación (g/L, máx.)", valor: (a) => a.especificacion },
  { titulo: "Evaluación", valor: (a) => evaluacionAV(a) },
  { titulo: "Registrado por", valor: (a) => a.registro.por.nombre },
  { titulo: "Digitado", valor: (a) => a.registro.fecha },
];

// ─────────────────────────────────────────
// Incidencias (bloque D)
// ─────────────────────────────────────────
export const COLUMNAS_INCIDENCIAS_TRA: ColumnaCSV<Incidencia>[] = [
  { titulo: "Código", valor: (i) => i.codigo },
  { titulo: "Momento", valor: (i) => i.hallazgo.momento },
  { titulo: "Tipo", valor: (i) => i.hallazgo.tipo },
  { titulo: "Hecho", valor: (i) => i.hallazgo.hecho },
  { titulo: "Registro original", valor: (i) => i.hallazgo.original },
  { titulo: "Cantidad conocida", valor: (i) => i.hallazgo.cantidadConocida },
  { titulo: "Acción inmediata", valor: (i) => i.hallazgo.accionInmediata },
  { titulo: "Fecha del hecho", valor: (i) => i.fechaHecho },
  { titulo: "Seguimiento", valor: (i) => i.seguimiento.map((s) => `${NOMBRE_SEGUIMIENTO[s.tipo]}: ${s.texto}`).join(" | ") },
  { titulo: "Estado", valor: (i) => NOMBRE_ESTADO_INCIDENCIA[i.estado] },
  { titulo: "Registrada por", valor: (i) => i.registradoPor.nombre },
];
