// ============================================================
// Pantallas 6 y 7 de Dosificación (funciones puras, uso de laboratorio):
// - Solución del ensayo: 50 g llevados a 100 mL finales (50 % m/v).
//   Otra concentración exige revisar el protocolo: las equivalencias
//   25 µL = 0,25 g/L no aplican.
// - Ensayo por incrementos: fila «Sin adición» con el pH inicial; cada
//   adición de 25 µL crea una fila con su lectura pendiente (nunca dos
//   pendientes). µL = 25 × n; g/L = 0,25 × n. Sin tope aprobado no hay
//   adiciones; la serie se detiene al alcanzar el objetivo o el tope.
// No importa reglas.ts (reglas.ts usa este módulo).
// ============================================================
import { ACCIONES, motivoSinRol } from "@/lib/config/permisos";
import { aMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { formatear, validarNumero } from "@/lib/recepcion/validacion";
import { ENSAYO, dosisEquivalente, volumenAcumuladoUl } from "./calculo";
import { faltantesGrupo, mensaje, rolPermite } from "./muestreo";
import { valorPerfil } from "./perfil";
import { CHECKS_SOLUCION } from "./textos";
import type { FichaDosificacion, FilaEnsayo, TipoFinEnsayo } from "./tipos";

const decision = (f: FichaDosificacion) => f.decisiones[f.decisiones.length - 1]?.tipo ?? null;
const num = (t: string | undefined) => validarNumero(t ?? "", {}).valor;
const g2 = (x: number) => formatear(x, 2, 2);

function exigirLaboratorio(por: FirmaHecho) {
  if (!rolPermite(por, ACCIONES.ensayoDos)) throw new Error(motivoSinRol(ACCIONES.ensayoDos));
}

// ─────────────────────────────────────────
// Pantalla 6 · Solución
// ─────────────────────────────────────────
export type DatosSolucion = NonNullable<FichaDosificacion["solucion"]>;

export const SOLUCION_VACIA: DatosSolucion = { loteProducto: "", identificacion: "", responsable: "", vigencia: "", checks: {}, concentracionDistinta: null, preparada: null };

export const AVISO_PROTOCOLO = "Revisión del protocolo pendiente: con otra concentración no aplican las equivalencias 25 µL = 0,25 g/L. Recalcule las equivalencias antes de continuar.";

export function faltantesSolucion(f: FichaDosificacion): string[] {
  if (decision(f) !== "ensayo") return ["Enología no autorizó el ensayo (pantalla 5)"];
  const s = f.solucion ?? SOLUCION_VACIA;
  const r: string[] = [];
  const mat = faltantesGrupo(f, "ensayo");
  if (mat.length) r.push(`Materiales del ensayo (pantalla 2): ${mat.join("; ")}`);
  if (!s.loteProducto.trim()) r.push("lote del producto");
  if (!s.identificacion.trim()) r.push("identificación de la solución");
  if (!s.responsable.trim()) r.push("responsable");
  if (!s.vigencia.trim()) r.push("vigencia");
  const sin = CHECKS_SOLUCION.filter((c) => !s.checks[c.id]);
  if (sin.length) r.push(`checks: ${sin.map((c) => c.texto).join(", ")}`);
  if (s.concentracionDistinta === null) r.push("indique si la concentración es distinta de 50 % m/v");
  else if (s.concentracionDistinta) r.push(AVISO_PROTOCOLO);
  return r;
}

/** «Solución preparada»: Laboratorio confirma y se habilita el ensayo. */
export function prepararSolucion(f: FichaDosificacion, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirLaboratorio(por);
  if (f.solucion?.preparada) throw new Error("La solución ya está preparada");
  const falta = faltantesSolucion(f);
  if (falta.length) throw new Error(falta.some((x) => x === AVISO_PROTOCOLO) ? AVISO_PROTOCOLO : mensaje(falta));
  const s = f.solucion!;
  return {
    ...f,
    solucion: { ...s, loteProducto: s.loteProducto.trim(), identificacion: s.identificacion.trim(), responsable: s.responsable.trim(), vigencia: s.vigencia.trim(), preparada: { por, fecha: ahora } },
  };
}

// ─────────────────────────────────────────
// Pantalla 7 · Ensayo por incrementos
// ─────────────────────────────────────────
/** Mayor número de incrementos dentro del tope (2,00 g/L → 8). */
export function incrementosMaximos(tope: number | null): number {
  return tope === null || !(tope > 0) ? 0 : Math.floor(tope / ENSAYO.dosisPorIncremento + 1e-9);
}

export interface EstadoEnsayo {
  tope: number | null;
  objetivo: number | null;
  nMax: number;
  filas: FilaEnsayo[];
  /** Fila con la lectura pendiente (a lo sumo una). */
  pendiente: FilaEnsayo | null;
  ultimaLectura: FilaEnsayo | null;
  objetivoAlcanzado: boolean;
  topeAlcanzado: boolean;
  /** null = se puede registrar la siguiente adición. */
  motivoSinAdicion: string | null;
  finalizado: boolean;
}

export function estadoEnsayo(f: FichaDosificacion): EstadoEnsayo {
  const v = f.parametros.perfil?.valores ?? {};
  const tope = valorPerfil(v, "topeEnsayo");
  const objetivo = valorPerfil(v, "phObjetivo");
  const nMax = incrementosMaximos(tope);
  const filas = f.ensayo?.filas ?? [];
  const pendiente = filas.find((r) => !r.ph.trim()) ?? null;
  const leidas = filas.filter((r) => r.ph.trim());
  const ultimaLectura = leidas[leidas.length - 1] ?? null;
  const ph = num(ultimaLectura?.ph);
  const objetivoAlcanzado = !!ultimaLectura && objetivo !== null && ph !== null && ph <= objetivo + 1e-9;
  const ultimaN = filas.length ? filas[filas.length - 1].n : -1;
  const topeAlcanzado = filas.length > 0 && tope !== null && ultimaN + 1 > nMax;
  const finalizado = !!f.ensayo?.finalizado;
  const motivoSinAdicion = finalizado
    ? "El ensayo está finalizado"
    : !f.solucion?.preparada
      ? "Falta la solución preparada (pantalla 6)"
      : tope === null || nMax === 0
        ? "Sin tope del ensayo aprobado en Parámetros de Dosificación: el registro de adiciones queda deshabilitado"
        : !filas.length
          ? "Registre primero el pH inicial (fila «Sin adición»)"
          : pendiente
            ? "Guarde la lectura estable de la fila actual antes de otra adición"
            : objetivoAlcanzado
              ? `Objetivo alcanzado (pH ${ultimaLectura!.ph} ≤ ${v.phObjetivo}): finalice el ensayo`
              : topeAlcanzado
                ? `Tope autorizado alcanzado (${g2(tope)} g/L): finalice el ensayo`
                : null;
  return { tope, objetivo, nMax, filas, pendiente, ultimaLectura, objetivoAlcanzado, topeAlcanzado, motivoSinAdicion, finalizado };
}

function horaDe(fh: FechaHora, nombre: string): number {
  const m = aMinutos(fh);
  if (m === null) throw new Error(`Indique la ${nombre}`);
  return m;
}

/** «Guardar lectura»: pH inicial (crea la fila «Sin adición») o la lectura pendiente tras una adición. */
export function guardarLectura(f: FichaDosificacion, d: { ph: string; hora: FechaHora; observacion?: string }, por: FirmaHecho): FichaDosificacion {
  exigirLaboratorio(por);
  if (f.ensayo?.finalizado) throw new Error("El ensayo está finalizado");
  if (!f.solucion?.preparada) throw new Error("Falta la solución preparada (pantalla 6)");
  if (validarNumero(d.ph, { min: 0, max: 14 }).valor === null) throw new Error("Indique el pH (0 a 14)");
  const hora = horaDe(d.hora, "hora de la lectura");
  const filas = f.ensayo?.filas ?? [];
  const lectura = { ph: d.ph.trim(), hora: d.hora, por: por.nombre, ...(d.observacion?.trim() ? { observacion: d.observacion.trim() } : {}) };
  const ensayo = f.ensayo ?? { filas: [], motivoFin: "", finalizado: null };
  if (!filas.length) return { ...f, ensayo: { ...ensayo, filas: [{ n: 0, ...lectura }] } };
  const k = filas.findIndex((r) => !r.ph.trim());
  if (k < 0) throw new Error("No hay lectura pendiente: registre la adición de 25 µL");
  const ad = filas[k].adicion;
  if (ad && hora < (aMinutos(ad.hora) ?? -Infinity)) throw new Error("La lectura no puede ser anterior a la adición");
  return { ...f, ensayo: { ...ensayo, filas: filas.map((r, i) => (i === k ? { ...r, ...lectura } : r)) } };
}

/** «Registrar adición de 25 µL»: crea la fila siguiente con su lectura pendiente. */
export function registrarAdicion(f: FichaDosificacion, d: { hora: FechaHora }, por: FirmaHecho): FichaDosificacion {
  exigirLaboratorio(por);
  const e = estadoEnsayo(f);
  if (e.motivoSinAdicion) throw new Error(e.motivoSinAdicion);
  const hora = horaDe(d.hora, "hora de la adición");
  if (hora < (aMinutos(e.ultimaLectura!.hora) ?? -Infinity)) throw new Error("La adición no puede ser anterior a la última lectura");
  const n = e.filas[e.filas.length - 1].n + 1;
  return { ...f, ensayo: { ...f.ensayo!, filas: [...e.filas, { n, adicion: { hora: d.hora, por: por.nombre }, ph: "", hora: "", por: "" }] } };
}

export const NOMBRE_FIN_ENSAYO: Record<TipoFinEnsayo, string> = { objetivo: "Objetivo alcanzado", tope: "Tope autorizado alcanzado", revision: "Condición de revisión" };

/** Motivos de fin que permite el estado actual (la revisión siempre). */
export function finesPermitidos(f: FichaDosificacion): TipoFinEnsayo[] {
  const e = estadoEnsayo(f);
  return [...(e.objetivoAlcanzado ? (["objetivo"] as const) : []), ...(e.topeAlcanzado ? (["tope"] as const) : []), "revision"];
}

/** Texto del motivo de parada guardado en el Ensayo de Dosificación. */
export function textoFin(f: FichaDosificacion, tipo: TipoFinEnsayo, detalle: string): string {
  const e = estadoEnsayo(f);
  const u = e.ultimaLectura;
  const extra = detalle.trim() ? `. ${detalle.trim()}` : "";
  if (!u) return `${NOMBRE_FIN_ENSAYO[tipo]}${extra}`;
  const dosis = `${volumenAcumuladoUl(u.n)} µL (${g2(dosisEquivalente(u.n))} g/L)`;
  const objetivo = f.parametros.perfil?.valores.phObjetivo ?? "";
  if (tipo === "objetivo") return `Objetivo alcanzado: pH ${u.ph} ≤ ${objetivo} con ${dosis}${extra}`;
  if (tipo === "tope") return `Tope autorizado alcanzado: ${dosis}, pH ${u.ph}${extra}`;
  return `Condición de revisión con ${dosis}, pH ${u.ph}: ${detalle.trim()}`;
}

/** «Finalizar ensayo»: sin lecturas pendientes y con el motivo de parada. */
export function finalizarEnsayo(f: FichaDosificacion, d: { tipo: TipoFinEnsayo; detalle: string }, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirLaboratorio(por);
  const e = estadoEnsayo(f);
  if (e.finalizado) throw new Error("El ensayo ya está finalizado");
  if (!e.ultimaLectura) throw new Error("Registre al menos el pH inicial");
  if (e.pendiente) throw new Error("Guarde la lectura pendiente antes de finalizar");
  if (!finesPermitidos(f).includes(d.tipo)) throw new Error(d.tipo === "objetivo" ? "El objetivo de pH aún no se alcanza" : "El tope autorizado aún no se alcanza");
  if (d.tipo === "revision" && !d.detalle.trim()) throw new Error("Describa la condición de revisión");
  return { ...f, ensayo: { ...f.ensayo!, tipoFin: d.tipo, motivoFin: textoFin(f, d.tipo, d.detalle), finalizado: { por, fecha: ahora } } };
}

/** Dosis alcanzadas en el ensayo (con lectura guardada) y dentro del tope: las únicas candidatas. */
export function dosisAlcanzadas(f: FichaDosificacion): number[] {
  const tope = valorPerfil(f.parametros.perfil?.valores ?? {}, "topeEnsayo");
  if (tope === null) return [];
  return (f.ensayo?.filas ?? []).filter((r) => r.n > 0 && r.ph.trim() && dosisEquivalente(r.n) <= tope + 1e-9).map((r) => dosisEquivalente(r.n));
}

/** Lectura del ensayo con la dosis equivalente indicada (0 = «Sin adición»); null si no se alcanzó. */
export function lecturaDelEnsayo(f: FichaDosificacion, dosisGL: number | null): FilaEnsayo | null {
  if (dosisGL === null) return null;
  return (f.ensayo?.filas ?? []).find((r) => r.ph.trim() && Math.abs(dosisEquivalente(r.n) - dosisGL) < 1e-9) ?? null;
}
