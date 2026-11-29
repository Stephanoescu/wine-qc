"use client";

import React, { useState } from "react";
import { BadgeCheck, CopyPlus, Save } from "lucide-react";
import { motivoSinRol, puede } from "@/lib/config/permisos";
import { getCatalogo } from "@/lib/catalogos/almacen";
import { VARIEDADES_UVA } from "@/lib/config/recepcion";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_ESTADO_PERFIL,
  aprobarPerfil,
  faltantesPerfil,
  getPerfiles,
  guardarBorradorPerfil,
  guardarPerfiles,
  nuevaVersion,
  type DefinicionPerfil,
  type PerfilParametros,
} from "@/lib/operacion/perfiles";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { fechaHora } from "@/components/lote/InformeLote";
import { Aviso, FormField, NumeroInput, StyledInput, StyledSelect, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { AvisoParametrosPorCompletar } from "./Basicos";

function firmaActiva(): FirmaRol {
  const u = usuarioRegistro();
  return { nombre: u.nombre, rol: u.rol, fecha: new Date().toISOString(), ...(u.id ? { usuarioId: u.id } : {}) };
}

/**
 * Editor genérico de un perfil versionado. Un borrador se edita y se aprueba
 * (solo los roles aprobadores, con todos los parámetros); un aprobado u
 * obsoleto es de solo lectura y se cambia creando una nueva versión.
 */
export function EditorPerfil({ def, inicial, onCambio }: { def: DefinicionPerfil; inicial: PerfilParametros; onCambio: (p: PerfilParametros) => void }) {
  const actuando = useActuando();
  const [p, setP] = useState(inicial);
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const editable = p.estado === "borrador";
  const faltan = faltantesPerfil(def, p);
  const puedeAprobar = !!actuando && puede(actuando.usuario.roles, def.rolesAprobacion);
  const productos = getCatalogo("productos").filter((x) => x.activo);
  const set = (c: Partial<PerfilParametros>) => setP((x) => ({ ...x, ...c }));
  const setValor = (k: string, v: string) => setP((x) => ({ ...x, valores: { ...x.valores, [k]: v } }));

  function guardar() {
    const r = guardarBorradorPerfil(p, new Date().toISOString());
    setMensaje(r.ok ? { tono: "ok", texto: "Borrador guardado." } : { tono: "error", texto: r.error });
    if (r.ok) onCambio(p);
  }

  function aprobar() {
    const g = guardarBorradorPerfil(p, new Date().toISOString());
    if (!g.ok) return setMensaje({ tono: "error", texto: g.error });
    if (!confirm(`¿Aprobar ${p.codigo} v${p.version}? La versión aprobada anterior quedará obsoleta; las operaciones ya hechas conservan la que usaron.`)) return;
    const rol = actuando && def.rolesAprobacion.find((r) => actuando.usuario.roles.includes(r));
    const r = aprobarPerfil(def, p.id, getPerfiles(), { ...firmaActiva(), rol: rol ?? "" }, new Date().toISOString());
    if (!r.ok) return setMensaje({ tono: "error", texto: r.error });
    guardarPerfiles(r.perfiles);
    const nuevo = r.perfiles.find((x) => x.id === p.id)!;
    setP(nuevo);
    onCambio(nuevo);
    setMensaje({ tono: "ok", texto: "Perfil aprobado." });
  }

  function versionNueva() {
    const v = nuevaVersion(p, getPerfiles(), firmaActiva(), new Date().toISOString());
    const g = guardarBorradorPerfil(v, new Date().toISOString());
    if (!g.ok) return setMensaje({ tono: "error", texto: g.error });
    onCambio(v);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-lg font-black text-marine font-mono">
          {p.codigo} v{p.version}
        </p>
        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700">{NOMBRE_ESTADO_PERFIL[p.estado]}</span>
        {p.aprobacion && (
          <span className="text-xs text-slate-500">
            Aprobado por {p.aprobacion.nombre} ({p.aprobacion.rol}) · {fechaHora(p.aprobacion.fecha)}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField label="Variedad">
          <StyledSelect disabled={!editable} value={p.alcance.variedad} onChange={(e) => set({ alcance: { ...p.alcance, variedad: e.target.value } })} options={VARIEDADES_UVA} />
        </FormField>
        <FormField label="Producto">
          <select
            disabled={!editable}
            value={p.alcance.productoId}
            onChange={(e) => set({ alcance: { ...p.alcance, productoId: e.target.value } })}
            className={`${inputBaseClasses} py-2!`}
          >
            <option value="">Cualquiera</option>
            {productos.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Etapa">
          <StyledInput disabled={!editable} value={p.alcance.etapa} onChange={(e) => set({ alcance: { ...p.alcance, etapa: e.target.value } })} />
        </FormField>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {def.campos.map((c) => (
          <FormField key={c.clave} label={c.etiqueta} required={c.requerido} ayuda={c.ayuda ?? "Vacío = por definir (no es cero)"}>
            {c.tipo === "texto" ? (
              <StyledInput disabled={!editable} value={p.valores[c.clave] ?? ""} onChange={(e) => setValor(c.clave, e.target.value)} />
            ) : (
              <NumeroInput disabled={!editable} unidad={c.tipo === "minutos" ? "min" : c.unidad} value={p.valores[c.clave] ?? ""} onChange={(v) => setValor(c.clave, v)} placeholder="—" />
            )}
          </FormField>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Vigente desde">
          <StyledInput type="date" disabled={!editable} value={p.vigenteDesde} onChange={(e) => set({ vigenteDesde: e.target.value })} />
        </FormField>
        <FormField label="Vigente hasta" ayuda="Vacío = sin vencimiento">
          <StyledInput type="date" disabled={!editable} value={p.vigenteHasta} onChange={(e) => set({ vigenteHasta: e.target.value })} />
        </FormField>
      </div>
      <FormField label="Fundamento técnico" required>
        <textarea disabled={!editable} rows={2} value={p.fundamento} onChange={(e) => set({ fundamento: e.target.value })} className={`${inputBaseClasses} resize-y`} />
      </FormField>
      {editable && <AvisoParametrosPorCompletar faltantes={faltan} accion="La aprobación del perfil" />}
      {mensaje && <Aviso tono={mensaje.tono} titulo={mensaje.texto} />}
      <div className="flex flex-wrap gap-2">
        {editable ? (
          <>
            <button type="button" onClick={guardar} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine">
              <Save className="w-4 h-4" /> Guardar borrador
            </button>
            <button
              type="button"
              disabled={!puedeAprobar || faltan.length > 0}
              title={!puedeAprobar ? motivoSinRol(def.rolesAprobacion) : faltan.length ? "Parámetros por completar" : undefined}
              onClick={aprobar}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200"
            >
              <BadgeCheck className="w-4 h-4" /> Aprobar
            </button>
            {!puedeAprobar && <p className="w-full text-xs font-bold text-amber-900">{motivoSinRol(def.rolesAprobacion)} para aprobar.</p>}
          </>
        ) : (
          <button type="button" onClick={versionNueva} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine">
            <CopyPlus className="w-4 h-4" /> Crear nueva versión (v{p.version + 1})
          </button>
        )}
      </div>
    </div>
  );
}
