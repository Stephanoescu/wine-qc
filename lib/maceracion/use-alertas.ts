"use client";
// ============================================================
// Alertas de maceración en la interfaz: lectura reactiva del almacén,
// puesta al día (emitir/cerrar) y aviso del navegador (sonido y
// notificación). Modelo: solo con la app abierta.
// ============================================================
import { useSyncExternalStore } from "react";
import { getMaceraciones } from "./almacen";
import { CLAVE_ALERTAS, EVENTO_ALERTAS, NOMBRE_ALERTA, getAlertas, reconciliarAlertas, reemplazarAlertas, type AlertaMaceracion } from "./alertas";
import { ahoraLocal, textoHora } from "./tiempo";

const VACIO: AlertaMaceracion[] = [];
let cache: { raw: string | null; valor: AlertaMaceracion[] } | null = null;

function instantanea(): AlertaMaceracion[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(CLAVE_ALERTAS);
  } catch {
    raw = null;
  }
  if (!cache || cache.raw !== raw) cache = { raw, valor: raw ? getAlertas() : VACIO };
  return cache.valor;
}

function suscribir(fn: () => void) {
  const otra = (e: StorageEvent) => {
    if (e.key === CLAVE_ALERTAS || e.key === null) fn();
  };
  window.addEventListener(EVENTO_ALERTAS, fn);
  window.addEventListener("storage", otra);
  return () => {
    window.removeEventListener(EVENTO_ALERTAS, fn);
    window.removeEventListener("storage", otra);
  };
}

/** Todas las alertas guardadas (vacío en el servidor). */
export function useAlertas(): AlertaMaceracion[] {
  return useSyncExternalStore(suscribir, instantanea, () => VACIO);
}

// ─────────────────────────────────────────
// Aviso del navegador
// ─────────────────────────────────────────
let audio: AudioContext | null = null;

/** Tres pitidos cortos (si el navegador lo permite). */
export function sonar(): boolean {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audio = audio ?? new Ctx();
    if (audio.state === "suspended") void audio.resume();
    const ctx = audio;
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.value = 0.2;
      o.start(ctx.currentTime + i * 0.35);
      o.stop(ctx.currentTime + i * 0.35 + 0.2);
    }
    return true;
  } catch {
    return false;
  }
}

export type PermisoNotificacion = "concedido" | "denegado" | "sin_pedir" | "no_disponible";

export function permisoNotificacion(): PermisoNotificacion {
  if (typeof Notification === "undefined") return "no_disponible";
  return Notification.permission === "granted" ? "concedido" : Notification.permission === "denied" ? "denegado" : "sin_pedir";
}

/** Pide permiso (con un gesto del usuario; también habilita el sonido). */
export async function pedirPermiso(): Promise<PermisoNotificacion> {
  sonar();
  if (typeof Notification === "undefined") return "no_disponible";
  if (Notification.permission === "default") await Notification.requestPermission();
  return permisoNotificacion();
}

export function notificar(titulo: string, cuerpo: string): boolean {
  try {
    if (permisoNotificacion() !== "concedido") return false;
    new Notification(titulo, { body: cuerpo, tag: titulo });
    return true;
  } catch {
    return false;
  }
}

/**
 * Pone al día las alertas con la hora actual y avisa (sonido y notificación)
 * las recién emitidas. La llaman el motor global y el asistente al guardar.
 */
export function sincronizarYAvisar(): AlertaMaceracion[] {
  let r: ReturnType<typeof reconciliarAlertas>;
  try {
    r = reconciliarAlertas(getMaceraciones(), getAlertas(), ahoraLocal(), new Date().toISOString());
  } catch {
    return [];
  }
  if (r.cambio) reemplazarAlertas(r.alertas);
  if (r.nuevas.length) {
    sonar();
    for (const a of r.nuevas) notificar(`${NOMBRE_ALERTA[a.tipo]} · ${a.codigo}`, `${a.codigoLote} · prevista ${textoHora(a.previsto)}${a.emitida.tardeMin >= 2 ? ` (aviso tardío, +${a.emitida.tardeMin} min)` : ""}`);
  }
  return r.nuevas;
}
