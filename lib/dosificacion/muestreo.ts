// ============================================================
// Pantallas 2 y 3 de Dosificación (funciones puras):
// - Instrumentos, equipos y materiales por fase, con «Falta» y su
//   comentario, y la condición del puesto (Producción).
// - Plan de muestreo leído del perfil guardado en la operación, tomas
//   por válvula o por alturas, entrega a Laboratorio, recepción y
//   repetición (la toma anterior se conserva).
// Sin vía definida en el perfil, la toma queda bloqueada (actividad 3).
// No importa reglas.ts (reglas.ts usa este módulo).
// ============================================================
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import type { RolUsuario } from "@/lib/config/roles";
import { aMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import type { FirmaHecho } from "@/lib/operacion/incidencias";
import { nuevoId } from "@/lib/recepcion/borrador";
import { validarNumero } from "@/lib/recepcion/validacion";
import { CHECKS_TOMA, ITEMS_PREPARACION, type GrupoPreparacion } from "./textos";
import type { FichaDosificacion, ItemPreparacion, MuestraDos, PuntoMuestra } from "./tipos";

const decision = (f: FichaDosificacion) => f.decisiones[f.decisiones.length - 1]?.tipo ?? null;

/** ¿El rol con que se registra permite la acción? */
export function rolPermite(por: Pick<FirmaHecho, "rol">, permitidos: readonly RolUsuario[]): boolean {
  return !!por.rol && puede([por.rol as RolUsuario], permitidos);
}

/** Una frase completa (empieza en mayúscula) se muestra tal cual; una lista de campos, como «Complete: …». */
export function mensaje(falta: string[]): string {
  const a = falta[0];
  return a[0] === a[0].toUpperCase() ? a : `Complete: ${falta.join(", ")}`;
}

function exigirRol(por: FirmaHecho, permitidos: readonly RolUsuario[]) {
  if (!rolPermite(por, permitidos)) throw new Error(motivoSinRol(permitidos));
}

// ─────────────────────────────────────────
// Pantalla 2
// ─────────────────────────────────────────
/** «si»: se exige ahora · «en_espera»: hasta que Enología autorice el ensayo · «posterior»: hasta la orden autorizada. */
export type AplicaGrupo = "si" | "no_aplica" | "en_espera" | "posterior";

export function aplicaGrupo(f: FichaDosificacion, g: GrupoPreparacion): AplicaGrupo {
  if (g === "puesto" || g === "muestreo") return "si";
  const d = decision(f);
  if (d === "sin_correccion" || d === "otro_tratamiento") return "no_aplica";
  if (g === "ensayo") return d === "ensayo" ? "si" : "en_espera";
  return d === "ensayo" && f.orden.autorizacion ? "si" : "posterior";
}

/** Grupo cerrado: ya se usó en la etapa siguiente (tomas registradas o solución preparada). */
export function grupoCerrado(f: FichaDosificacion, g: GrupoPreparacion): string | null {
  if (g === "pesaje" && f.pesaje?.pesajes.length) return "Con el pesaje registrado, este grupo queda cerrado";
  if (f.orden.envio && g !== "pesaje") return "Con la orden enviada a revisión, queda de solo lectura";
  if ((g === "puesto" || g === "muestreo") && f.muestreo.muestras.length) return "Con tomas registradas, este grupo queda cerrado";
  if (g === "ensayo" && f.solucion?.preparada) return "Con la solución preparada, este grupo queda cerrado";
  return null;
}

export function itemsDeGrupo(g: GrupoPreparacion) {
  return ITEMS_PREPARACION.filter((i) => i.grupo === g);
}

/** Ítems pendientes o con «Falta» (texto con el elemento faltante). */
export function faltantesGrupo(f: FichaDosificacion, g: GrupoPreparacion): string[] {
  return itemsDeGrupo(g).flatMap((i) => {
    const x = f.preparacion.items[i.id];
    if (!x) return [`${i.texto}: pendiente`];
    if (x.estado === "falta") return [`${i.texto}: falta (${x.comentario})`];
    return [];
  });
}

/** Para continuar al muestreo: condición del puesto y grupo de muestreo y análisis. */
export function faltantesPantalla2(f: FichaDosificacion): string[] {
  return [...faltantesGrupo(f, "puesto").map((x) => `Condición del puesto · ${x}`), ...faltantesGrupo(f, "muestreo")];
}

/** Marca un ítem: «ok», «falta» (con comentario) o null (volver a pendiente). */
export function marcarItem(f: FichaDosificacion, id: string, d: { estado: ItemPreparacion["estado"] | null; comentario?: string }, por: FirmaHecho, ahora: string): FichaDosificacion {
  const item = ITEMS_PREPARACION.find((i) => i.id === id);
  if (!item) throw new Error("Ítem desconocido");
  exigirRol(por, ACCIONES[item.confirma]);
  const ap = aplicaGrupo(f, item.grupo);
  if (ap === "no_aplica") throw new Error("No aplica en esta ruta");
  if (ap === "en_espera") throw new Error("Se habilita cuando Enología autoriza el ensayo");
  const cerrado = grupoCerrado(f, item.grupo);
  if (cerrado) throw new Error(cerrado);
  const items = { ...f.preparacion.items };
  const prev = items[id];
  if (d.estado === null) delete items[id];
  else {
    const comentario = (d.comentario ?? "").trim();
    if (d.estado === "falta" && !comentario) throw new Error("Indique el elemento faltante");
    const faltaAnterior = prev?.estado === "falta" && d.estado === "ok" ? { comentario: prev.comentario, por: prev.por, fecha: prev.fecha } : prev?.faltaAnterior;
    items[id] = { estado: d.estado, comentario: d.estado === "falta" ? comentario : "", por, fecha: ahora, ...(faltaAnterior ? { faltaAnterior } : {}) };
  }
  return { ...f, preparacion: { ...f.preparacion, items } };
}

// ─────────────────────────────────────────
// Pantalla 3 · Plan de muestreo
// ─────────────────────────────────────────
export type ViaMuestreo = "valvula" | "alturas";
export const NOMBRE_VIA: Record<ViaMuestreo, string> = { valvula: "Por válvula", alturas: "Por alturas" };

export interface PlanMuestreo {
  /** Vías autorizadas en el perfil (vacío = toma bloqueada). */
  vias: ViaMuestreo[];
  /** Puntos previstos por alturas con su profundidad aprobada. */
  alturas: { punto: PuntoMuestra; profundidad: string }[];
  cantidadMl: string;
  mezclaPrevia: boolean;
  puntoValvula: string;
  criterioPurga: string;
  entrega: string;
  ruta: string;
}

export function planMuestreo(f: FichaDosificacion): PlanMuestreo {
  const v = f.parametros.perfil?.valores ?? {};
  const t = (k: string) => (v[k] ?? "").trim();
  const alturas = (
    [
      ["SUP", "profSup"],
      ["MED", "profMed"],
      ["INF", "profInf"],
    ] as const
  )
    .filter(([, k]) => t(k))
    .map(([punto, k]) => ({ punto, profundidad: t(k) }));
  const vias: ViaMuestreo[] = [];
  if (v.viaValvula === "Sí") vias.push("valvula");
  if (v.viaAlturas === "Sí" && alturas.length) vias.push("alturas");
  return { vias, alturas, cantidadMl: t("volumenMuestraMl"), mezclaPrevia: v.mezclaPrevia === "Sí", puntoValvula: t("puntoValvula"), criterioPurga: t("criterioPurga"), entrega: t("entregaMuestras"), ruta: t("muestreo") };
}

export const SIN_VIA = "Sin vía de muestreo definida en Parámetros de Dosificación: aclare antes de extraer (actividad 3)";

/** Puntos del plan según la vía elegida. */
export function puntosPlan(f: FichaDosificacion): PuntoMuestra[] {
  if (f.muestreo.via === "valvula") return ["Válvula"];
  if (f.muestreo.via === "alturas") return planMuestreo(f).alturas.map((a) => a.punto);
  return [];
}

/** Checks de la toma en curso: comunes, mezcla previa (si el perfil la exige) y los de la vía. */
export function checksToma(f: FichaDosificacion): { id: string; texto: string }[] {
  const via = f.muestreo.via;
  return [...CHECKS_TOMA.comun, ...(planMuestreo(f).mezclaPrevia ? CHECKS_TOMA.mezcla : []), ...(via ? CHECKS_TOMA[via] : [])];
}

/** Cambia la vía (solo antes de la primera toma y entre las autorizadas). */
export function elegirVia(f: FichaDosificacion, via: ViaMuestreo): FichaDosificacion {
  if (f.muestreo.muestras.length) throw new Error("Con tomas registradas no se cambia la vía");
  if (!planMuestreo(f).vias.includes(via)) throw new Error("Vía no autorizada en Parámetros de Dosificación");
  return { ...f, muestreo: { ...f.muestreo, via, checks: {} } };
}

// ─────────────────────────────────────────
// Estado de cada toma
// ─────────────────────────────────────────
export type EstadoMuestra = "tomada" | "entregada" | "valida" | "no_valida";
export const NOMBRE_ESTADO_MUESTRA: Record<EstadoMuestra, string> = { tomada: "Tomada · por entregar", entregada: "Entregada · por recibir", valida: "Recibida · válida", no_valida: "No válida" };

export function recepcionDeMuestra(f: FichaDosificacion, muestraId: string) {
  const entrega = f.muestreo.entregas.find((e) => e.muestras.includes(muestraId)) ?? null;
  const recepcion = entrega ? f.muestreo.recepciones.find((r) => r.entregaId === entrega.id) ?? null : null;
  const noValida = recepcion?.noValidas.find((x) => x.muestraId === muestraId) ?? null;
  return { entrega, recepcion, noValida };
}

export function estadoMuestra(f: FichaDosificacion, m: MuestraDos): EstadoMuestra {
  const { entrega, recepcion, noValida } = recepcionDeMuestra(f, m.id);
  if (!entrega) return "tomada";
  if (!recepcion) return "entregada";
  return noValida ? "no_valida" : "valida";
}

/** Última toma del punto (la vigente; las anteriores se conservan). */
export function ultimaDelPunto(f: FichaDosificacion, punto: PuntoMuestra): MuestraDos | null {
  const l = f.muestreo.muestras.filter((m) => m.punto === punto);
  return l[l.length - 1] ?? null;
}

/** Muestras recibidas y válidas (para la pantalla 4). */
export function muestrasValidas(f: FichaDosificacion): MuestraDos[] {
  return f.muestreo.muestras.filter((m) => estadoMuestra(f, m) === "valida");
}

/** Código: DOS-0002-M1… (MP1… en el control posterior) por la posición en el plan; la repetición agrega -R1, -R2… */
export function codigoToma(f: FichaDosificacion, punto: PuntoMuestra): string {
  const previas = f.muestreo.muestras.filter((m) => m.punto === punto);
  if (previas.length) return `${previas[0].codigo}-R${previas.length}`;
  const k = Math.max(0, puntosPlan(f).indexOf(punto)) + 1;
  return `${f.codigo}-${f.muestreo.prefijo ?? "M"}${k}`;
}

export interface DatosToma {
  punto: PuntoMuestra;
  /** Profundidad real (alturas) o punto de acceso (válvula). */
  profundidad: string;
  cantidadMl: string;
  fecha: FechaHora;
  purga?: string;
}

export function faltantesToma(f: FichaDosificacion, d: DatosToma): string[] {
  const plan = planMuestreo(f);
  if (!plan.vias.length) return [SIN_VIA];
  const via = f.muestreo.via;
  if (!via) return ["Elija la vía de muestreo"];
  if (!plan.vias.includes(via)) return ["La vía elegida no está autorizada en el perfil"];
  if (!puntosPlan(f).includes(d.punto)) return ["El punto no está en el plan de muestreo"];
  const ult = ultimaDelPunto(f, d.punto);
  if (ult && estadoMuestra(f, ult) !== "no_valida") return [`${d.punto} ya tiene su toma (se repite solo si Laboratorio la marca no válida)`];
  const r: string[] = [];
  const sinCheck = checksToma(f).filter((c) => !f.muestreo.checks[c.id]);
  if (sinCheck.length) r.push(`checks de la toma (${sinCheck.map((c) => c.texto).join("; ")})`);
  if (!d.profundidad.trim()) r.push(via === "valvula" ? "punto de acceso" : "profundidad real");
  if (via === "valvula" && !(d.purga ?? "").trim()) r.push("criterio de purga");
  if (validarNumero(d.cantidadMl, { min: 0, minExclusivo: true, max: 100000 }).valor === null) r.push("cantidad en mL (mayor que cero)");
  if (aMinutos(d.fecha) === null) r.push("fecha y hora de la toma");
  return r;
}

/** «Registrar toma» (o «Repetir muestra» si la anterior del punto no es válida). */
export function registrarToma(f: FichaDosificacion, d: DatosToma, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.muestreoDos);
  if (!f.codigo) throw new Error("Guarde la operación antes de registrar tomas");
  const falta = faltantesToma(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  const ult = ultimaDelPunto(f, d.punto);
  const m: MuestraDos = {
    id: nuevoId(),
    codigo: codigoToma(f, d.punto),
    punto: d.punto,
    profundidad: d.profundidad.trim(),
    cantidadMl: d.cantidadMl.trim(),
    fecha: d.fecha,
    responsable: por.nombre,
    ...(f.muestreo.via === "valvula" ? { purga: (d.purga ?? "").trim() } : {}),
    checks: Object.fromEntries(checksToma(f).map((c) => [c.id, true])),
    ...(ult ? { repiteDe: ult.id } : {}),
    registro: { por, fecha: ahora },
  };
  return { ...f, muestreo: { ...f.muestreo, muestras: [...f.muestreo.muestras, m] } };
}

/** Tomas registradas que aún no se entregaron. */
export function porEntregar(f: FichaDosificacion): MuestraDos[] {
  return f.muestreo.muestras.filter((m) => estadoMuestra(f, m) === "tomada");
}

export function faltantesEntrega(f: FichaDosificacion, cierre: { accesoCerrado: boolean; rotuladas: boolean }): string[] {
  const r: string[] = [];
  if (!porEntregar(f).length) r.push("No hay tomas por entregar");
  const sinToma = puntosPlan(f).filter((p) => {
    const u = ultimaDelPunto(f, p);
    return !u || estadoMuestra(f, u) === "no_valida";
  });
  if (sinToma.length) r.push(`Registre la toma de: ${sinToma.join(", ")}`);
  if (!cierre.accesoCerrado) r.push("Acceso cerrado con venteo requerido");
  if (!cierre.rotuladas) r.push("Muestras rotuladas");
  return r;
}

/** «Entregar a Laboratorio»: con los checks de cierre; reinicia los checks de la toma. */
export function entregarMuestras(f: FichaDosificacion, cierre: { accesoCerrado: boolean; rotuladas: boolean }, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.muestreoDos);
  const falta = faltantesEntrega(f, cierre);
  if (falta.length) throw new Error(falta[0]);
  const e = { id: nuevoId(), muestras: porEntregar(f).map((m) => m.id), accesoCerrado: true, rotuladas: true, por, fecha: ahora };
  return { ...f, muestreo: { ...f.muestreo, entregas: [...f.muestreo.entregas, e], checks: {} } };
}

/** Entrega que Laboratorio aún no recibió. */
export function entregaPendiente(f: FichaDosificacion) {
  return f.muestreo.entregas.find((e) => !f.muestreo.recepciones.some((r) => r.entregaId === e.id)) ?? null;
}

export function faltantesRecepcion(f: FichaDosificacion, d: { hora: FechaHora; condicion: string; noValidas: { muestraId: string; motivo: string }[] }): string[] {
  const e = entregaPendiente(f);
  if (!e) return ["No hay muestras entregadas por recibir"];
  const r: string[] = [];
  if (aMinutos(d.hora) === null) r.push("hora de recepción");
  if (!d.condicion.trim()) r.push("condición de las muestras");
  if (d.noValidas.some((x) => !e.muestras.includes(x.muestraId))) r.push("muestra no válida fuera de la entrega");
  if (d.noValidas.some((x) => !x.motivo.trim())) r.push("motivo de cada muestra no válida");
  return r;
}

/** Laboratorio confirma recepción, condición y hora; las no válidas habilitan «Repetir muestra». */
export function recibirMuestras(f: FichaDosificacion, d: { hora: FechaHora; condicion: string; noValidas: { muestraId: string; motivo: string }[] }, por: FirmaHecho, ahora: string): FichaDosificacion {
  exigirRol(por, ACCIONES.recepcionMuestrasDos);
  const falta = faltantesRecepcion(f, d);
  if (falta.length) throw new Error(mensaje(falta));
  const e = entregaPendiente(f)!;
  const rec = { id: nuevoId(), entregaId: e.id, hora: d.hora, condicion: d.condicion.trim(), noValidas: d.noValidas.map((x) => ({ muestraId: x.muestraId, motivo: x.motivo.trim() })), por, fecha: ahora };
  return { ...f, muestreo: { ...f.muestreo, recepciones: [...f.muestreo.recepciones, rec] } };
}

/** Qué falta para continuar a los análisis: cada punto del plan con una muestra recibida y válida. */
export function faltantesPantalla3(f: FichaDosificacion): string[] {
  const plan = planMuestreo(f);
  if (!plan.vias.length) return [SIN_VIA];
  if (!f.muestreo.via) return ["Elija la vía de muestreo (Por válvula o Por alturas)"];
  const r: string[] = [];
  const sin: string[] = [];
  const entregar: string[] = [];
  const recibir: string[] = [];
  const repetir: string[] = [];
  for (const p of puntosPlan(f)) {
    const u = ultimaDelPunto(f, p);
    if (!u) sin.push(p);
    else {
      const e = estadoMuestra(f, u);
      if (e === "tomada") entregar.push(u.codigo);
      else if (e === "entregada") recibir.push(u.codigo);
      else if (e === "no_valida") repetir.push(u.codigo);
    }
  }
  if (sin.length) r.push(`Registre la toma: ${sin.join(", ")}`);
  if (repetir.length) r.push(`No válida, repita la muestra: ${repetir.join(", ")}`);
  if (entregar.length) r.push(`Entregue a Laboratorio: ${entregar.join(", ")}`);
  if (recibir.length) r.push(`Laboratorio confirma la recepción: ${recibir.join(", ")}`);
  return r;
}
