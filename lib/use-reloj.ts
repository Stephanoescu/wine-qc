"use client";
// ============================================================
// Reloj compartido: la fecha y hora local (al minuto) se actualiza
// cada 15 s mientras la app está abierta. El conteo de la maceración
// se calcula siempre desde la hora real guardada: cerrar y volver a
// abrir la app no lo reinicia.
// ============================================================
import { useSyncExternalStore } from "react";
import { ahoraLocal, type FechaHora } from "@/lib/maceracion/tiempo";

let actual: FechaHora = "";
const oyentes = new Set<() => void>();
let intervalo: ReturnType<typeof setInterval> | null = null;

function tic() {
  const ahora = ahoraLocal();
  if (ahora !== actual) {
    actual = ahora;
    for (const fn of oyentes) fn();
  }
}

function suscribir(fn: () => void) {
  oyentes.add(fn);
  if (!intervalo) {
    tic();
    intervalo = setInterval(tic, 15000);
  }
  return () => {
    oyentes.delete(fn);
    if (oyentes.size === 0 && intervalo) {
      clearInterval(intervalo);
      intervalo = null;
    }
  };
}

/** Fecha y hora local actual «AAAA-MM-DDTHH:MM» (vacío en el servidor). */
export function useReloj(): FechaHora {
  return useSyncExternalStore(
    suscribir,
    () => actual || (actual = ahoraLocal()),
    () => "",
  );
}
