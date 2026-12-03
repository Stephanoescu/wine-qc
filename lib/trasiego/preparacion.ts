// ============================================================
// Preparación del trasiego (funciones puras): 03 · Limpieza de los
// equipos y 04 · Montaje y preparación (sub-fase 4b).
// - Ninguna respuesta Sí/No se marca sola.
// - La limpieza del catálogo se consulta y se referencia; vencida o sin
//   registro obliga a una nueva limpieza con su código.
// - Un No se conserva: el hallazgo, la acción y la reinspección (o la
//   corrección y la nueva verificación) se agregan después.
// ============================================================
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import type { RolUsuario } from "@/lib/config/roles";
import { aMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { nuevoId } from "@/lib/recepcion/borrador";
import { AVISO_AIREACION, PREGUNTAS_MONTAJE } from "./textos";
import type {
  ClaveMontaje,
  ComprobacionLimpieza,
  EquipoLimpiezaTra,
  FichaTrasiego,
  HallazgoPreparacion,
  MontajeTra,
  ReferenciaConsultada,
  RespuestaMontaje,
  RolEquipoTra,
} from "./tipos";

export const LIMPIEZA_VACIA: FichaTrasiego["limpieza"] = { equipos: [] };
export const MONTAJE_VACIO: MontajeTra = { instruccionBomba: "", entrada: "", respuestas: {} };

export function puedeOperar(por: Pick<FirmaHecho, "rol"> | null | undefined): boolean {
  return !!por?.rol && puede([por.rol as RolUsuario], ACCIONES.operarTrasiego);
}
function exigir(por: FirmaHecho) {
  if (!puedeOperar(por)) throw new Error(motivoSinRol(ACCIONES.operarTrasiego));
}
function exigirEditable(f: FichaTrasiego) {
  if (f.validacion) throw new Error("La preparación ya está validada: las pantallas 01 a 04 quedan de solo lectura");
}
const minutos = (h: FechaHora) => aMinutos(h);
/** Una frase completa se muestra tal cual; una lista de campos, como «Complete: …». */
const mensaje = (falta: string[]) => (/^[A-ZÁÉÍÓÚ]/.test(falta[0]) ? falta[0] : `Complete: ${falta.join(", ")}`);
const norm = (t: string) => t.trim().toLowerCase();

// ─────────────────────────────────────────
// Tarjetas de equipos (03)
// ─────────────────────────────────────────
/** Tarjetas que cuentan: sin retirar y, la del receptor, del tanque elegido en la 02. */
export function tarjetasActivas(f: FichaTrasiego): EquipoLimpiezaTra[] {
  return f.limpieza.equipos.filter((e) => !e.retirado && (e.rol !== "receptor" || e.equipoId === f.tanques.receptorId));
}

export function tarjetaDe(f: FichaTrasiego, rol: Exclude<RolEquipoTra, "accesorio">): EquipoLimpiezaTra | null {
  return tarjetasActivas(f).find((e) => e.rol === rol) ?? null;
}

export function accesorios(f: FichaTrasiego): EquipoLimpiezaTra[] {
  return tarjetasActivas(f).filter((e) => e.rol === "accesorio");
}

/** Equipo de la manguera o la bomba elegido en la 03 (la 04 lo reutiliza). */
export function equipoDe(f: FichaTrasiego, rol: "manguera" | "bomba"): string {
  return tarjetaDe(f, rol)?.equipoId ?? "";
}

function conEquipos(f: FichaTrasiego, equipos: EquipoLimpiezaTra[]): FichaTrasiego {
  return { ...f, limpieza: { ...f.limpieza, equipos } };
}

/** Retira (si tiene historial) o quita (si está vacía) una tarjeta. */
function retirar(equipos: EquipoLimpiezaTra[], id: string): EquipoLimpiezaTra[] {
  return equipos.flatMap((e) => (e.id !== id ? [e] : e.comprobaciones.length || e.hallazgos.length ? [{ ...e, retirado: true }] : []));
}

/** Elegir la manguera o la bomba del catálogo. Cambiarla conserva el historial de la anterior. */
export function elegirEquipo(f: FichaTrasiego, rol: "manguera" | "bomba", equipoId: string, nombre: string): FichaTrasiego {
  exigirEditable(f);
  const actual = tarjetaDe(f, rol);
  if ((actual?.equipoId ?? "") === equipoId) return f;
  let equipos = actual ? retirar(f.limpieza.equipos, actual.id) : f.limpieza.equipos;
  if (equipoId) equipos = [...equipos, { id: nuevoId(), rol, equipoId, nombre, comprobaciones: [], hallazgos: [] }];
  return conEquipos(f, equipos);
}

export function agregarAccesorio(f: FichaTrasiego, nombre: string): FichaTrasiego {
  exigirEditable(f);
  if (!nombre.trim()) throw new Error("Indique el ID y el nombre del accesorio");
  return conEquipos(f, [...f.limpieza.equipos, { id: nuevoId(), rol: "accesorio", equipoId: "", nombre: nombre.trim(), comprobaciones: [], hallazgos: [] }]);
}

export function quitarAccesorio(f: FichaTrasiego, id: string): FichaTrasiego {
  exigirEditable(f);
  return conEquipos(f, retirar(f.limpieza.equipos, id));
}

// ─────────────────────────────────────────
// Estado de una tarjeta
// ─────────────────────────────────────────
export type EstadoTarjeta = "pendiente" | "conforme" | "no_conforme" | "en_correccion";
export const NOMBRE_ESTADO_TARJETA: Record<EstadoTarjeta, string> = {
  pendiente: "Sin comprobar",
  conforme: "Conforme",
  no_conforme: "No conforme",
  en_correccion: "En corrección",
};

/** La referencia de limpieza sirve: sin catálogo (receptor, accesorio), vigente, o nueva limpieza registrada en la reinspección. */
function referenciaOk(c: ComprobacionLimpieza): boolean {
  if (!c.registroLimpieza.trim()) return false;
  if (!c.catalogo || c.catalogo.vigente) return true;
  return !!c.hallazgoId && norm(c.registroLimpieza) !== norm(c.catalogo.codigo);
}

/** Motivos por los que una comprobación no es conforme (vacío = conforme). */
export function motivosNoConforme(t: EquipoLimpiezaTra, c: ComprobacionLimpieza, actual?: ReferenciaConsultada | null): string[] {
  const r: string[] = [];
  if (!c.limpio) r.push("Limpio y sin residuos: No");
  if (!c.inspeccion) r.push("Inspección física: No");
  if (t.rol === "receptor" && c.tapaJuntas === false) r.push("Tapa y juntas íntegras: No");
  if (t.rol === "receptor" && c.venteos === false) r.push("Venteos y alivios operativos: No");
  if (!referenciaOk(c)) r.push(c.catalogo && !c.catalogo.vigente ? `Referencia de limpieza${c.catalogo.codigo ? ` ${c.catalogo.codigo}` : ""} no vigente (${c.catalogo.detalle}): solicite limpieza` : "Falta la referencia de limpieza");
  // Se apoyó en el catálogo y la referencia venció después.
  else if (c.catalogo?.vigente && !c.hallazgoId && actual && !actual.vigente) r.push(`La referencia ${c.catalogo.codigo} ya no está vigente (${actual.detalle}): solicite limpieza`);
  return r;
}

function hallazgoAbierto(t: EquipoLimpiezaTra): HallazgoPreparacion | null {
  return t.hallazgos.find((h) => !t.comprobaciones.some((c) => c.hallazgoId === h.id)) ?? null;
}

/** `actual`: referencia del catálogo hoy (manguera y bomba), para detectar una que venció. */
export function estadoTarjeta(t: EquipoLimpiezaTra, actual?: ReferenciaConsultada | null): EstadoTarjeta {
  const ult = t.comprobaciones[t.comprobaciones.length - 1];
  if (!ult) return "pendiente";
  if (hallazgoAbierto(t)) return "en_correccion";
  return motivosNoConforme(t, ult, actual).length ? "no_conforme" : "conforme";
}

// ─────────────────────────────────────────
// Comprobación, hallazgo y reinspección
// ─────────────────────────────────────────
export interface DatosComprobacion {
  hora: FechaHora;
  limpio: boolean | null;
  inspeccion: boolean | null;
  tapaJuntas: boolean | null;
  venteos: boolean | null;
  registroLimpieza: string;
  responsableLimpieza: string;
}

export function faltantesComprobacion(t: Pick<EquipoLimpiezaTra, "rol" | "comprobaciones" | "hallazgos">, d: DatosComprobacion, catalogo: ReferenciaConsultada | null, actual?: ReferenciaConsultada | null): string[] {
  const tt = t as EquipoLimpiezaTra;
  const estado = estadoTarjeta(tt, actual);
  if (estado === "conforme") return ["El equipo ya está conforme"];
  if (estado === "no_conforme") return ["Registre primero el hallazgo y la acción solicitada (el No se conserva)"];
  const h = hallazgoAbierto(tt);
  const r: string[] = [];
  if (minutos(d.hora) === null) r.push("hora de la comprobación");
  else if (h && minutos(d.hora)! < minutos(h.hora)!) r.push("hora de la reinspección posterior al hallazgo");
  if (d.limpio === null) r.push("limpio y sin residuos (Sí/No)");
  if (d.inspeccion === null) r.push("inspección física (Sí/No)");
  if (t.rol === "receptor" && d.tapaJuntas === null) r.push("tapa y juntas íntegras (Sí/No)");
  if (t.rol === "receptor" && d.venteos === null) r.push("venteos y alivios operativos (Sí/No)");
  if (!d.registroLimpieza.trim()) r.push("código o fecha del registro de limpieza");
  else if (h && catalogo && !catalogo.vigente && norm(d.registroLimpieza) === norm(catalogo.codigo)) r.push("código de la nueva limpieza (no el registro vencido)");
  if (!d.responsableLimpieza.trim()) r.push("responsable de la limpieza");
  return r;
}

/**
 * «Registrar comprobación» (o reinspección, si hay un hallazgo abierto).
 * La tarjeta del receptor se crea con su primera comprobación.
 */
export function registrarComprobacion(
  f: FichaTrasiego,
  ref: { tarjetaId?: string; rol: RolEquipoTra; equipoId: string; nombre: string },
  d: DatosComprobacion,
  catalogo: ReferenciaConsultada | null,
  por: FirmaHecho,
  ahoraISO: string,
  actual?: ReferenciaConsultada | null,
): FichaTrasiego {
  exigir(por);
  exigirEditable(f);
  let equipos = f.limpieza.equipos;
  let t = ref.tarjetaId ? equipos.find((e) => e.id === ref.tarjetaId) : undefined;
  if (!t) {
    if (ref.rol !== "receptor") throw new Error("Elija primero el equipo");
    if (!f.tanques.receptorId || ref.equipoId !== f.tanques.receptorId) throw new Error("El receptor no coincide con el de la pantalla 02");
    t = tarjetaDe(f, "receptor") ?? { id: nuevoId(), rol: "receptor", equipoId: ref.equipoId, nombre: ref.nombre, comprobaciones: [], hallazgos: [] };
    if (!equipos.some((e) => e.id === t!.id)) equipos = [...equipos, t];
  }
  const falta = faltantesComprobacion(t, d, catalogo, actual);
  if (falta.length) throw new Error(mensaje(falta));
  const h = hallazgoAbierto(t);
  const c: ComprobacionLimpieza = {
    id: nuevoId(),
    hora: d.hora,
    limpio: d.limpio!,
    inspeccion: d.inspeccion!,
    tapaJuntas: t.rol === "receptor" ? d.tapaJuntas : null,
    venteos: t.rol === "receptor" ? d.venteos : null,
    registroLimpieza: d.registroLimpieza.trim(),
    responsableLimpieza: d.responsableLimpieza.trim(),
    catalogo,
    ...(h ? { hallazgoId: h.id } : {}),
    registro: { por, fecha: ahoraISO },
  };
  const id = t.id;
  return conEquipos(f, equipos.map((e) => (e.id === id ? { ...e, comprobaciones: [...e.comprobaciones, c] } : e)));
}

export interface DatosHallazgo {
  hallazgo: string;
  accion: string;
  hora: FechaHora;
  responsable: string;
}

export function faltantesHallazgo(t: EquipoLimpiezaTra, d: DatosHallazgo, actual?: ReferenciaConsultada | null): string[] {
  if (estadoTarjeta(t, actual) !== "no_conforme") return ["No hay un resultado No conforme que registrar"];
  const ult = t.comprobaciones[t.comprobaciones.length - 1];
  const r: string[] = [];
  if (!d.hallazgo.trim()) r.push("hallazgo");
  if (!d.accion.trim()) r.push("acción solicitada (limpieza o corrección)");
  if (minutos(d.hora) === null) r.push("hora del hallazgo");
  else if (minutos(d.hora)! < minutos(ult.hora)!) r.push("hora posterior a la comprobación");
  if (!d.responsable.trim()) r.push("responsable");
  return r;
}

export function registrarHallazgo(f: FichaTrasiego, tarjetaId: string, d: DatosHallazgo, por: FirmaHecho, ahoraISO: string, actual?: ReferenciaConsultada | null): FichaTrasiego {
  exigir(por);
  exigirEditable(f);
  const t = f.limpieza.equipos.find((e) => e.id === tarjetaId);
  if (!t) throw new Error("Equipo no encontrado");
  const falta = faltantesHallazgo(t, d, actual);
  if (falta.length) throw new Error(mensaje(falta));
  const h: HallazgoPreparacion = { id: nuevoId(), hallazgo: d.hallazgo.trim(), accion: d.accion.trim(), hora: d.hora, responsable: d.responsable.trim(), registro: { por, fecha: ahoraISO } };
  return conEquipos(f, f.limpieza.equipos.map((e) => (e.id === tarjetaId ? { ...e, hallazgos: [...e.hallazgos, h] } : e)));
}

/** Lo que falta en la 03 para pasar a la 04. `actuales`: referencia del catálogo hoy, por equipoId. */
export function faltantesPantalla3(f: FichaTrasiego, actuales: Record<string, ReferenciaConsultada | null> = {}): string[] {
  const r: string[] = [];
  if (!f.tanques.receptorId) r.push("Elija el receptor (pantalla 02)");
  const req: [Exclude<RolEquipoTra, "accesorio">, string][] = [
    ["receptor", "el receptor"],
    ["manguera", "la manguera"],
    ["bomba", "la bomba"],
  ];
  for (const [rol, nombre] of req) {
    const t = tarjetaDe(f, rol);
    if (!t) {
      if (rol === "receptor") {
        if (f.tanques.receptorId) r.push("Receptor: sin comprobar");
      } else r.push(`Elija ${nombre} del catálogo`);
      continue;
    }
    const e = estadoTarjeta(t, actuales[t.equipoId]);
    if (e !== "conforme") r.push(`${t.nombre}: ${textoEstado(e)}`);
  }
  for (const t of accesorios(f)) {
    const e = estadoTarjeta(t);
    if (e !== "conforme") r.push(`${t.nombre}: ${textoEstado(e)}`);
  }
  return r;
}

function textoEstado(e: EstadoTarjeta): string {
  return e === "pendiente" ? "sin comprobar" : e === "no_conforme" ? "no conforme (registre el hallazgo y la acción)" : e === "en_correccion" ? "en corrección (falta la reinspección)" : "conforme";
}

// ─────────────────────────────────────────
// 04 · Montaje
// ─────────────────────────────────────────
const rolDeClave = (c: ClaveMontaje): "manguera" | "bomba" | null => (c.startsWith("manguera") ? "manguera" : c.startsWith("bomba") ? "bomba" : null);

/** Respuestas de una pregunta; las de manguera y bomba, solo del equipo elegido ahora. */
export function respuestasDe(f: FichaTrasiego, clave: ClaveMontaje): RespuestaMontaje[] {
  const todas = f.montaje.respuestas[clave] ?? [];
  const rol = rolDeClave(clave);
  if (!rol) return todas;
  const eq = equipoDe(f, rol);
  return todas.filter((x) => x.equipoId === eq);
}

export function respuestaActual(f: FichaTrasiego, clave: ClaveMontaje): RespuestaMontaje | null {
  const l = respuestasDe(f, clave);
  return l[l.length - 1] ?? null;
}

/** Sí/No del montaje. Un Sí después de un No exige la corrección; el No original se conserva. */
export function responderMontaje(f: FichaTrasiego, clave: ClaveMontaje, valor: boolean, correccion: string, por: FirmaHecho, ahoraISO: string): FichaTrasiego {
  exigir(por);
  exigirEditable(f);
  const rol = rolDeClave(clave);
  if (rol && !equipoDe(f, rol)) throw new Error(`Elija la ${rol} en la pantalla 03`);
  const act = respuestaActual(f, clave);
  if (act?.valor === valor) throw new Error("Esa respuesta ya está registrada");
  if (act?.valor === false && valor && !correccion.trim()) throw new Error("Describa la corrección realizada (el No original se conserva)");
  const r: RespuestaMontaje = { valor, correccion: act?.valor === false && valor ? correccion.trim() : "", por, fecha: ahoraISO, ...(rol ? { equipoId: equipoDe(f, rol) } : {}) };
  return { ...f, montaje: { ...f.montaje, respuestas: { ...f.montaje.respuestas, [clave]: [...(f.montaje.respuestas[clave] ?? []), r] } } };
}

export function faltantesPantalla4(f: FichaTrasiego): string[] {
  const m = f.montaje;
  const r: string[] = [];
  if (!equipoDe(f, "manguera")) r.push("Elija la manguera en la pantalla 03");
  if (!equipoDe(f, "bomba")) r.push("Elija la bomba en la pantalla 03");
  if (!m.instruccionBomba.trim()) r.push("Indique la instrucción de arranque y parada de la bomba");
  if (!m.entrada) r.push("Indique el tipo de entrada");
  const sinResponder: string[] = [];
  for (const g of PREGUNTAS_MONTAJE)
    for (const p of g.preguntas) {
      const a = respuestaActual(f, p.clave);
      if (!a) sinResponder.push(`${g.grupo}: ${p.texto.toLowerCase()}`);
      else if (!a.valor) r.push(p.clave === "sinAireacion" ? AVISO_AIREACION : `${g.grupo} · ${p.texto}: No (registre la corrección y la nueva verificación)`);
    }
  if (sinResponder.length) r.push(`Responda: ${sinResponder.join("; ")}`);
  return r;
}

// ─────────────────────────────────────────
// Fichas guardadas antes de la 4b
// ─────────────────────────────────────────
type LimpiezaAntigua = { equipos: { equipoId: string; nombre: string; limpio: boolean; registro: string; responsable: string; inspeccion: boolean }[]; tapaJuntas: boolean; venteos: boolean };
type MontajeAntiguo = { mangueraId: string; bombaId: string; rutaConexiones: boolean; entrada: "inferior" | "superior"; descargaFijada: boolean; sinAireacion: boolean };

/**
 * Convierte la limpieza y el montaje del formato anterior sin inventar
 * respuestas: lo que no se registró queda vacío.
 */
export function normalizarPreparacion(f: FichaTrasiego): FichaTrasiego {
  const l = f.limpieza as unknown;
  const m = f.montaje as unknown;
  let limpieza = f.limpieza;
  let montaje = f.montaje;
  const viejo = m && typeof m === "object" && "rutaConexiones" in (m as object) ? (m as MontajeAntiguo) : null;
  if (!l || typeof l !== "object" || !Array.isArray((l as { equipos?: unknown }).equipos)) limpieza = { equipos: [] };
  else if ((l as LimpiezaAntigua).equipos.some((e) => !("comprobaciones" in e))) {
    const a = l as LimpiezaAntigua;
    const por = f.identificacion.registradoPor;
    const fecha = f.validacion?.fecha ?? f.creadoEn ?? f.updatedAt;
    limpieza = {
      equipos: a.equipos.map((e): EquipoLimpiezaTra => {
        const rol: RolEquipoTra = e.equipoId === f.tanques.receptorId ? "receptor" : e.equipoId === viejo?.mangueraId ? "manguera" : e.equipoId === viejo?.bombaId ? "bomba" : "accesorio";
        return {
          id: `${f.id}-${e.equipoId}`,
          rol,
          equipoId: e.equipoId,
          nombre: e.nombre,
          comprobaciones: [
            {
              id: `${f.id}-${e.equipoId}-c1`,
              hora: "",
              limpio: e.limpio,
              inspeccion: e.inspeccion,
              tapaJuntas: rol === "receptor" ? a.tapaJuntas : null,
              venteos: rol === "receptor" ? a.venteos : null,
              registroLimpieza: e.registro,
              responsableLimpieza: e.responsable,
              catalogo: null,
              registro: { por, fecha },
            },
          ],
          hallazgos: [],
        };
      }),
    };
  }
  if (!m || typeof m !== "object") montaje = { ...MONTAJE_VACIO, respuestas: {} };
  else if (viejo) {
    const por = f.identificacion.registradoPor;
    const fecha = f.validacion?.fecha ?? f.creadoEn ?? f.updatedAt;
    const r = (valor: boolean): RespuestaMontaje[] => [{ valor, correccion: "", por, fecha }];
    montaje = {
      instruccionBomba: "",
      entrada: viejo.entrada,
      respuestas: {
        rutaCorrecta: r(viejo.rutaConexiones),
        acoplesFirmes: r(viejo.rutaConexiones),
        ramalesCerrados: r(viejo.rutaConexiones),
        descargaFijada: r(viejo.descargaFijada),
        sinAireacion: r(viejo.sinAireacion),
      },
    };
  }
  return limpieza === f.limpieza && montaje === f.montaje ? f : { ...f, limpieza, montaje };
}
