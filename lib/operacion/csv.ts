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

/**
 * Lee un CSV (con BOM, comillas y saltos de línea entre comillas). Detecta
 * el separador en la primera línea: «;» (Excel en español) o «,».
 */
export function leerCSV(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primera = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primera.match(/;/g)?.length ?? 0) >= (primera.match(/,/g)?.length ?? 0) ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          celda += '"';
          i++;
        } else comillas = false;
      } else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) {
      fila.push(celda);
      celda = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else celda += c;
  }
  if (celda !== "" || fila.length) {
    fila.push(celda);
    filas.push(fila);
  }
  // Se conservan las filas vacías intermedias (para numerar bien las líneas); se quitan las del final.
  while (filas.length && filas[filas.length - 1].every((c) => c.trim() === "")) filas.pop();
  return filas;
}
