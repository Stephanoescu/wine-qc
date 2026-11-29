// ============================================================
// Fechas y horas: se guardan en UTC (ISO) y se muestran en la hora
// de la bodega (America/Lima), aunque el teléfono tenga otra zona.
// ============================================================
export const ZONA_HORARIA = "America/Lima";

function partes(d: Date): Record<string, string> {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
}

/** «AAAA-MM-DD» de hoy en Lima. */
export function fechaLima(d = new Date()): string {
  const p = partes(d);
  return `${p.year}-${p.month}-${p.day}`;
}

/** «HH:MM» actual en Lima. */
export function horaLima(d = new Date()): string {
  const p = partes(d);
  return `${p.hour}:${p.minute}`;
}

/** Año actual en Lima. */
export function anioLima(d = new Date()): number {
  return Number(partes(d).year);
}

/** «29/11/26 10:32» (hora de Lima) a partir de un ISO. */
export function fechaHoraLima(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return iso || "—";
  return d.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short", timeZone: ZONA_HORARIA });
}
