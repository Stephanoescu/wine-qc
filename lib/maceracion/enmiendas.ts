// ============================================================
// Correcciones (enmiendas) de datos ya registrados en Maceración.
// Las hace y firma Calidad o Enología; el operario que detecta un
// error lo informa con una incidencia. Se conserva el valor anterior,
// el nuevo, el motivo, la evidencia, el autor y la fecha. Al corregir
// se recalculan duración, evaluación temporal y movimientos (el
// movimiento anterior se anula y se crea uno nuevo, sin duplicar).
// Los controles de temperatura no se corrigen: se usa el recontrol.
// ============================================================
import { litros } from "@/lib/catalogos/reglas";
import { aplicarEnmienda, escribirRuta, leerRuta } from "@/lib/operacion/enmiendas";
import { formatear } from "@/lib/recepcion/validacion";
import { controlesOrdenados, crearVarias, estadoDerivado, hallazgo, incoherenciasCarga, movimientosFin, ultimaEvaluacion, type ContextoAccion, type ContextoFin, type ResultadoAccion } from "./flujo";
import { FUENTES_HORA, METODOS_SEPARACION } from "./textos";
import { aMinutos, evaluarTiempo, NOMBRE_EVALUACION_TEMPORAL, textoFechaHora, type FechaHora } from "./tiempo";
import type { Maceracion } from "./tipos";

export type CampoCorregible =
  | "primerContacto"
  | "fuente"
  | "detalleFuente"
  | "inicioCarga"
  | "finCarga"
  | "cantidadRealL"
  | "metodoMedicion"
  | "inicioSeparacion"
  | "finFisico"
  | "metodoSeparacion"
  | "liquidoL"
  | "destinoSolidos";

export interface DefinicionCorregible {
  etiqueta: string;
  ruta: string[];
  tipo: "fechahora" | "texto" | "litros" | "opcion";
  opciones?: readonly string[];
  pantalla: 4 | 6;
}

export const CAMPOS_CORREGIBLES: Record<CampoCorregible, DefinicionCorregible> = {
  primerContacto: { etiqueta: "Primer triturado (fecha y hora)", ruta: ["inicio", "primerContacto"], tipo: "fechahora", pantalla: 4 },
  fuente: { etiqueta: "Fuente de la hora", ruta: ["inicio", "fuente"], tipo: "opcion", opciones: FUENTES_HORA, pantalla: 4 },
  detalleFuente: { etiqueta: "Referencia del soporte de la hora", ruta: ["inicio", "detalleFuente"], tipo: "texto", pantalla: 4 },
  inicioCarga: { etiqueta: "Inicio de carga", ruta: ["inicio", "inicioCarga"], tipo: "fechahora", pantalla: 4 },
  finCarga: { etiqueta: "Fin de carga", ruta: ["inicio", "finCarga"], tipo: "fechahora", pantalla: 4 },
  cantidadRealL: { etiqueta: "Cantidad real cargada", ruta: ["inicio", "cantidadRealL"], tipo: "litros", pantalla: 4 },
  metodoMedicion: { etiqueta: "Método de medición", ruta: ["inicio", "metodoMedicion"], tipo: "texto", pantalla: 4 },
  inicioSeparacion: { etiqueta: "Inicio físico de separación", ruta: ["separacion", "inicio"], tipo: "fechahora", pantalla: 6 },
  finFisico: { etiqueta: "Fin físico del contacto", ruta: ["separacion", "fin"], tipo: "fechahora", pantalla: 6 },
  metodoSeparacion: { etiqueta: "Método de separación", ruta: ["separacion", "metodo"], tipo: "opcion", opciones: METODOS_SEPARACION, pantalla: 6 },
  liquidoL: { etiqueta: "Líquido entregado al receptor", ruta: ["separacion", "liquidoL"], tipo: "litros", pantalla: 6 },
  destinoSolidos: { etiqueta: "Destino de los sólidos", ruta: ["separacion", "destinoSolidos"], tipo: "texto", pantalla: 6 },
};

const L = (n: number) => `${formatear(n, 2, 0)} L`;

/** Texto de un valor para el historial. */
export function textoValor(campo: CampoCorregible, v: unknown): string {
  const d = CAMPOS_CORREGIBLES[campo];
  const t = typeof v === "string" ? v.trim() : "";
  if (!t) return "—";
  if (d.tipo === "fechahora") return textoFechaHora(t);
  if (d.tipo === "litros") {
    const n = litros(t);
    return n === null ? t : L(n);
  }
  return t;
}

export function valorActual(m: Maceracion, campo: CampoCorregible): string {
  const v = leerRuta(m, CAMPOS_CORREGIBLES[campo].ruta);
  return typeof v === "string" ? v : "";
}

/** Litros que tenía el tanque al fin físico (líquido + sólidos registrados). */
export function contenidoAlFin(m: Maceracion): number | null {
  const liq = litros(m.separacion.liquidoL);
  return liq === null ? null : liq + (m.separacion.solidosL ?? 0);
}

/** null si el valor nuevo es aceptable; si no, el motivo. */
export function validarCorreccion(m: Maceracion, campo: CampoCorregible, valor: string, ahoraLocal: FechaHora): string | null {
  const d = CAMPOS_CORREGIBLES[campo];
  if (d.pantalla === 4 && !m.inicio.registro) return "El contacto aún no está registrado: edite el dato en la pantalla 04";
  if (d.pantalla === 6 && !m.separacion.registro) return "El fin físico aún no está registrado: edite el dato en la pantalla 06";
  if (m.estado === "cancelada") return "La ficha está cancelada";
  const v = valor.trim();
  if (d.tipo === "fechahora") {
    if (aMinutos(v) === null) return "Indique la fecha y hora completas";
    if (aMinutos(v)! > (aMinutos(ahoraLocal) ?? Infinity)) return "La fecha y hora no puede ser futura";
  }
  if (d.tipo === "litros" && litros(v) === null) return "Indique litros válidos";
  if (d.tipo === "opcion" && !(d.opciones ?? []).includes(v)) return "Elija una opción de la lista";
  if (d.tipo === "texto" && !v) return "El valor no puede quedar vacío";
  if (v === valorActual(m, campo).trim()) return "El valor nuevo es igual al anterior";

  const y = escribirRuta(m, d.ruta, v);
  const min = (fh: FechaHora) => aMinutos(fh);
  const contacto = min(y.inicio.primerContacto);
  if (campo === "primerContacto" || campo === "inicioCarga" || campo === "finCarga") {
    if (incoherenciasCarga(y.inicio).length > incoherenciasCarga(m.inicio).length) return `Cronología incoherente: ${incoherenciasCarga(y.inicio).join("; ")}`;
  }
  if (campo === "primerContacto" && contacto !== null) {
    const primero = controlesOrdenados(m).find((c) => c.tipo === "control");
    if (primero && min(primero.real)! < contacto) return `Hay un control de temperatura (${textoFechaHora(primero.real)}) anterior a esa hora`;
  }
  if (y.separacion.registro) {
    const ini = min(y.separacion.inicio);
    const fin = min(y.separacion.fin);
    if (ini !== null && fin !== null && fin < ini) return "El fin físico quedaría antes del inicio de la separación";
    if (contacto !== null && fin !== null && fin < contacto) return "El fin físico quedaría antes del primer contacto";
    if (campo === "finFisico") {
      const ult = controlesOrdenados(m).filter((c) => c.tipo === "control").pop();
      if (ult && fin !== null && min(ult.real)! > fin) return `Hay un control de temperatura (${textoFechaHora(ult.real)}) posterior a ese fin`;
    }
    if (campo === "liquidoL") {
      const c = contenidoAlFin(m);
      if (c !== null && litros(v)! > c + 1e-9) return `El líquido no puede superar lo que tenía el tanque al fin físico (${L(c)})`;
    }
  }
  return null;
}

/** ¿Hay correcciones posteriores a la última evaluación de Calidad? */
export function evaluacionDesactualizada(m: Maceracion): boolean {
  const u = ultimaEvaluacion(m);
  return !!u && (m.enmiendas ?? []).some((e) => e.fecha > u.fecha);
}

/** Enmiendas de una pantalla (para el historial de cada una). */
export function enmiendasDePantalla(m: Maceracion, pantalla: 4 | 6) {
  const bloque = pantalla === 4 ? "inicio" : "separacion";
  return (m.enmiendas ?? []).filter((e) => e.ruta[0] === bloque);
}

/**
 * Aplica la corrección y recalcula lo que depende del dato. Devuelve la
 * ficha, las incidencias nuevas, los movimientos nuevos y los ids de los
 * movimientos que el llamador debe anular.
 */
export function enmendarMaceracion(
  m: Maceracion,
  campo: CampoCorregible,
  valor: string,
  datos: { motivo: string; evidencia?: string[] },
  ctx: ContextoAccion & Omit<ContextoFin, "contenidoTanqueL">,
): ResultadoAccion & { anular: string[] } {
  const err = validarCorreccion(m, campo, valor, ctx.ahoraLocal);
  if (err) throw new Error(err);
  const d = CAMPOS_CORREGIBLES[campo];
  const v = valor.trim();
  let x = aplicarEnmienda(m, { ruta: d.ruta, campo: d.etiqueta, valor: v, texto: (z) => textoValor(campo, z) }, datos, ctx.por, ctx.ahoraISO);
  // Hora encontrada después: la duración deja de estar «no acreditada».
  if (campo === "primerContacto" && x.inicio.desconocido) x = { ...x, inicio: { ...x.inicio, desconocido: false } };

  const nuevasInc: ResultadoAccion["incidencias"] = [];
  let movimientos: ResultadoAccion["movimientos"] = [];
  let anular: string[] = [];
  const s = x.separacion;
  if (s.registro) {
    const t = evaluarTiempo(x.inicio.primerContacto, s.fin, x.parametros.perfil?.valores ?? {});
    if (t.evaluacion !== m.separacion.evaluacionTemporal && t.evaluacion !== "dentro") {
      const tipo = t.evaluacion === "despues" ? "Atraso" : t.evaluacion === "antes" ? "Otro" : "Omisión";
      const hecho = `Por la corrección de «${d.etiqueta}», la evaluación temporal pasa a «${NOMBRE_EVALUACION_TEMPORAL[t.evaluacion].toLowerCase()}»${t.minutos !== null ? ` (${t.minutos} min; ${t.motivo})` : ` (${t.motivo})`}.`;
      nuevasInc.push(...crearVarias(x, [{ h: hallazgo(6, tipo, hecho, "Registrar el dato corregido y exigir nueva evaluación de Calidad.", `${textoValor(campo, valorActual(m, campo))}`), fecha: s.fin }], ctx));
    }
    const nuevaSep = { ...s, duracionMin: t.minutos, evaluacionTemporal: t.evaluacion, incidenciaIds: [...s.incidenciaIds, ...nuevasInc.map((i) => i.id)] };
    const afectaMov = campo === "finFisico" || campo === "liquidoL" || (campo === "destinoSolidos" && (s.solidosL ?? 0) > 0);
    if (afectaMov) {
      const contenido = contenidoAlFin(m)!;
      const liq = litros(s.liquidoL)!;
      const sol = Math.max(0, Math.round((contenido - liq) * 1000) / 1000);
      movimientos = movimientosFin({ ...x, separacion: nuevaSep }, liq, sol, contenido, ctx, `-c${(x.enmiendas ?? []).length}`);
      anular = [...s.movimientoIds];
      x = { ...x, separacion: { ...nuevaSep, solidosL: sol, movimientoIds: movimientos.map((mv) => mv.id) } };
    } else x = { ...x, separacion: nuevaSep };
  } else if (nuevasInc.length) {
    x = { ...x, inicio: { ...x.inicio, incidenciaIds: [...x.inicio.incidenciaIds, ...nuevasInc.map((i) => i.id)] } };
  }
  return { maceracion: { ...x, estado: estadoDerivado(x) }, incidencias: nuevasInc, movimientos, anular };
}
