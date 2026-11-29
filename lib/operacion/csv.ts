// ============================================================
// Exportación CSV: separador «;» y coma decimal, con BOM, para que
// Excel en español lo abra con columnas y acentos correctos.
// ============================================================
import { fechaLocalHoy } from "@/lib/recepcion/borrador";

export interface ColumnaCSV<T> {
  titulo: string;
  valor: (fila: T) => string | number | boolean | null | undefined;
}

function celda(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "number" ? String(v).replace(".", ",") : typeof v === "boolean" ? (v ? "Sí" : "No") : v;
  if (/[";\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function aCSV<T>(columnas: ColumnaCSV<T>[], filas: T[]): string {
  const lineas = [columnas.map((c) => celda(c.titulo)).join(";"), ...filas.map((f) => columnas.map((c) => celda(c.valor(f))).join(";"))];
  return `﻿${lineas.join("\r\n")}\r\n`;
}

export function descargarCSV<T>(nombre: string, columnas: ColumnaCSV<T>[], filas: T[]): void {
  const blob = new Blob([aCSV(columnas, filas)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `viticontrol-${nombre}-${fechaLocalHoy()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
