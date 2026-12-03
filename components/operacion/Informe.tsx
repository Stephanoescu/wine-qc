"use client";
// ============================================================
// Piezas comunes de los informes imprimibles (Maceración y Trasiego):
// bloque con letra, lista de datos y tabla con mensaje si está vacía.
// ============================================================
import React from "react";

export function Bloque({ letra, titulo, icon: Icon, children }: { letra: string; titulo: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm print:shadow-none print:break-inside-avoid-page">
      <div className="flex items-center gap-2 px-4 sm:px-5 py-3 border-b border-slate-100 bg-slate-50">
        <span className="w-6 h-6 rounded-md bg-marine text-white text-xs font-black flex items-center justify-center">{letra}</span>
        <Icon className="w-4 h-4 text-gold-dark" />
        <h3 className="text-sm font-bold text-marine">{titulo}</h3>
      </div>
      <div className="p-4 sm:p-5 flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function Datos({ filas }: { filas: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
      {filas.map(([k, x]) => (
        <div key={k} className="flex flex-col min-w-0">
          <dt className="text-[11px] font-black uppercase tracking-wider text-slate-500">{k}</dt>
          <dd className="font-medium text-marine break-words">{x}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabla({ cabeceras, filas, vacio }: { cabeceras: string[]; filas: React.ReactNode[][]; vacio: string }) {
  if (!filas.length) return <p className="text-sm font-medium text-slate-500">{vacio}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
            {cabeceras.map((c) => (
              <th key={c} className="px-3 py-2">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {filas.map((f, i) => (
            <tr key={i} className="align-top">
              {f.map((c, j) => (
                <td key={j} className="px-3 py-2">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
