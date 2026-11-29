"use client";
// ============================================================
// Motor de sincronización (navegador).
// - Descarga: al iniciar sesión, al volver a la pestaña y cada minuto
//   trae lo que cambió en el servidor a la réplica local.
// - Envío: manda la cola de pendientes a /api/sincronizar, en orden.
//   Sin conexión espera; al volver la conexión reintenta.
// - Conflictos: si el registro cambió en otro dispositivo, la réplica
//   toma la versión actual y mis cambios quedan para reaplicarlos.
// ============================================================
import { useSyncExternalStore } from "react";
import { borrarClave, escribirJSON, escribirLista, leerJSON, leerLista, tieneId } from "@/lib/almacen/local";
import { BUCKET_FOTOS, SUPABASE_URL, supabaseConfigurado } from "@/lib/supabase/config";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import {
  alCambiarCola,
  fijarUsuarioCola,
  getConflictos,
  getFotosPorSubir,
  getMeta,
  getPendientes,
  hayPendientesDe,
  registrarGuardado as registrarGuardadoDesdeConflicto,
  metaVacia,
  nuevoId,
  setConflictos,
  setFotosPorSubir,
  setMeta,
  setPendientes,
  type Conflicto,
  type MetaReplica,
  type Pendiente,
} from "./cola";
import { CLAVE_ELIMINACIONES, CLAVE_LOCAL, COLECCIONES, TABLA, type Coleccion } from "./colecciones";
import { fotosDe, rutaFoto, type Operacion, type ResultadoOperacion } from "./tipos";

// ─────────────────────────────────────────
// Estado visible
// ─────────────────────────────────────────
export interface EstadoSync {
  /** Ya hay datos para mostrar (primera descarga hecha o copia del dispositivo). */
  listo: boolean;
  enLinea: boolean;
  sincronizando: boolean;
  pendientes: number;
  conflictos: number;
  ultimaSincronizacion: string | null;
  ultimoError: string | null;
  /** Sube cuando la descarga cambia datos de la réplica (las listas se vuelven a leer). */
  version: number;
  /** Registros guardados en el dispositivo antes de la base compartida. */
  datosPrevios: number;
  /** Supabase no está configurado: la app funciona solo con este dispositivo. */
  modoLocal: boolean;
}

const SERVIDOR: EstadoSync = {
  listo: false,
  enLinea: true,
  sincronizando: false,
  pendientes: 0,
  conflictos: 0,
  ultimaSincronizacion: null,
  ultimoError: null,
  version: 0,
  datosPrevios: 0,
  modoLocal: false,
};

let estado: EstadoSync = SERVIDOR;
const oyentes = new Set<() => void>();
/** Versión por registro: los asistentes abiertos se recargan si su registro cambió desde otro lado. */
const versionesRegistro = new Map<string, number>();

function fijar(cambios: Partial<EstadoSync>) {
  estado = { ...estado, ...cambios };
  for (const fn of oyentes) fn();
}

function contar() {
  fijar({ pendientes: getPendientes().filter((p) => p.usuarioId === usuarioId).length + getFotosPorSubir().length, conflictos: getConflictos().length });
}

function tocarRegistro(c: Coleccion, id: string) {
  const k = `${c}:${id}`;
  versionesRegistro.set(k, (versionesRegistro.get(k) ?? 0) + 1);
}

export function useSync(): EstadoSync {
  return useSyncExternalStore(
    (fn) => {
      oyentes.add(fn);
      return () => oyentes.delete(fn);
    },
    () => estado,
    () => SERVIDOR,
  );
}

/** Versión de un registro para usar como `key` del asistente que lo edita. */
export function useVersionRegistro(c: Coleccion, id: string): number {
  return useSyncExternalStore(
    (fn) => {
      oyentes.add(fn);
      return () => oyentes.delete(fn);
    },
    () => versionesRegistro.get(`${c}:${id}`) ?? 0,
    () => 0,
  );
}

export function getEstadoSync(): EstadoSync {
  return estado;
}

// ─────────────────────────────────────────
// Réplica local
// ─────────────────────────────────────────
type Registro = { id: string } & Record<string, unknown>;

function leerReplica(c: Coleccion): Registro[] {
  return leerLista(CLAVE_LOCAL[c], tieneId) as Registro[];
}

function escribirReplica(c: Coleccion, l: Registro[]) {
  escribirLista(CLAVE_LOCAL[c], l);
}

function ponerEnReplica(c: Coleccion, datos: unknown) {
  const r = datos as Registro;
  const l = leerReplica(c);
  const i = l.findIndex((x) => x.id === r.id);
  if (i >= 0) l[i] = r;
  else l.unshift(r);
  escribirReplica(c, l);
}

function quitarDeReplica(c: Coleccion, id: string) {
  escribirReplica(
    c,
    leerReplica(c).filter((x) => x.id !== id),
  );
}

const CLAVES_PREVIAS: Record<string, string> = {
  ...Object.fromEntries(COLECCIONES.map((c) => [CLAVE_LOCAL[c], `wine_qc_previo_${c}`])),
  [CLAVE_ELIMINACIONES]: "wine_qc_previo_eliminaciones",
};

/** Datos guardados en el dispositivo antes de la base compartida (para respaldarlos). */
export function datosPrevios(): Record<Coleccion | "eliminaciones", unknown[]> {
  const leer = (k: string) => leerLista(k, (x): x is unknown => typeof x === "object" && x !== null);
  return {
    lotes: leer(CLAVES_PREVIAS[CLAVE_LOCAL.lotes]),
    trituraciones: leer(CLAVES_PREVIAS[CLAVE_LOCAL.trituraciones]),
    gapsVersiones: leer(CLAVES_PREVIAS[CLAVE_LOCAL.gapsVersiones]),
    comprobaciones: leer(CLAVES_PREVIAS[CLAVE_LOCAL.comprobaciones]),
    eliminaciones: leer(CLAVES_PREVIAS[CLAVE_ELIMINACIONES]),
  };
}

function contarPrevios(): number {
  const d = datosPrevios();
  return d.lotes.length + d.trituraciones.length + d.gapsVersiones.length + d.comprobaciones.length;
}

/** Quita del dispositivo los datos anteriores a la base compartida (ya respaldados). */
export function descartarDatosPrevios(): void {
  for (const k of Object.values(CLAVES_PREVIAS)) borrarClave(k);
  fijar({ datosPrevios: 0 });
}

/** Claves locales que pertenecen a la cuenta (réplica, cola y borradores). */
function clavesDeCuenta(): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("wine_qc_")) continue;
      if (k.startsWith("wine_qc_previo_") || k.startsWith("wine_qc_rol_activo_") || k === "wine_qc_sesion") continue;
      out.push(k);
    }
  } catch {
    // sin acceso al almacenamiento
  }
  return out;
}

/**
 * Prepara la réplica para la cuenta y el proyecto actuales. La primera vez en un
 * dispositivo que ya tenía datos (antes de la base compartida), esos datos se
 * apartan para descargarlos como respaldo: no se mezclan con los compartidos.
 */
function prepararReplica(usuario: string): MetaReplica {
  const m = getMeta();
  if (m.usuarioId === usuario && m.proyecto === SUPABASE_URL) return m;
  if (m.usuarioId === null && !m.proyecto) {
    for (const [actual, previa] of Object.entries(CLAVES_PREVIAS)) {
      const datos = leerJSON<unknown[]>(actual);
      if (Array.isArray(datos) && datos.length && !leerJSON(previa)) escribirJSON(previa, datos);
    }
  } else {
    // Otra cuenta u otro proyecto: los cambios sin enviar de la cuenta anterior quedan como rechazos descargables.
    const ajenos = getPendientes().filter((p) => p.tipo === "guardar" && p.usuarioId !== usuario);
    if (ajenos.length && m.proyecto === SUPABASE_URL) {
      const conf: Conflicto[] = ajenos.map((p) => ({
        id: nuevoId(),
        tipo: "rechazo",
        coleccion: (p as Extract<Pendiente, { tipo: "guardar" }>).coleccion,
        registroId: (p as Extract<Pendiente, { tipo: "guardar" }>).id,
        base: null,
        mio: (p as Extract<Pendiente, { tipo: "guardar" }>).datos,
        actual: null,
        revActual: null,
        actualizadoPor: "",
        actualizadoEn: "",
        error: "Cambio de otra cuenta que no alcanzó a sincronizarse en este dispositivo.",
        fecha: new Date().toISOString(),
      }));
      for (const k of clavesDeCuenta()) borrarClave(k);
      setConflictos(conf);
    } else {
      for (const k of clavesDeCuenta()) borrarClave(k);
    }
  }
  for (const k of [...Object.keys(CLAVES_PREVIAS)]) borrarClave(k);
  const nueva = { ...metaVacia(), usuarioId: usuario, proyecto: SUPABASE_URL };
  setMeta(nueva);
  return nueva;
}

// ─────────────────────────────────────────
// Descarga
// ─────────────────────────────────────────
const SOLAPE_MS = 3000;
const PAGINA = 500;

async function descargar(primera: boolean): Promise<boolean> {
  const sb = supabaseNavegador();
  const meta = getMeta();
  let cambio = false;
  const pendientes = getPendientes();
  for (const c of COLECCIONES) {
    const desde = meta.cursores[c];
    const desdeIso = desde ? new Date(Date.parse(desde) - SOLAPE_MS).toISOString() : null;
    let lista = leerReplica(c);
    let pagina = 0;
    for (;;) {
      let q = sb.from(TABLA[c]).select("id, rev, datos, actualizado_en").order("actualizado_en", { ascending: true });
      if (desdeIso) q = q.gt("actualizado_en", desdeIso);
      const { data, error } = await q.range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1);
      if (error) throw new Error(error.message);
      for (const fila of data ?? []) {
        const id = fila.id as string;
        if (!meta.cursores[c] || fila.actualizado_en > meta.cursores[c]) meta.cursores[c] = fila.actualizado_en;
        const conocida = meta.revs[c]?.[id];
        if (conocida === fila.rev) continue;
        // Con cambios propios sin enviar no se pisa la réplica: el envío detectará
        // el conflicto con la versión que tenía este dispositivo.
        if (hayPendientesDe(c, id, pendientes)) continue;
        meta.revs[c] = { ...(meta.revs[c] ?? {}), [id]: fila.rev };
        const i = lista.findIndex((x) => x.id === id);
        if (i >= 0) lista[i] = fila.datos;
        else lista = [fila.datos, ...lista];
        tocarRegistro(c, id);
        cambio = true;
      }
      if (!data || data.length < PAGINA) break;
      pagina++;
    }
    escribirReplica(c, lista);
  }

  // Eliminaciones hechas en otros dispositivos.
  const desdeE = meta.cursores.eliminaciones;
  let qe = sb.from("eliminaciones").select("*").order("actualizado_en", { ascending: true });
  if (desdeE) qe = qe.gt("actualizado_en", new Date(Date.parse(desdeE) - SOLAPE_MS).toISOString());
  const { data: elims, error: errE } = await qe.limit(2000);
  if (errE) throw new Error(errE.message);
  if (elims?.length) {
    const locales = leerLista(CLAVE_ELIMINACIONES, tieneId) as Registro[];
    const claves = new Set(locales.map((e) => `${e.id}|${e.fecha}`));
    for (const e of elims) {
      if (!meta.cursores.eliminaciones || e.actualizado_en > meta.cursores.eliminaciones) meta.cursores.eliminaciones = e.actualizado_en;
      const c = e.coleccion as Coleccion;
      if (CLAVE_LOCAL[c] && meta.revs[c]?.[e.registro_id] !== undefined && !hayPendientesDe(c, e.registro_id, pendientes)) {
        quitarDeReplica(c, e.registro_id);
        delete meta.revs[c]![e.registro_id];
        tocarRegistro(c, e.registro_id);
        cambio = true;
      }
      if (!claves.has(`${e.registro_id}|${e.fecha}`)) {
        locales.unshift({
          id: e.registro_id,
          codigoLote: e.codigo_lote,
          estado: e.estado,
          motivo: e.motivo,
          fecha: e.fecha,
          ...(e.coleccion === "trituraciones" ? { modulo: "trituracion" } : {}),
          ...(e.usuario_nombre ? { por: e.usuario_nombre } : {}),
        });
        claves.add(`${e.registro_id}|${e.fecha}`);
        cambio = true;
      }
    }
    escribirLista(CLAVE_ELIMINACIONES, locales);
  }

  // Borradores propios (para continuar en otro dispositivo).
  if (primera) {
    const { data: bs } = await sb.from("borradores").select("clave, datos");
    for (const b of bs ?? []) if (leerJSON(b.clave) === null) escribirJSON(b.clave, b.datos);
  }
  setMeta(meta);
  return cambio;
}

// ─────────────────────────────────────────
// Envío
// ─────────────────────────────────────────
let usuarioId = "";
let enviando = false;
let temporizador: ReturnType<typeof setTimeout> | null = null;
let espera = 2000;

function programarEnvio(ms = 1500) {
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    temporizador = null;
    void enviar();
  }, ms);
}

function aOperacion(p: Pendiente, meta: MetaReplica): Operacion {
  if (p.tipo === "guardar") return { opId: p.opId, tipo: "guardar", coleccion: p.coleccion, id: p.id, baseRev: meta.revs[p.coleccion]?.[p.id] ?? null, datos: p.datos };
  if (p.tipo === "eliminar") {
    return { opId: p.opId, tipo: "eliminar", coleccion: p.coleccion, id: p.id, motivo: p.motivo, fecha: p.fecha, codigo: p.codigo, estado: p.estado };
  }
  if (p.tipo === "borrador") return { opId: p.opId, tipo: "borrador", clave: p.clave, datos: p.datos };
  return { opId: p.opId, tipo: "borrarFotos", ids: p.ids };
}

const CLAVE_SUBIDAS = "wine_qc_sync_fotos_subidas";

/** Sube las fotos que aún no están en el servidor (las de `ids` y las de la cola). */
async function subirFotos(ids: string[] = []): Promise<void> {
  const subidas = new Set(leerJSON<string[]>(CLAVE_SUBIDAS) ?? []);
  const faltan = [...new Set([...getFotosPorSubir(), ...ids])].filter((id) => !subidas.has(id));
  if (faltan.length === 0) return;
  const { obtenerFotoLocal } = await import("@/lib/recepcion/fotos");
  const sb = supabaseNavegador();
  for (const id of faltan) {
    const blob = await obtenerFotoLocal(id);
    if (blob) {
      const { error } = await sb.storage.from(BUCKET_FOTOS).upload(rutaFoto(id), blob, { contentType: "image/jpeg", upsert: false });
      // «Ya existe» = se subió en un intento anterior o desde otro dispositivo.
      if (error && !/exist|duplicate|409/i.test(error.message)) throw new Error(error.message);
      subidas.add(id);
      escribirJSON(CLAVE_SUBIDAS, [...subidas]);
    }
    // Sin la foto en este dispositivo no hay nada que subir (la tiene otro dispositivo).
    setFotosPorSubir(getFotosPorSubir().filter((x) => x !== id));
  }
}

export function marcarFotoSubida(id: string): void {
  const subidas = new Set(leerJSON<string[]>(CLAVE_SUBIDAS) ?? []);
  subidas.add(id);
  escribirJSON(CLAVE_SUBIDAS, [...subidas]);
}

function agregarConflicto(c: Conflicto) {
  setConflictos([...getConflictos().filter((x) => !(x.coleccion === c.coleccion && x.registroId === c.registroId)), c]);
}

export async function enviar(): Promise<void> {
  if (enviando || !usuarioId || estado.modoLocal) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    fijar({ enLinea: false });
    return;
  }
  enviando = true;
  fijar({ sincronizando: true });
  try {
    await subirFotos();
    for (;;) {
      const todas = getPendientes();
      const meta = getMeta();
      const vistos = new Set<string>();
      const lote: Pendiente[] = [];
      for (const p of todas) {
        if (p.usuarioId !== usuarioId) continue;
        const clave = p.tipo === "guardar" || p.tipo === "eliminar" ? `${p.coleccion}:${p.id}` : p.opId;
        if (vistos.has(clave)) continue;
        vistos.add(clave);
        lote.push(p);
        if (lote.length >= 20) break;
      }
      if (lote.length === 0) break;
      // Las fotos van antes que los registros que las nombran.
      await subirFotos(lote.flatMap((p) => (p.tipo === "guardar" ? fotosDe(p.datos) : [])));
      setPendientes(todas.map((p) => (lote.includes(p) ? { ...p, enviando: true } : p)));
      const r = await fetch("/api/sincronizar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ops: lote.map((p) => aOperacion(p, meta)) }),
      });
      if (r.status === 401 || r.status === 403) {
        setPendientes(getPendientes().map((p) => ({ ...p, enviando: false })));
        const cuerpo = (await r.json().catch(() => ({}))) as { error?: string };
        fijar({ ultimoError: cuerpo.error ?? "La sesión venció: vuelva a iniciar sesión." });
        return;
      }
      if (!r.ok) throw new Error(`Servidor ${r.status}`);
      const { resultados } = (await r.json()) as { resultados: ResultadoOperacion[] };
      aplicarResultados(lote, resultados);
    }
    espera = 2000;
    fijar({ enLinea: true, ultimaSincronizacion: new Date().toISOString(), ultimoError: null });
  } catch (e) {
    setPendientes(getPendientes().map((p) => ({ ...p, enviando: false })));
    const sinRed = e instanceof TypeError;
    fijar({ enLinea: !sinRed && (typeof navigator === "undefined" || navigator.onLine), ultimoError: sinRed ? null : e instanceof Error ? e.message : String(e) });
    espera = Math.min(espera * 2, 60000);
    programarEnvio(espera);
  } finally {
    enviando = false;
    fijar({ sincronizando: false });
    contar();
  }
}

function aplicarResultados(lote: Pendiente[], resultados: ResultadoOperacion[]) {
  const porOp = new Map(resultados.map((r) => [r.opId, r]));
  for (const p of lote) {
    const r = porOp.get(p.opId);
    let l = getPendientes();
    const meta = getMeta();
    if (!r || r.estado === "reintentar") {
      setPendientes(l.map((x) => (x.opId === p.opId ? { ...x, enviando: false, intentos: (x.intentos ?? 0) + 1, ultimoError: r?.error } : x)));
      continue;
    }
    if (p.tipo === "borrador" || p.tipo === "borrarFotos") {
      setPendientes(l.filter((x) => x.opId !== p.opId));
      continue;
    }
    const c = p.coleccion;
    if (r.estado === "ok") {
      l = l.filter((x) => x.opId !== p.opId);
      if (p.tipo === "guardar") {
        meta.revs[c] = { ...(meta.revs[c] ?? {}), [p.id]: r.rev ?? (meta.revs[c]?.[p.id] ?? 0) + 1 };
        // El servidor pone los nombres de quienes firman: adoptar su versión si no hay más cambios.
        if (r.datos && !hayPendientesDe(c, p.id, l)) ponerEnReplica(c, r.datos);
      } else if (meta.revs[c]) delete meta.revs[c]![p.id];
      setMeta(meta);
      setPendientes(l);
      continue;
    }
    // Conflicto o rechazo: toda la cadena de cambios de ese registro queda para resolver.
    const cadena = l.filter((x) => (x.tipo === "guardar" || x.tipo === "eliminar") && x.coleccion === c && x.id === p.id);
    const primero = cadena.find((x) => x.tipo === "guardar" && "base" in x) as Extract<Pendiente, { tipo: "guardar" }> | undefined;
    const ultimo = cadena[cadena.length - 1] ?? p;
    const mio = ultimo.tipo === "guardar" ? ultimo.datos : null;
    const base = primero?.base ?? (p.tipo === "eliminar" ? p.anterior : null);
    setPendientes(l.filter((x) => !cadena.includes(x)));
    if (r.estado === "conflicto") {
      if (r.datos) {
        ponerEnReplica(c, r.datos);
        meta.revs[c] = { ...(meta.revs[c] ?? {}), [p.id]: r.rev ?? 0 };
      } else {
        quitarDeReplica(c, p.id);
        if (meta.revs[c]) delete meta.revs[c]![p.id];
      }
      setMeta(meta);
      agregarConflicto({
        id: nuevoId(),
        tipo: "conflicto",
        coleccion: c,
        registroId: p.id,
        base,
        mio,
        actual: r.datos,
        revActual: r.rev,
        actualizadoPor: r.actualizadoPor,
        actualizadoEn: r.actualizadoEn,
        eliminacion: ultimo.tipo === "eliminar",
        fecha: new Date().toISOString(),
      });
    } else {
      // Rechazo: la réplica vuelve a la última versión aceptada.
      if (p.tipo === "eliminar" && p.anterior) ponerEnReplica(c, p.anterior);
      else if (base) ponerEnReplica(c, base);
      else if (meta.revs[c]?.[p.id] === undefined) quitarDeReplica(c, p.id);
      agregarConflicto({
        id: nuevoId(),
        tipo: "rechazo",
        coleccion: c,
        registroId: p.id,
        base,
        mio,
        actual: null,
        revActual: meta.revs[c]?.[p.id] ?? null,
        actualizadoPor: "",
        actualizadoEn: "",
        error: r.error,
        eliminacion: ultimo.tipo === "eliminar",
        fecha: new Date().toISOString(),
      });
      // Traer la versión vigente del servidor en la próxima descarga.
      if (meta.cursores[c]) {
        delete meta.cursores[c];
        setMeta(meta);
      }
    }
    tocarRegistro(c, p.id);
    fijar({ version: estado.version + 1 });
  }
}

// ─────────────────────────────────────────
// Ciclo de vida
// ─────────────────────────────────────────
let intervalo: ReturnType<typeof setInterval> | null = null;
let quitarOyentes: (() => void) | null = null;
let descargando = false;

export async function sincronizarAhora(primera = false): Promise<void> {
  if (!usuarioId || estado.modoLocal || descargando) return;
  descargando = true;
  try {
    await enviar();
    if (typeof navigator !== "undefined" && !navigator.onLine) throw new TypeError("sin conexión");
    const cambio = await descargar(primera);
    fijar({ enLinea: true, listo: true, ultimaSincronizacion: new Date().toISOString(), ...(cambio ? { version: estado.version + 1 } : {}) });
  } catch (e) {
    fijar({ listo: true, enLinea: !(e instanceof TypeError) && (typeof navigator === "undefined" || navigator.onLine), ultimoError: e instanceof TypeError ? null : e instanceof Error ? e.message : String(e) });
  } finally {
    descargando = false;
    contar();
  }
}

/** Arranca la sincronización para el usuario de la sesión. */
export function iniciarSync(usuario: string): void {
  if (!supabaseConfigurado()) {
    fijar({ listo: true, modoLocal: true });
    return;
  }
  if (usuarioId === usuario) return;
  detenerSync();
  usuarioId = usuario;
  fijarUsuarioCola(usuario);
  const meta = prepararReplica(usuario);
  const primera = Object.keys(meta.cursores).length === 0;
  // Con datos en el dispositivo se puede mostrar de inmediato; si es la primera vez, esperar la descarga.
  fijar({ listo: !primera, datosPrevios: contarPrevios(), enLinea: navigator.onLine });
  contar();
  void sincronizarAhora(true);
  intervalo = setInterval(() => void sincronizarAhora(), 60000);
  const visible = () => {
    if (document.visibilityState === "visible") void sincronizarAhora();
  };
  const enLinea = () => {
    fijar({ enLinea: true });
    void sincronizarAhora();
  };
  const sinLinea = () => fijar({ enLinea: false });
  document.addEventListener("visibilitychange", visible);
  window.addEventListener("online", enLinea);
  window.addEventListener("offline", sinLinea);
  const quitarCola = alCambiarCola(() => {
    contar();
    programarEnvio();
  });
  quitarOyentes = () => {
    document.removeEventListener("visibilitychange", visible);
    window.removeEventListener("online", enLinea);
    window.removeEventListener("offline", sinLinea);
    quitarCola();
  };
}

export function detenerSync(): void {
  if (intervalo) clearInterval(intervalo);
  intervalo = null;
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  quitarOyentes?.();
  quitarOyentes = null;
  usuarioId = "";
  fijarUsuarioCola("");
  fijar({ ...SERVIDOR, version: estado.version + 1 });
}

/** Modo local (sin Supabase): la app usa solo los datos del dispositivo. */
export function iniciarModoLocal(): void {
  fijar({ listo: true, modoLocal: true });
}

/** Cantidad de cambios propios sin enviar (para avisar al cerrar sesión). */
export function pendientesSinEnviar(): number {
  return getPendientes().filter((p) => p.usuarioId === usuarioId).length + getFotosPorSubir().length;
}

/** Al resolver un conflicto, el asistente abierto del registro se recarga. */
export function avisarRegistroCambiado(c: Coleccion, id: string): void {
  tocarRegistro(c, id);
  fijar({ version: estado.version + 1 });
  programarEnvio(300);
}

// ─────────────────────────────────────────
// Resolución de conflictos
// ─────────────────────────────────────────
/** Versión del registro que tiene ahora este dispositivo (la actual del servidor más lo pendiente). */
export function registroLocal(c: Coleccion, id: string): unknown | null {
  return leerReplica(c).find((x) => x.id === id) ?? null;
}

/**
 * Cierra un conflicto. Con `datos`, ese es el registro final (la versión actual con
 * mis campos reaplicados) y se envía sobre la versión actual del servidor.
 * Sin `datos`, se descartan mis cambios (queda la versión actual).
 */
export function resolverConflicto(conflictoId: string, datos: unknown | null): void {
  const c = getConflictos().find((x) => x.id === conflictoId);
  if (!c) return;
  setConflictos(getConflictos().filter((x) => x.id !== conflictoId));
  if (datos !== null) {
    const previo = registroLocal(c.coleccion, c.registroId);
    ponerEnReplica(c.coleccion, datos);
    registrarGuardadoDesdeConflicto(c.coleccion, c.registroId, datos, previo ?? c.actual);
  }
  avisarRegistroCambiado(c.coleccion, c.registroId);
}
