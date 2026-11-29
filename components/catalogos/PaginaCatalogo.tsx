"use client";

import React, { useState } from "react";
import { History, Pencil, Plus } from "lucide-react";
import { motivoSinRol, puede } from "@/lib/config/permisos";
import type { RolUsuario } from "@/lib/config/roles";
import { erroresElemento, getCatalogo, guardarElemento } from "@/lib/catalogos/almacen";
import type { Catalogo, ElementoDe } from "@/lib/catalogos/tipos";
import { useActuando } from "@/lib/demo/usuarios";
import type { ColumnaCSV } from "@/lib/operacion/csv";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { fechaHora } from "@/components/lote/InformeLote";
import { Aviso, FormField, SectionCard, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { BotonCSV } from "@/components/operacion/Basicos";

/**
 * Página genérica de un catálogo: lista, «Nuevo», edición con motivo
 * (bitácora), activar o desactivar y exportación CSV. Editar depende del rol
 * del usuario de demostración activo.
 */
export function PaginaCatalogo<C extends Catalogo>({
  catalogo,
  titulo,
  subtitulo,
  icono,
  roles,
  nuevo,
  nombreDe,
  resumen,
  formulario,
  columnasCSV,
  extra,
}: {
  catalogo: C;
  titulo: string;
  subtitulo: string;
  icono: React.ElementType;
  roles: readonly RolUsuario[];
  nuevo: () => ElementoDe[C];
  nombreDe: (x: ElementoDe[C]) => string;
  /** Detalle de cada fila de la lista. */
  resumen: (x: ElementoDe[C]) => React.ReactNode;
  formulario: (x: ElementoDe[C], set: (c: Partial<ElementoDe[C]>) => void) => React.ReactNode;
  columnasCSV: ColumnaCSV<ElementoDe[C]>[];
  /** Contenido adicional bajo cada fila (p. ej. enlace al detalle del tanque). */
  extra?: (x: ElementoDe[C]) => React.ReactNode;
}) {
  const actuando = useActuando();
  const puedeEditar = !!actuando && puede(actuando.usuario.roles, roles);
  const [lista, setLista] = useState<ElementoDe[C][]>(() => getCatalogo(catalogo));
  const [editando, setEditando] = useState<ElementoDe[C] | null>(null);
  const [historial, setHistorial] = useState<string | null>(null);
  const [verInactivos, setVerInactivos] = useState(false);
  const visibles = lista.filter((x) => verInactivos || x.activo);

  return (
    <SectionCard title={titulo} subtitle={subtitulo} icon={icono}>
      <div className="flex flex-col gap-4">
        {!puedeEditar && (
          <Aviso tono="info" titulo={`${motivoSinRol(roles)} para crear o modificar`}>
            Puede consultar el catálogo. Para editarlo, cambie de usuario en «Actuando como».
          </Aviso>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!puedeEditar}
            title={puedeEditar ? undefined : motivoSinRol(roles)}
            onClick={() => setEditando(nuevo())}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Plus className="w-4 h-4" /> Nuevo
          </button>
          <BotonCSV nombre={catalogo} columnas={columnasCSV} filas={visibles} />
          <label className="ml-auto flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={verInactivos} onChange={(e) => setVerInactivos(e.target.checked)} /> Ver desactivados
          </label>
        </div>
        {editando && !lista.some((x) => x.id === editando.id) && (
          <Editor
            catalogo={catalogo}
            inicial={editando}
            nuevo
            formulario={formulario}
            onCerrar={(cambio) => {
              setEditando(null);
              if (cambio) setLista(getCatalogo(catalogo));
            }}
          />
        )}
        {visibles.length === 0 ? (
          <p className="text-sm font-medium text-slate-500 text-center py-6">Aún no hay elementos. {puedeEditar ? "Use «Nuevo»." : ""}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
            {visibles.map((x) => (
              <li key={x.id} className={`p-3 flex flex-col gap-2 ${x.activo ? "" : "bg-slate-50 opacity-70"}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-marine">
                      {nombreDe(x)} <EtiquetaDemo de={x} />
                      {!x.activo && <span className="ml-2 text-[10px] font-black uppercase text-slate-500">Desactivado</span>}
                    </p>
                    <div className="text-xs font-medium text-slate-600">{resumen(x)}</div>
                  </div>
                  <div className="flex gap-1">
                    {x.bitacora.length > 0 && (
                      <button type="button" onClick={() => setHistorial(historial === x.id ? null : x.id)} className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-marine" aria-label={`Historial de ${nombreDe(x)}`} title="Historial de cambios">
                        <History className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!puedeEditar}
                      title={puedeEditar ? "Modificar" : motivoSinRol(roles)}
                      onClick={() => setEditando(structuredClone(x))}
                      className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-marine disabled:opacity-40"
                      aria-label={`Modificar ${nombreDe(x)}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {extra?.(x)}
                {editando?.id === x.id && (
                  <Editor
                    catalogo={catalogo}
                    inicial={editando}
                    formulario={formulario}
                    onCerrar={(cambio) => {
                      setEditando(null);
                      if (cambio) setLista(getCatalogo(catalogo));
                    }}
                  />
                )}
                {historial === x.id && (
                  <ol className="flex flex-col gap-1 text-xs border-l-2 border-slate-200 pl-3">
                    {[...x.bitacora].reverse().map((b, i) => (
                      <li key={i}>
                        <strong>{b.campo}</strong>: <span className="line-through text-slate-400">{b.anterior}</span> → {b.nuevo} · {b.motivo}
                        <span className="block text-slate-500">
                          {b.por} ({b.rol}) · {fechaHora(b.fecha)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}

function Editor<C extends Catalogo>({
  catalogo,
  inicial,
  nuevo = false,
  formulario,
  onCerrar,
}: {
  catalogo: C;
  inicial: ElementoDe[C];
  nuevo?: boolean;
  formulario: (x: ElementoDe[C], set: (c: Partial<ElementoDe[C]>) => void) => React.ReactNode;
  onCerrar: (cambio: boolean) => void;
}) {
  const actuando = useActuando();
  const [x, setX] = useState(inicial);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errores = erroresElemento(catalogo, x);
  const set = (c: Partial<ElementoDe[C]>) => setX((y) => ({ ...y, ...c }));

  function guardar() {
    if (!actuando) return;
    const r = guardarElemento(catalogo, x, { nombre: actuando.usuario.nombre, rol: actuando.rol, usuarioId: actuando.usuario.id }, motivo, new Date().toISOString());
    if (!r.ok) return setError(r.error);
    onCerrar(true);
  }

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl border border-gold/40 bg-gold/5">
      <p className="text-sm font-black text-marine">{nuevo ? "Nuevo elemento" : "Modificar"}</p>
      {formulario(x, set)}
      <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
        <input type="checkbox" checked={x.activo} onChange={(e) => set({ activo: e.target.checked } as Partial<ElementoDe[C]>)} /> Activo (aparece en los selectores)
      </label>
      {!nuevo && (
        <FormField label="Motivo del cambio" required ayuda="Queda en el historial con el valor anterior y el nuevo">
          <textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={`${inputBaseClasses} resize-y`} />
        </FormField>
      )}
      {errores.length > 0 && <p className="text-xs font-medium text-slate-600">Falta o corregir: {errores.join(" · ")}</p>}
      {error && <p className="text-sm font-bold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={errores.length > 0 || (!nuevo && !motivo.trim())} onClick={guardar} className="px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500">
          Guardar
        </button>
        <button type="button" onClick={() => onCerrar(false)} className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-600">
          Cancelar
        </button>
      </div>
    </div>
  );
}
